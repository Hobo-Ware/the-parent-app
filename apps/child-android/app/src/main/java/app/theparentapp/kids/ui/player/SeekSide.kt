package app.theparentapp.kids.ui.player

const val SEEK_STEP_MS = 10_000L

enum class SeekSide { Back, Forward }

fun seekSideAt(x: Float, width: Float): SeekSide? = when {
    width <= 0f -> null
    x < width / 3f -> SeekSide.Back
    x > width * 2f / 3f -> SeekSide.Forward
    else -> null
}

fun SeekSide.targetMs(positionMs: Long, durationMs: Long): Long {
    val moved = if (this == SeekSide.Back) positionMs - SEEK_STEP_MS else positionMs + SEEK_STEP_MS
    return moved.coerceIn(0L, durationMs.coerceAtLeast(0L))
}
