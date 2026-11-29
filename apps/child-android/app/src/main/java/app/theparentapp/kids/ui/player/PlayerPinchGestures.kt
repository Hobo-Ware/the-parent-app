package app.theparentapp.kids.ui.player

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput

@Composable
internal fun Modifier.playerPinchGestures(enabled: Boolean, onPinch: (zoomToFill: Boolean) -> Unit): Modifier {
    val isEnabled by rememberUpdatedState(enabled)
    val pinch by rememberUpdatedState(onPinch)
    return pointerInput(Unit) {
        awaitEachGesture {
            awaitFirstDown(requireUnconsumed = false)
            var startSpan = 0f
            var multiTouch = false
            var decided = false
            do {
                val event = awaitPointerEvent()
                val pressed = event.changes.filter { it.pressed }
                if (pressed.size >= 2) {
                    multiTouch = true
                    val span = (pressed[0].position - pressed[1].position).getDistance()
                    if (startSpan == 0f) {
                        startSpan = span
                    } else if (!decided && isEnabled) {
                        pinchZoomToFill(span / startSpan)?.let {
                            decided = true
                            pinch(it)
                        }
                    }
                }
                if (multiTouch) event.changes.forEach { it.consume() }
            } while (event.changes.any { it.pressed })
        }
    }
}
