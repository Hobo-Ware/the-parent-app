package app.theparentapp.kids.ui.player

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

@Stable
class WatchSheetState(private val scope: CoroutineScope) {
    var progress by mutableFloatStateOf(0f)
        private set
    var offsetX by mutableFloatStateOf(0f)
        private set
    var appear by mutableFloatStateOf(0f)
        private set
    var fullscreen by mutableStateOf(false)
    var zoomToFill by mutableStateOf(false)
    var sensorDriven by mutableStateOf(false)

    private var job: Job? = null

    fun dragBy(delta: Float, travel: Float, maxProgress: Float) {
        if (travel <= 0f) return
        job?.cancel()
        progress = (progress + delta / travel).coerceIn(0f, maxProgress)
    }

    fun dragXBy(delta: Float) {
        job?.cancel()
        offsetX += delta
    }

    fun enterFullscreen() {
        sensorDriven = false
        fullscreen = true
    }

    fun expand() {
        fullscreen = false
        animateProgress(0f, 0f)
    }

    fun minimize() {
        fullscreen = false
        animateProgress(1f, 0f)
    }

    fun animateProgress(target: Float, velocity: Float, onDone: () -> Unit = {}) {
        job?.cancel()
        job = scope.launch {
            animate(progress, target, velocity, spring(stiffness = Spring.StiffnessMediumLow)) { value, _ -> progress = value }
            onDone()
        }
    }

    fun animateOffsetX(target: Float, onDone: () -> Unit = {}) {
        job?.cancel()
        job = scope.launch {
            animate(offsetX, target, 0f, tween(DISMISS_MS)) { value, _ -> offsetX = value }
            onDone()
        }
    }

    fun enter() {
        job?.cancel()
        job = scope.launch {
            animate(appear, 1f, 0f, tween(ENTER_MS)) { value, _ -> appear = value }
        }
    }

    fun reset() {
        job?.cancel()
        progress = 0f
        offsetX = 0f
        appear = 0f
        fullscreen = false
        sensorDriven = false
        zoomToFill = false
    }

    private companion object {
        const val DISMISS_MS = 200
        const val ENTER_MS = 260
    }
}

@Composable
fun rememberWatchSheetState(): WatchSheetState {
    val scope = rememberCoroutineScope()
    return remember { WatchSheetState(scope) }
}
