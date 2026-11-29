package app.theparentapp.kids.ui.player

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.changedToUpIgnoreConsumed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids
import kotlin.math.abs
import kotlin.math.roundToInt

private val BarHeight = 48.dp
private val TrackHeight = 3.dp
private val TrackBottomGap = 14.dp
private val ThumbInset = 8.dp

@Composable
internal fun PlayerSeekBar(
    progress: Float,
    buffered: Float,
    scrubbing: Boolean,
    bubbleText: String,
    stateText: String,
    enabled: Boolean,
    onScrub: (Float) -> Unit,
    onScrubEnd: (Float) -> Unit,
    onScrubCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val t = Kids.tokens
    val density = LocalDensity.current
    val thumbDiameter by animateDpAsState(if (scrubbing) 16.dp else 12.dp, tween(120), label = "thumb")
    var widthPx by remember { mutableIntStateOf(0) }
    var bubbleSize by remember { mutableStateOf(IntSize.Zero) }
    val insetPx = with(density) { ThumbInset.toPx() }
    val trackBottomGapPx = with(density) { TrackBottomGap.toPx() }
    val alpha = if (enabled) 1f else 0.38f

    Box(
        modifier
            .fillMaxWidth()
            .height(BarHeight)
            .onSizeChanged { widthPx = it.width }
            .seekBarGestures(enabled, insetPx, onScrub, onScrubEnd, onScrubCancel)
            .semantics {
                contentDescription = "Seek bar"
                stateDescription = stateText
            },
    ) {
        Canvas(Modifier.matchParentSize()) {
            val trackY = size.height - trackBottomGapPx
            val trackWidth = size.width - 2 * insetPx
            val stroke = TrackHeight.toPx()
            drawLine(t.onMedia.copy(alpha = 0.3f * alpha), Offset(insetPx, trackY), Offset(insetPx + trackWidth, trackY), stroke, StrokeCap.Round)
            if (enabled) {
                drawLine(t.onMedia.copy(alpha = 0.5f), Offset(insetPx, trackY), Offset(insetPx + trackWidth * buffered.coerceIn(0f, 1f), trackY), stroke, StrokeCap.Round)
                val thumbX = insetPx + trackWidth * progress.coerceIn(0f, 1f)
                drawLine(t.accent, Offset(insetPx, trackY), Offset(thumbX, trackY), stroke, StrokeCap.Round)
                drawCircle(t.accent, thumbDiameter.toPx() / 2, Offset(thumbX, trackY))
            }
        }
        if (scrubbing && enabled) {
            val trackWidthPx = (widthPx - 2 * insetPx).coerceAtLeast(0f)
            val centerX = insetPx + trackWidthPx * progress.coerceIn(0f, 1f)
            val x = (centerX - bubbleSize.width / 2f).coerceIn(0f, (widthPx - bubbleSize.width).toFloat().coerceAtLeast(0f))
            val gapPx = with(density) { 20.dp.toPx() }
            val y = with(density) { BarHeight.toPx() } - trackBottomGapPx - gapPx - bubbleSize.height
            Text(
                bubbleText,
                color = t.onMedia,
                fontSize = 13.sp,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .offset { IntOffset(x.roundToInt(), y.roundToInt()) }
                    .onSizeChanged { bubbleSize = it }
                    .background(Color.Black.copy(alpha = 0.7f), RoundedCornerShape(4.dp))
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            )
        }
    }
}

@Composable
private fun Modifier.seekBarGestures(
    enabled: Boolean,
    insetPx: Float,
    onScrub: (Float) -> Unit,
    onScrubEnd: (Float) -> Unit,
    onScrubCancel: () -> Unit,
): Modifier {
    val scrub by rememberUpdatedState(onScrub)
    val scrubEnd by rememberUpdatedState(onScrubEnd)
    val scrubCancel by rememberUpdatedState(onScrubCancel)
    return pointerInput(enabled, insetPx) {
        if (!enabled) return@pointerInput
        awaitEachGesture {
            val down = awaitFirstDown(requireUnconsumed = false)
            val slop = viewConfiguration.touchSlop
            fun fractionAt(x: Float) = seekFraction(x, size.width.toFloat(), insetPx)
            scrub(fractionAt(down.position.x))
            var dragging = false
            var dx = 0f
            var dy = 0f
            while (true) {
                val event = awaitPointerEvent(PointerEventPass.Main)
                val change = event.changes.firstOrNull { it.id == down.id } ?: break
                if (change.changedToUpIgnoreConsumed()) {
                    change.consume()
                    scrubEnd(fractionAt(change.position.x))
                    return@awaitEachGesture
                }
                if (!dragging) {
                    dx += change.positionChange().x
                    dy += change.positionChange().y
                    if (abs(dy) > slop && abs(dy) > abs(dx)) {
                        scrubCancel()
                        return@awaitEachGesture
                    }
                    dragging = abs(dx) > slop
                }
                if (dragging) {
                    change.consume()
                    scrub(fractionAt(change.position.x))
                } else {
                    val settled = awaitPointerEvent(PointerEventPass.Final)
                    if (settled.changes.any { it.id == down.id && it.isConsumed }) {
                        scrubCancel()
                        return@awaitEachGesture
                    }
                }
            }
            scrubCancel()
        }
    }
}
