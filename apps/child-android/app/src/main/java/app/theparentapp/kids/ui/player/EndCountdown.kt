package app.theparentapp.kids.ui.player

import kotlin.math.ceil

const val END_COUNTDOWN_SECONDS = 5

fun countdownSecondsLeft(progress: Float): Int =
    ceil((1f - progress.coerceIn(0f, 1f)) * END_COUNTDOWN_SECONDS).toInt()
