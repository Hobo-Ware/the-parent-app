package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Test

class EndCountdownTest {
    @Test fun countsDownFromFiveToZero() {
        assertEquals(5, countdownSecondsLeft(0f))
        assertEquals(5, countdownSecondsLeft(0.1f))
        assertEquals(3, countdownSecondsLeft(0.5f))
        assertEquals(1, countdownSecondsLeft(0.9f))
        assertEquals(0, countdownSecondsLeft(1f))
    }

    @Test fun clampsOutOfRangeProgress() {
        assertEquals(5, countdownSecondsLeft(-1f))
        assertEquals(0, countdownSecondsLeft(2f))
    }
}
