package app.theparentapp.kids.ui.player

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.pointerInput
import kotlinx.coroutines.withTimeoutOrNull

@Composable
internal fun Modifier.playerTapGestures(
    burstActive: () -> Boolean,
    onTap: () -> Unit,
    onSeekTap: (SeekSide) -> Unit,
): Modifier {
    val isBurstActive by rememberUpdatedState(burstActive)
    val tap by rememberUpdatedState(onTap)
    val seekTap by rememberUpdatedState(onSeekTap)
    return pointerInput(Unit) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false)
            val up = waitForUpOrCancellation() ?: return@awaitEachGesture
            up.consume()
            val width = size.width.toFloat()
            val side = seekSideAt(up.position.x, width)
            if (isBurstActive()) {
                if (side != null) seekTap(side) else tap()
                return@awaitEachGesture
            }
            val second = withTimeoutOrNull(viewConfiguration.doubleTapTimeoutMillis) { awaitSecondTap() }
            if (second == null) {
                tap()
            } else {
                seekSideAt(second.x, width)?.let(seekTap)
            }
        }
    }
}

private suspend fun AwaitPointerEventScope.awaitSecondTap(): Offset? {
    awaitFirstDown(requireUnconsumed = false)
    val up = waitForUpOrCancellation() ?: return null
    up.consume()
    return up.position
}
