package app.theparentapp.kids.ui.player

const val CONTROLS_HIDE_DELAY_MS = 3000L

fun shouldAutoHide(playing: Boolean, scrubbing: Boolean, sheetOpen: Boolean): Boolean = playing && !scrubbing && !sheetOpen
