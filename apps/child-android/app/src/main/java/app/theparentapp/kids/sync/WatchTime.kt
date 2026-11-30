package app.theparentapp.kids.sync

import kotlinx.serialization.Serializable
import java.time.LocalDate

/** Mirrors WatchTimeEntry in packages/sync-protocol: one channel, one local day, no video ids. */
@Serializable
data class WatchTimeEntry(
    val day: String,
    val channelId: String,
    val channelTitle: String,
    val seconds: Int,
)

object WatchTime {
    const val KEEP_DAYS = 30L
    const val MAX_UPLOAD = 40
    private const val MAX_DAY_SECONDS = 86_400
    private val CHANNEL_ID = Regex("^UC[A-Za-z0-9_-]{22}$")

    fun isTrackable(channelId: String?): Boolean = channelId != null && CHANNEL_ID.matches(channelId)

    fun add(
        pending: List<WatchTimeEntry>,
        day: LocalDate,
        channelId: String,
        channelTitle: String,
        seconds: Int,
    ): List<WatchTimeEntry> {
        if (seconds <= 0 || !isTrackable(channelId)) return keepRecent(pending, day)
        val key = day.toString()
        val title = channelTitle.trim().take(300).ifEmpty { channelId }
        val existing = pending.firstOrNull { it.day == key && it.channelId == channelId }
        val updated = if (existing == null) {
            pending + WatchTimeEntry(key, channelId, title, seconds.coerceAtMost(MAX_DAY_SECONDS))
        } else {
            pending.map {
                if (it === existing) it.copy(channelTitle = title, seconds = (it.seconds + seconds).coerceAtMost(MAX_DAY_SECONDS)) else it
            }
        }
        return keepRecent(updated, day)
    }

    /** Takes off what the server accepted; time added while the upload ran stays pending. */
    fun subtract(pending: List<WatchTimeEntry>, sent: List<WatchTimeEntry>): List<WatchTimeEntry> =
        pending.mapNotNull { entry ->
            val done = sent.firstOrNull { it.day == entry.day && it.channelId == entry.channelId } ?: return@mapNotNull entry
            val left = entry.seconds - done.seconds
            if (left > 0) entry.copy(seconds = left) else null
        }

    private fun keepRecent(pending: List<WatchTimeEntry>, today: LocalDate): List<WatchTimeEntry> {
        val first = today.minusDays(KEEP_DAYS - 1).toString()
        return pending.filter { it.day >= first }
    }
}
