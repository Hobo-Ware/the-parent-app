package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Test

class QualityOptionsTest {
    @Test fun listsAutoThenDescendingHeights() {
        val options = qualityOptions(listOf(480, 1080, 720, 720), playingHeight = 720)
        assertEquals(listOf("Auto (720p)", "1080p", "720p", "480p"), options.map { it.label })
        assertEquals(listOf(null, 1080, 720, 480), options.map { it.height })
    }

    @Test fun autoHasNoHeightSuffixWhenUnknown() {
        assertEquals("Auto", qualityOptions(listOf(360), playingHeight = null).first().label)
        assertEquals("Auto", qualityOptions(listOf(360), playingHeight = 0).first().label)
    }

    @Test fun dropsNonPositiveHeights() {
        assertEquals(listOf("Auto"), qualityOptions(listOf(0, -1), playingHeight = null).map { it.label })
    }

    @Test fun summaryFollowsSelection() {
        val options = qualityOptions(listOf(720, 480), playingHeight = 480)
        assertEquals("Auto (480p)", selectedQualityLabel(options, null))
        assertEquals("720p", selectedQualityLabel(options, 720))
        assertEquals("1080p", selectedQualityLabel(options, 1080))
    }
}
