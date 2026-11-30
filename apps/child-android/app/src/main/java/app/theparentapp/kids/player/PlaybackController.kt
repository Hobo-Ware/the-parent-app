package app.theparentapp.kids.player

import android.content.Context
import android.os.SystemClock
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import app.theparentapp.kids.AppGraph
import app.theparentapp.kids.youtube.Access
import app.theparentapp.kids.youtube.PlaybackGate
import app.theparentapp.kids.youtube.PlayerInfo
import app.theparentapp.kids.youtube.VideoSummary
import app.theparentapp.kids.youtube.YouTubeIds
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

@OptIn(UnstableApi::class)
class PlaybackController(
    context: Context,
    private val graph: AppGraph,
    private val scope: CoroutineScope,
    private val upNext: (WatchUi.Playing) -> List<VideoSummary>,
) {
    val player: ExoPlayer = ExoPlayer.Builder(context.applicationContext)
        .setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(), true)
        .setHandleAudioBecomingNoisy(true)
        .build()
        .apply { repeatMode = Player.REPEAT_MODE_OFF }

    private val _ui = MutableStateFlow<WatchUi?>(null)
    val ui: StateFlow<WatchUi?> = _ui.asStateFlow()

    private val _qualities = MutableStateFlow<List<Int>>(emptyList())
    val qualities: StateFlow<List<Int>> = _qualities.asStateFlow()

    private val _quality = MutableStateFlow<Int?>(null)
    val quality: StateFlow<Int?> = _quality.asStateFlow()

    private var videoId: String? = null
    private var info: PlayerInfo? = null
    private var job: Job? = null

    private var currentVideo: VideoSummary? = null
    private var playingSinceMs: Long? = null

    init {
        player.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) {
                    startWatchClock()
                } else {
                    stopWatchClock()
                    saveProgress()
                }
            }
        })
    }

    /** Books the time played so far, so a killed app loses at most one poll interval. */
    fun checkpointWatchTime() {
        if (playingSinceMs == null) return
        stopWatchClock()
        startWatchClock()
        saveProgress()
    }

    fun open(videoId: String) {
        val busy = _ui.value is WatchUi.Playing || _ui.value is WatchUi.Loading
        if (videoId == this.videoId && busy) return
        start(videoId)
    }

    fun reload() {
        videoId?.let(::start)
    }

    fun setQuality(height: Int?) {
        val current = info ?: return
        if (height == _quality.value) return
        val source = graph.sources.build(current, height) ?: return
        val position = player.currentPosition
        val playWhenReady = player.playWhenReady
        _quality.value = height
        player.setMediaSource(source, position)
        player.prepare()
        player.playWhenReady = playWhenReady
    }

    fun playNext() {
        val playing = _ui.value as? WatchUi.Playing ?: return
        upNext(playing).firstOrNull()?.let { open(it.id) }
    }

    fun pause() {
        player.pause()
    }

    fun close() {
        job?.cancel()
        reset()
        videoId = null
        _ui.value = null
    }

    fun release() {
        job?.cancel()
        stopWatchClock()
        saveProgress()
        player.release()
    }

    private fun start(id: String) {
        job?.cancel()
        reset()
        videoId = id
        _ui.value = WatchUi.Loading
        job = scope.launch { load(id) }
    }

    private fun startWatchClock() {
        if (playingSinceMs == null && currentVideo != null) playingSinceMs = SystemClock.elapsedRealtime()
    }

    private fun stopWatchClock() {
        val since = playingSinceMs ?: return
        playingSinceMs = null
        val video = currentVideo ?: return
        val channelId = video.channelId ?: return
        graph.watchTime.add(channelId, video.channelName ?: channelId, SystemClock.elapsedRealtime() - since)
    }

    private fun watching(video: VideoSummary) {
        currentVideo = video
        graph.history.record(video, player.currentPosition, player.duration)
        if (player.isPlaying) startWatchClock()
    }

    private fun saveProgress() {
        val video = currentVideo ?: return
        graph.history.record(video, player.currentPosition, player.duration)
    }

    private fun reset() {
        stopWatchClock()
        saveProgress()
        currentVideo = null
        player.stop()
        player.clearMediaItems()
        info = null
        _qualities.value = emptyList()
        _quality.value = null
    }

    private suspend fun load(videoId: String) {
        if (playOfflineIfPossible(videoId)) return
        val info = try {
            graph.youtube.stream(videoId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "stream info failed for $videoId", e)
            null
        }
        if (info == null) {
            _ui.value = WatchUi.Failed
            return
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
            whitelist.playlists.forEach {
                try {
                    graph.youtube.playlist(it.refId)
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                }
            }
        }
        when (PlaybackGate.authorize(info, whitelist, graph.youtube.approvedPlaylistVideoIds())) {
            Access.BlockedKind -> _ui.value = WatchUi.Blocked(summary)
            Access.NotApproved -> _ui.value = WatchUi.Locked(summary)
            Access.Approved -> {
                val source = graph.sources.build(info)
                if (source == null) {
                    Log.w(TAG, "no playable source for $videoId")
                    _ui.value = WatchUi.Failed
                    return
                }
                this.info = info
                _qualities.value = graph.sources.heights(info)
                player.setMediaSource(source, graph.history.resumeFrom(videoId))
                player.prepare()
                player.playWhenReady = true
                watching(summary)
                _ui.value = WatchUi.Playing(summary, info.description, channel?.subscriberCount ?: -1, offline = false)
            }
        }
    }

    private fun playOfflineIfPossible(videoId: String): Boolean {
        val record = graph.downloads.find(videoId) ?: return false
        val files = graph.downloads.playableFiles(videoId) ?: return false
        val video = record.video
        val whitelist = graph.whitelist.whitelist.value
        val access = PlaybackGate.access(video.id, video.channelId, whitelist, graph.youtube.approvedPlaylistVideoIds())
        if (access != Access.Approved) return false
        player.setMediaSource(graph.sources.buildOffline(files.first, files.second), graph.history.resumeFrom(videoId))
        player.prepare()
        player.playWhenReady = true
        watching(video)
        _ui.value = WatchUi.Playing(video, description = "", subscribers = -1, offline = true)
        return true
    }

    private companion object {
        const val TAG = "KidsWatch"
    }
}
