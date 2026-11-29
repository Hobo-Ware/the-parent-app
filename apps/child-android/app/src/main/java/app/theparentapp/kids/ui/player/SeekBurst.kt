package app.theparentapp.kids.ui.player

const val SEEK_BURST_WINDOW_MS = 700L

data class SeekBurst(val side: SeekSide, val taps: Int, val atMs: Long) {
    val seconds: Int get() = taps * (SEEK_STEP_MS / 1000).toInt()

    fun isActive(nowMs: Long): Boolean = nowMs - atMs <= SEEK_BURST_WINDOW_MS

    fun next(side: SeekSide, nowMs: Long): SeekBurst =
        if (side == this.side && isActive(nowMs)) copy(taps = taps + 1, atMs = nowMs) else start(side, nowMs)

    companion object {
        fun start(side: SeekSide, nowMs: Long): SeekBurst = SeekBurst(side, 1, nowMs)
    }
}
