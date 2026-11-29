package app.theparentapp.kids.ui.player

fun seekFraction(x: Float, widthPx: Float, insetPx: Float): Float {
    val track = widthPx - 2 * insetPx
    if (track <= 0f) return 0f
    return ((x - insetPx) / track).coerceIn(0f, 1f)
}
