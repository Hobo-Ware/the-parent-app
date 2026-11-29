package app.theparentapp.kids.ui.player

import androidx.media3.common.Player

internal data class PlayerSnapshot(
    val playWhenReady: Boolean,
    val state: Int,
    val positionMs: Long,
    val bufferedMs: Long,
    val durationMs: Long,
    val seekable: Boolean,
    val speed: Float,
    val videoHeight: Int,
) {
    val ended: Boolean get() = state == Player.STATE_ENDED
    val buffering: Boolean get() = state == Player.STATE_BUFFERING
    val playing: Boolean get() = playWhenReady && (state == Player.STATE_READY || state == Player.STATE_BUFFERING)
}

internal fun Player.readSnapshot(): PlayerSnapshot = PlayerSnapshot(
    playWhenReady = playWhenReady,
    state = playbackState,
    positionMs = currentPosition.coerceAtLeast(0L),
    bufferedMs = bufferedPosition.coerceAtLeast(0L),
    durationMs = duration.coerceAtLeast(0L),
    seekable = isCurrentMediaItemSeekable,
    speed = playbackParameters.speed,
    videoHeight = videoSize.height,
)
