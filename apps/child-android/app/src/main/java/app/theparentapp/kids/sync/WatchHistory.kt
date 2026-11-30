package app.theparentapp.kids.sync

import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.serialization.Serializable

@Serializable
data class HistoryEntry(
    val video: VideoSummary,
    val positionMs: Long,
    val durationMs: Long,
    val watchedAtMs: Long,
)

object WatchHistory {
    const val MAX_ENTRIES = 200
    const val MIN_RESUME_MS = 10_000L
    const val END_MARGIN_MS = 20_000L

    fun record(
        entries: List<HistoryEntry>,
        video: VideoSummary,
        positionMs: Long,
        durationMs: Long,
        nowMs: Long,
    ): List<HistoryEntry> {
        val known = entries.firstOrNull { it.video.id == video.id }
        val duration = if (durationMs > 0) durationMs else known?.durationMs ?: video.durationSec * 1000
        val entry = HistoryEntry(video, positionMs.coerceAtLeast(0), duration.coerceAtLeast(0), nowMs)
        return (listOf(entry) + entries.filter { it.video.id != video.id }).take(MAX_ENTRIES)
    }

    fun resumeFrom(entry: HistoryEntry?): Long {
        if (entry == null || entry.durationMs <= 0) return 0
        val nearEnd = entry.positionMs >= entry.durationMs - END_MARGIN_MS
        return if (entry.positionMs < MIN_RESUME_MS || nearEnd) 0 else entry.positionMs
    }

    fun progress(entry: HistoryEntry): Float? {
        if (entry.durationMs <= 0 || entry.positionMs < MIN_RESUME_MS) return null
        if (entry.positionMs >= entry.durationMs - END_MARGIN_MS) return 1f
        return (entry.positionMs.toFloat() / entry.durationMs).coerceIn(0f, 1f)
    }
}
