package app.theparentapp.kids.ui.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SheetGesturesTest {
    private val fling = 1000f
    private val range = 0.1f

    private fun settle(progress: Float, velocity: Float = 0f, startedMinimized: Boolean = false) =
        SheetGestures.settle(progress, velocity, startedMinimized, fling, range)

    @Test
    fun `should spring back to expanded when released before 30 percent`() {
        assertEquals(SheetTarget.Expanded, settle(0.29f))
    }

    @Test
    fun `should minimize when released past 30 percent`() {
        assertEquals(SheetTarget.Minimized, settle(0.31f))
    }

    @Test
    fun `should minimize on a fast downward fling from the top`() {
        assertEquals(SheetTarget.Minimized, settle(0.05f, velocity = 1500f))
    }

    @Test
    fun `should expand on a fast upward fling from the mini bar`() {
        assertEquals(SheetTarget.Expanded, settle(0.95f, velocity = -1500f, startedMinimized = true))
    }

    @Test
    fun `should stay minimized when a drag up from the mini bar is short`() {
        assertEquals(SheetTarget.Minimized, settle(0.8f, startedMinimized = true))
    }

    @Test
    fun `should expand when a drag up from the mini bar passes 30 percent`() {
        assertEquals(SheetTarget.Expanded, settle(0.6f, startedMinimized = true))
    }

    @Test
    fun `should dismiss when the mini bar is swiped far down`() {
        assertEquals(SheetTarget.Dismissed, settle(1.04f, startedMinimized = true))
    }

    @Test
    fun `should return to the dock when the mini bar is swiped down only a little`() {
        assertEquals(SheetTarget.Minimized, settle(1.01f, startedMinimized = true))
    }

    @Test
    fun `should dismiss the mini bar on a fast downward fling`() {
        assertEquals(SheetTarget.Dismissed, settle(1.005f, velocity = 1500f, startedMinimized = true))
    }

    @Test
    fun `should commit a swipe past the threshold`() {
        assertTrue(SheetGestures.swipeCommits(distance = 60f, velocity = 0f, threshold = 56f, flingVelocity = fling))
        assertFalse(SheetGestures.swipeCommits(distance = 40f, velocity = 0f, threshold = 56f, flingVelocity = fling))
    }

    @Test
    fun `should commit a short fast swipe but not a fast jitter with no distance`() {
        assertTrue(SheetGestures.swipeCommits(distance = 10f, velocity = 2000f, threshold = 56f, flingVelocity = fling))
        assertFalse(SheetGestures.swipeCommits(distance = 0f, velocity = 2000f, threshold = 56f, flingVelocity = fling))
    }

    @Test
    fun `should dismiss horizontally past 40 percent of the width`() {
        assertTrue(SheetGestures.dismissesHorizontally(offset = -450f, velocity = 0f, width = 1000f, flingVelocity = fling))
        assertFalse(SheetGestures.dismissesHorizontally(offset = -300f, velocity = 0f, width = 1000f, flingVelocity = fling))
    }

    @Test
    fun `should dismiss horizontally on a fling in the drag direction only`() {
        assertTrue(SheetGestures.dismissesHorizontally(offset = 100f, velocity = 1500f, width = 1000f, flingVelocity = fling))
        assertFalse(SheetGestures.dismissesHorizontally(offset = 100f, velocity = -1500f, width = 1000f, flingVelocity = fling))
    }

    @Test
    fun `should enter fullscreen when the phone turns to landscape with the sheet expanded`() {
        assertTrue(SheetGestures.fullscreenForOrientation(landscape = true, expanded = true, current = false))
    }

    @Test
    fun `should not enter fullscreen in landscape while the sheet is minimized`() {
        assertFalse(SheetGestures.fullscreenForOrientation(landscape = true, expanded = false, current = false))
    }

    @Test
    fun `should leave fullscreen when the phone turns back to portrait`() {
        assertFalse(SheetGestures.fullscreenForOrientation(landscape = false, expanded = true, current = true))
    }
}
