package app.theparentapp.kids.ui

import org.junit.Assert.assertEquals
import org.junit.Test

class CollapsingTopBarTest {
    @Test fun scrollingDownHidesTheBarUpToItsHeight() {
        assertEquals(-30f, nextBarOffset(0f, -30f, 100f, null), 0f)
        assertEquals(-100f, nextBarOffset(-90f, -50f, 100f, null), 0f)
    }

    @Test fun scrollingUpBringsTheBarBackImmediately() {
        assertEquals(-40f, nextBarOffset(-100f, 60f, 100f, null), 0f)
        assertEquals(0f, nextBarOffset(-20f, 80f, 100f, null), 0f)
    }

    @Test fun barNeverLeavesAGapNearTheListTop() {
        assertEquals(-25f, nextBarOffset(-100f, 60f, 100f, 25f), 0f)
    }

    @Test fun shortListsDoNotMoveTheBar() {
        assertEquals(0f, nextBarOffset(0f, 0f, 100f, 0f), 0f)
    }
}
