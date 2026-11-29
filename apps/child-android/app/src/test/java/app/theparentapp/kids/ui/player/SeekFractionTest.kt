package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Test

class SeekFractionTest {
    @Test fun mapsXAcrossTheInsetTrack() {
        assertEquals(0f, seekFraction(0f, 200f, 10f), 0.0001f)
        assertEquals(0f, seekFraction(10f, 200f, 10f), 0.0001f)
        assertEquals(0.5f, seekFraction(100f, 200f, 10f), 0.0001f)
        assertEquals(1f, seekFraction(190f, 200f, 10f), 0.0001f)
        assertEquals(1f, seekFraction(500f, 200f, 10f), 0.0001f)
    }

    @Test fun degenerateWidthIsZero() {
        assertEquals(0f, seekFraction(5f, 10f, 10f), 0.0001f)
    }
}
