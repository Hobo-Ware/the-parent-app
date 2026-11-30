package app.theparentapp.kids.sync

import app.theparentapp.kids.youtube.VideoSummary
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class WatchHistoryTest {
    private fun video(id: String, durationSec: Long = 600) = VideoSummary(id = id, title = "Video $id", thumbnailUrl = "", durationSec = durationSec)

    @Test
    fun `puts the latest video first and keeps one entry per video`() {
        val a = WatchHistory.record(emptyList(), video("a"), 1_000, 600_000, 1)
        val b = WatchHistory.record(a, video("b"), 2_000, 600_000, 2)
        val again = WatchHistory.record(b, video("a"), 90_000, 0, 3)
        assertEquals(listOf("a", "b"), again.map { it.video.id })
        assertEquals(90_000L, again.first().positionMs)
        assertEquals(600_000L, again.first().durationMs)
    }

    @Test
    fun `keeps at most the newest entries`() {
        val full = (1..WatchHistory.MAX_ENTRIES + 5).fold(emptyList<HistoryEntry>()) { list, i ->
            WatchHistory.record(list, video("v$i"), 0, 600_000, i.toLong())
        }
        assertEquals(WatchHistory.MAX_ENTRIES, full.size)
        assertEquals("v${WatchHistory.MAX_ENTRIES + 5}", full.first().video.id)
    }

    @Test
    fun `resumes only from the middle of a video`() {
        fun at(position: Long) = HistoryEntry(video("a"), position, 600_000, 0)
        assertEquals(0L, WatchHistory.resumeFrom(null))
        assertEquals(0L, WatchHistory.resumeFrom(at(5_000)))
        assertEquals(120_000L, WatchHistory.resumeFrom(at(120_000)))
        assertEquals(0L, WatchHistory.resumeFrom(at(590_000)))
        assertEquals(0L, WatchHistory.resumeFrom(HistoryEntry(video("a"), 120_000, 0, 0)))
    }

    @Test
    fun `shows a progress bar once a video is partly or fully watched`() {
        assertNull(WatchHistory.progress(HistoryEntry(video("a"), 2_000, 600_000, 0)))
        assertEquals(0.5f, WatchHistory.progress(HistoryEntry(video("a"), 300_000, 600_000, 0)))
        assertEquals(1f, WatchHistory.progress(HistoryEntry(video("a"), 595_000, 600_000, 0)))
    }
}
