package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SeekBurstTest {
    @Test fun mapsOuterThirdsToSides() {
        assertEquals(SeekSide.Back, seekSideAt(10f, 300f))
        assertEquals(SeekSide.Forward, seekSideAt(290f, 300f))
        assertNull(seekSideAt(150f, 300f))
        assertNull(seekSideAt(100f, 300f))
        assertNull(seekSideAt(5f, 0f))
    }

    @Test fun seeksTenSecondsAndClamps() {
        assertEquals(40_000L, SeekSide.Back.targetMs(50_000, 600_000))
        assertEquals(60_000L, SeekSide.Forward.targetMs(50_000, 600_000))
        assertEquals(0L, SeekSide.Back.targetMs(4_000, 600_000))
        assertEquals(600_000L, SeekSide.Forward.targetMs(595_000, 600_000))
        assertEquals(0L, SeekSide.Forward.targetMs(0, 0))
    }

    @Test fun accumulatesWithinWindowOnSameSide() {
        val first = SeekBurst.start(SeekSide.Forward, 1_000)
        assertEquals(10, first.seconds)
        val second = first.next(SeekSide.Forward, 1_600)
        assertEquals(20, second.seconds)
        val third = second.next(SeekSide.Forward, 2_300)
        assertEquals(30, third.seconds)
    }

    @Test fun windowMeasuredFromLastTap() {
        val first = SeekBurst.start(SeekSide.Back, 0)
        assertTrue(first.isActive(700))
        assertFalse(first.isActive(701))
        assertEquals(1, first.next(SeekSide.Back, 701).taps)
    }

    @Test fun otherSideRestartsTheCount() {
        val first = SeekBurst.start(SeekSide.Forward, 0).next(SeekSide.Forward, 300)
        val flipped = first.next(SeekSide.Back, 500)
        assertEquals(SeekSide.Back, flipped.side)
        assertEquals(10, flipped.seconds)
    }
}
