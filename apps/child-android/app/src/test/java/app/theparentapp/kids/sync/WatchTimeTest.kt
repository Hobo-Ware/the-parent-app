package app.theparentapp.kids.sync

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate

class WatchTimeTest {
    private val sciShow = "UCRFIPG2u1DxKLNuE3y2SjHA"
    private val nasa = "UCLA_DiR1FfKNvjuUpBHmylQ"
    private val today = LocalDate.parse("2026-11-30")

    @Test
    fun addsSecondsPerChannelPerDay() {
        var pending = WatchTime.add(emptyList(), today, sciShow, "SciShow Kids", 60)
        pending = WatchTime.add(pending, today, sciShow, "SciShow Kids", 30)
        pending = WatchTime.add(pending, today, nasa, "NASA", 10)
        pending = WatchTime.add(pending, today.minusDays(1), nasa, "NASA", 5)
        assertEquals(
            listOf(
                WatchTimeEntry("2026-11-30", sciShow, "SciShow Kids", 90),
                WatchTimeEntry("2026-11-30", nasa, "NASA", 10),
                WatchTimeEntry("2026-11-29", nasa, "NASA", 5),
            ),
            pending,
        )
    }

    @Test
    fun ignoresNoTimeAndNonChannelIds() {
        assertEquals(emptyList<WatchTimeEntry>(), WatchTime.add(emptyList(), today, sciShow, "x", 0))
        assertEquals(emptyList<WatchTimeEntry>(), WatchTime.add(emptyList(), today, "dQw4w9WgXcQ", "x", 60))
    }

    @Test
    fun capsADayAt24Hours() {
        val pending = WatchTime.add(WatchTime.add(emptyList(), today, nasa, "NASA", 80_000), today, nasa, "NASA", 80_000)
        assertEquals(86_400, pending.single().seconds)
    }

    @Test
    fun dropsDaysOlderThan30() {
        val old = listOf(WatchTimeEntry("2026-10-31", nasa, "NASA", 5), WatchTimeEntry("2026-11-01", nasa, "NASA", 7))
        assertEquals(listOf(WatchTimeEntry("2026-11-01", nasa, "NASA", 7)), WatchTime.add(old, today, nasa, "NASA", 0))
    }

    @Test
    fun subtractKeepsTimeAddedDuringTheUpload() {
        val sent = listOf(WatchTimeEntry("2026-11-30", nasa, "NASA", 60), WatchTimeEntry("2026-11-30", sciShow, "SciShow Kids", 30))
        val now = listOf(WatchTimeEntry("2026-11-30", nasa, "NASA", 75), WatchTimeEntry("2026-11-30", sciShow, "SciShow Kids", 30))
        assertEquals(listOf(WatchTimeEntry("2026-11-30", nasa, "NASA", 15)), WatchTime.subtract(now, sent))
    }
}
