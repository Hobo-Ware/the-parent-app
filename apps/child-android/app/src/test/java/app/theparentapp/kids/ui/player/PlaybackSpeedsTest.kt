package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Test

class PlaybackSpeedsTest {
    @Test fun offersYouTubesList() {
        assertEquals(listOf(0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f), PlaybackSpeeds.options)
    }

    @Test fun labelsNormalAndMultipliers() {
        assertEquals("Normal", PlaybackSpeeds.label(1f))
        assertEquals("0.25x", PlaybackSpeeds.label(0.25f))
        assertEquals("1.5x", PlaybackSpeeds.label(1.5f))
        assertEquals("2x", PlaybackSpeeds.label(2f))
    }
}
