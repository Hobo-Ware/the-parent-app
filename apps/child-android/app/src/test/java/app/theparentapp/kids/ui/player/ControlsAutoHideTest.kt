package app.theparentapp.kids.ui.player

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ControlsAutoHideTest {
    @Test fun hidesOnlyWhilePlayingAndIdle() {
        assertTrue(shouldAutoHide(playing = true, scrubbing = false, sheetOpen = false))
        assertFalse(shouldAutoHide(playing = false, scrubbing = false, sheetOpen = false))
        assertFalse(shouldAutoHide(playing = true, scrubbing = true, sheetOpen = false))
        assertFalse(shouldAutoHide(playing = true, scrubbing = false, sheetOpen = true))
    }
}
