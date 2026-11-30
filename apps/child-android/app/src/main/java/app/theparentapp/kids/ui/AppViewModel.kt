package app.theparentapp.kids.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.theparentapp.kids.KidsApp
import app.theparentapp.kids.sync.AccessRequest
import app.theparentapp.kids.downloads.DownloadState
import app.theparentapp.kids.player.PlaybackController
import app.theparentapp.kids.player.WatchUi
import app.theparentapp.kids.sync.NewAccessRequest
import app.theparentapp.kids.sync.SyncStatus
import app.theparentapp.kids.sync.WatchHistory
import app.theparentapp.kids.trust.Whitelist
import app.theparentapp.kids.youtube.Access
import app.theparentapp.kids.youtube.ChannelSummary
import app.theparentapp.kids.youtube.PlaybackGate
import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.distinctUntilChangedBy
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class FeedState(val videos: List<VideoSummary>, val loading: Boolean, val failed: Boolean = false)

class AppViewModel(application: Application) : AndroidViewModel(application) {
    val graph = (application as KidsApp).graph
    val pairing = graph.whitelist.pairing
    val whitelist: StateFlow<Whitelist> = graph.whitelist.whitelist
    val status = graph.whitelist.status
    val requests: StateFlow<List<AccessRequest>> = graph.requests.requests
    val downloads = graph.downloads.items
    val history = graph.history.entries
    val watchProgress: StateFlow<Map<String, Float>> = graph.history.entries
        .map { entries -> entries.mapNotNull { e -> WatchHistory.progress(e)?.let { e.video.id to it } }.toMap() }
        .stateIn(viewModelScope, SharingStarted.Eagerly, emptyMap())

    private val _feed = MutableStateFlow(FeedState(graph.youtube.cachedFeed(), loading = true))
    val feed: StateFlow<FeedState> = _feed.asStateFlow()

    val playback = PlaybackController(application, graph, viewModelScope, this::upNext)

    private val _channels = MutableStateFlow(channelSummaries())
    val channels: StateFlow<List<ChannelSummary>> = _channels.asStateFlow()

    private var pollJob: Job? = null
    private var feedJob: Job? = null

    init {
        viewModelScope.launch {
            whitelist.distinctUntilChangedBy { it.issuedAtMs }.drop(1).collect {
                graph.downloads.retainOnly { video -> isPlayable(video.id, video.channelId) }
                reloadFeed(force = false)
            }
        }
        reloadFeed(force = false)
    }

    fun onForeground() {
        pollJob?.cancel()
        pollJob = viewModelScope.launch {
            while (isActive) {
                graph.whitelist.refresh()
                graph.requests.refresh()
                playback.checkpointWatchTime()
                graph.watchTime.uploadIfDue()
                delay(if (graph.requests.hasPending) FAST_POLL_MS else SLOW_POLL_MS)
            }
        }
    }

    fun onBackground() {
        pollJob?.cancel()
        playback.checkpointWatchTime()
        viewModelScope.launch { graph.watchTime.upload() }
    }

    fun refreshAll() {
        viewModelScope.launch {
            graph.whitelist.refresh()
            graph.requests.refresh()
            reloadFeed(force = true)
        }
    }

    fun reloadFeed(force: Boolean) {
        feedJob?.cancel()
        feedJob = viewModelScope.launch {
            val current = whitelist.value
            if (current.isEmpty) {
                _feed.value = FeedState(emptyList(), loading = false)
                _channels.value = emptyList()
                return@launch
            }
            _feed.value = _feed.value.copy(loading = true, failed = false)
            val result = runCatching { graph.youtube.feed(current, force) }
            _channels.value = channelSummaries()
            _feed.value = result.fold(
                onSuccess = { FeedState(it, loading = false) },
                onFailure = { FeedState(_feed.value.videos, loading = false, failed = true) },
            )
        }
    }

    fun upNext(current: WatchUi.Playing): List<VideoSummary> =
        if (current.offline || status.value == SyncStatus.Offline) downloadedUpNext(current.video) else feedUpNext(current.video)

    private fun downloadedUpNext(current: VideoSummary): List<VideoSummary> =
        downloads.value.filter { it.state == DownloadState.Done && it.video.id != current.id }.map { it.video }

    private fun feedUpNext(current: VideoSummary): List<VideoSummary> {
        val feed = feed.value.videos.filter { it.id != current.id }
        val sameChannel = feed.filter { it.channelId != null && it.channelId == current.channelId }
        return (sameChannel + feed).distinctBy { it.id }.take(UP_NEXT_LIMIT)
    }

    fun isPlayable(videoId: String, channelId: String?): Boolean =
        PlaybackGate.access(videoId, channelId, whitelist.value, graph.youtube.approvedPlaylistVideoIds()) == Access.Approved

    fun requestFor(target: String, refId: String): AccessRequest? = requests.value.firstOrNull { it.target == target && it.refId == refId }

    suspend fun ask(request: NewAccessRequest): Boolean = graph.requests.ask(request).isSuccess

    fun download(video: VideoSummary) {
        if (isPlayable(video.id, video.channelId)) graph.downloads.enqueue(video)
    }

    fun deleteDownload(videoId: String) = graph.downloads.delete(videoId)

    fun pair(code: String): Boolean {
        val ok = graph.whitelist.pair(code)
        if (ok) refreshAll()
        return ok
    }

    fun unpair() {
        graph.whitelist.unpair()
        graph.requests.clear()
        graph.watchTime.clear()
        graph.history.clear()
        graph.downloads.retainOnly { false }
        _feed.value = FeedState(emptyList(), loading = false)
    }

    override fun onCleared() {
        playback.release()
    }

    private fun channelSummaries(): List<ChannelSummary> =
        whitelist.value.channels.map { approved ->
            graph.youtube.cachedChannel(approved.refId) ?: ChannelSummary(approved.refId, approved.title)
        }

    private companion object {
        const val FAST_POLL_MS = 15_000L
        const val SLOW_POLL_MS = 60_000L
        const val UP_NEXT_LIMIT = 20
    }
}
