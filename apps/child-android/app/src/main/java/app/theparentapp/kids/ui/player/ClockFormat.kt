package app.theparentapp.kids.ui.player

import app.theparentapp.kids.ui.Format

fun formatClock(ms: Long): String {
    val seconds = ms.coerceAtLeast(0) / 1000
    return if (seconds == 0L) "0:00" else Format.duration(seconds)
}
