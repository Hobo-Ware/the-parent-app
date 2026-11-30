package app.theparentapp.kids.sync

import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json

class HistoryRepository(
    private val store: LocalStore,
    private val nowMs: () -> Long = System::currentTimeMillis,
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(HistoryEntry.serializer())
    private val _entries = MutableStateFlow(load())
    val entries: StateFlow<List<HistoryEntry>> = _entries.asStateFlow()

    fun record(video: VideoSummary, positionMs: Long, durationMs: Long) {
        save(WatchHistory.record(_entries.value, video, positionMs, durationMs, nowMs()))
    }

    fun resumeFrom(videoId: String): Long = WatchHistory.resumeFrom(_entries.value.firstOrNull { it.video.id == videoId })

    fun clear() {
        store.delete(FILE)
        _entries.value = emptyList()
    }

    private fun save(next: List<HistoryEntry>) {
        _entries.value = next
        store.write(FILE, json.encodeToString(serializer, next))
    }

    private fun load(): List<HistoryEntry> =
        store.read(FILE)?.let { runCatching { json.decodeFromString(serializer, it) }.getOrNull() } ?: emptyList()

    private companion object {
        const val FILE = "history.json"
    }
}
