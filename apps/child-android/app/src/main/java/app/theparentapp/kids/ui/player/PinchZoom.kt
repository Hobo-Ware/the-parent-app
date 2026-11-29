package app.theparentapp.kids.ui.player

fun pinchZoomToFill(spanRatio: Float): Boolean? = when {
    spanRatio >= 1.2f -> true
    spanRatio <= 0.8f -> false
    else -> null
}
