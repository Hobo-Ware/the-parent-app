package app.theparentapp.kids.ui.player

import kotlin.math.abs

enum class SheetTarget { Expanded, Minimized, Dismissed }

object SheetGestures {
    const val MINIMIZE_FRACTION = 0.30f
    const val DISMISS_FRACTION = 0.35f
    const val HORIZONTAL_DISMISS_FRACTION = 0.40f
    const val FLING_DP_PER_SECOND = 600f
    const val FULLSCREEN_SWIPE_DP = 56f

    /** progress: 0 expanded, 1 minimized, above 1 while swiping the mini bar down. Velocity is positive downwards. */
    fun settle(progress: Float, velocity: Float, startedMinimized: Boolean, flingVelocity: Float, dismissRange: Float): SheetTarget {
        if (progress > 1f) {
            val past = if (dismissRange > 0f) (progress - 1f) / dismissRange else 1f
            return if (past >= DISMISS_FRACTION || velocity >= flingVelocity) SheetTarget.Dismissed else SheetTarget.Minimized
        }
        return when {
            velocity >= flingVelocity -> SheetTarget.Minimized
            velocity <= -flingVelocity -> SheetTarget.Expanded
            startedMinimized -> if (progress < 1f - MINIMIZE_FRACTION) SheetTarget.Expanded else SheetTarget.Minimized
            else -> if (progress > MINIMIZE_FRACTION) SheetTarget.Minimized else SheetTarget.Expanded
        }
    }

    /** distance and velocity are both measured in the direction the swipe commits to. */
    fun swipeCommits(distance: Float, velocity: Float, threshold: Float, flingVelocity: Float): Boolean =
        distance >= threshold || (distance > 0f && velocity >= flingVelocity)

    fun dismissesHorizontally(offset: Float, velocity: Float, width: Float, flingVelocity: Float): Boolean {
        if (abs(offset) >= width * HORIZONTAL_DISMISS_FRACTION) return true
        return abs(velocity) >= flingVelocity && offset * velocity > 0f
    }

    fun fullscreenForOrientation(landscape: Boolean, expanded: Boolean, current: Boolean): Boolean = when {
        landscape && expanded -> true
        !landscape -> false
        else -> current
    }
}
