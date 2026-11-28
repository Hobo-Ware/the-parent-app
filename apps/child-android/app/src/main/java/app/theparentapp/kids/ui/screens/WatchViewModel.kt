package app.theparentapp.kids.ui.screens

import android.content.Context
import android.util.Log
import androidx.annotation.OptIn
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import app.theparentapp.kids.AppGraph
import app.theparentapp.kids.youtube.Access
import app.theparentapp.kids.youtube.PlaybackGate
import app.theparentapp.kids.youtube.VideoSummary
import app.theparentapp.kids.youtube.YouTubeIds
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

sealed interface WatchUi {
    data object Loading : WatchUi
    data class Playing(val video: VideoSummary, val description: String, val subscribers: Long, val offline: Boolean) : WatchUi
    data class Locked(val video: VideoSummary) : WatchUi
    data class Blocked(val video: VideoSummary?) : WatchUi
    data object Failed : WatchUi
}

@OptIn(UnstableApi::class)
class WatchViewModel(context: Context, private val graph: AppGraph, private val videoId: String) : ViewModel() {
    private val _ui = MutableStateFlow<WatchUi>(WatchUi.Loading)
    val ui = _ui.asStateFlow()

    val player: ExoPlayer = ExoPlayer.Builder(context.applicationContext)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
        .setHandleAudioBecomingNoisy(true)
        .build()
        .apply { repeatMode = Player.REPEAT_MODE_OFF }

    init {
        load()
    }

    fun load() {
        _ui.value = WatchUi.Loading
        viewModelScope.launch {
            if (playOfflineIfPossible()) return@launch
            val info = runCatching { graph.youtube.stream(videoId) }.onFailure { Log.w(TAG, "stream info failed for $videoId", it) }.getOrNull()
            if (info == null) {
                _ui.value = WatchUi.Failed
                return@launch
            }
            val channel = info.channelId?.let(graph.youtube::cachedChannel)
            val summary = VideoSummary(
                id = videoId,
                title = info.title,
                channelId = info.channelId,
                channelName = info.author,
                channelAvatarUrl = channel?.avatarUrl,
                thumbnailUrl = info.thumbnailUrl ?: YouTubeIds.thumbnail(videoId),
                durationSec = info.durationSec,
                viewCount = info.viewCount,
                uploadedText = graph.youtube.cachedVideo(videoId)?.uploadedText,
            )
            val whitelist = graph.whitelist.whitelist.value
            if (whitelist.playlists.isNotEmpty() && !whitelist.isVideoApproved(videoId)) {
                whitelist.playlists.forEach { runCatching { graph.youtube.playlist(it.refId) } }
            }
            when (PlaybackGate.authorize(info, whitelist, graph.youtube.approvedPlaylistVideoIds())) {
                Access.BlockedKind -> _ui.value = WatchUi.Blocked(summary)
                Access.NotApproved -> _ui.value = WatchUi.Locked(summary)
                Access.Approved -> {
                    val source = graph.sources.build(info)
                    if (source == null) {
                        Log.w(TAG, "no playable source for $videoId")
                        _ui.value = WatchUi.Failed
                        return@launch
                    }
                    player.setMediaSource(source)
                    player.prepare()
                    player.playWhenReady = true
                    _ui.value = WatchUi.Playing(summary, info.description, channel?.subscriberCount ?: -1, offline = false)
                }
            }
        }
    }

    private fun playOfflineIfPossible(): Boolean {
        val record = graph.downloads.find(videoId) ?: return false
        val files = graph.downloads.playableFiles(videoId) ?: return false
        val video = record.video
        val whitelist = graph.whitelist.whitelist.value
        val access = PlaybackGate.access(video.id, video.channelId, whitelist, graph.youtube.approvedPlaylistVideoIds())
        if (access != Access.Approved) return false
        player.setMediaSource(graph.sources.buildOffline(files.first, files.second))
        player.prepare()
        player.playWhenReady = true
        _ui.value = WatchUi.Playing(video, description = "", subscribers = -1, offline = true)
        return true
    }

    override fun onCleared() {
        player.release()
    }

    private companion object {
        const val TAG = "KidsWatch"
    }
}
