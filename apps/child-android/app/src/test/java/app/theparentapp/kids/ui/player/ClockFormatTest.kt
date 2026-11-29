package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Test

class ClockFormatTest {
    @Test fun formatsMinutesAndSeconds() {
        assertEquals("0:42", formatClock(42_000))
        assertEquals("10:05", formatClock(605_000))
    }

    @Test fun formatsHours() {
        assertEquals("1:02:05", formatClock(3_725_000))
    }

    @Test fun truncatesPartialSeconds() {
        assertEquals("0:01", formatClock(1_999))
        assertEquals("0:00", formatClock(999))
    }

    @Test fun clampsNegativeAndUnsetToZero() {
        assertEquals("0:00", formatClock(-5))
        assertEquals("0:00", formatClock(0))
    }
}
