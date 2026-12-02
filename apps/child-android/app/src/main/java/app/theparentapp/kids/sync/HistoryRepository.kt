package app.theparentapp.kids.sync

import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class HistoryRepository(
    store: LocalStore,
    private val nowMs: () -> Long = System::currentTimeMillis,
) {
    private val file = JsonListFile(store, FILE, HistoryEntry.serializer())
    private val _entries = MutableStateFlow(file.read())
    val entries: StateFlow<List<HistoryEntry>> = _entries.asStateFlow()

    fun record(video: VideoSummary, positionMs: Long, durationMs: Long) {
        save(WatchHistory.record(_entries.value, video, positionMs, durationMs, nowMs()))
    }

    fun resumeFrom(videoId: String): Long = WatchHistory.resumeFrom(_entries.value.firstOrNull { it.video.id == videoId })

    fun clear() {
        file.delete()
        _entries.value = emptyList()
    }

    private fun save(next: List<HistoryEntry>) {
        _entries.value = next
        file.write(next)
    }

    private companion object {
        const val FILE = "history.json"
    }
}
