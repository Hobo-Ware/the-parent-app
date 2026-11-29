package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PinchZoomTest {
    @Test fun pinchOutZoomsToFill() {
        assertEquals(true, pinchZoomToFill(1.5f))
    }

    @Test fun pinchInRestoresOriginal() {
        assertEquals(false, pinchZoomToFill(0.6f))
    }

    @Test fun smallJitterDoesNothing() {
        assertNull(pinchZoomToFill(1.05f))
        assertNull(pinchZoomToFill(0.95f))
    }
}
