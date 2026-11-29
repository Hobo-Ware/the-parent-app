package app.theparentapp.kids.ui.player

import android.os.SystemClock
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.Player
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.delay

private const val PROGRESS_TICK_MS = 250L
private const val FADE_MS = 150
private const val TOAST_MS = 1000L

private data class ZoomToast(val text: String, val id: Int)

@Composable
fun PlayerChrome(
    player: Player,
    fullscreen: Boolean,
    title: String,
    upNext: VideoSummary?,
    qualities: List<Int>,
    quality: Int?,
    onQuality: (Int?) -> Unit,
    onMinimize: () -> Unit,
    onToggleFullscreen: () -> Unit,
    onPlayNext: () -> Unit,
    onZoomToFill: (Boolean) -> Unit,
    modifier: Modifier,
) {
    val t = Kids.tokens
    var snapshot by remember(player) { mutableStateOf(player.readSnapshot()) }
    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onEvents(player: Player, events: Player.Events) {
                snapshot = player.readSnapshot()
            }
        }
        player.addListener(listener)
        snapshot = player.readSnapshot()
        onDispose { player.removeListener(listener) }
    }

    var visible by remember { mutableStateOf(true) }
    var interactions by remember { mutableIntStateOf(0) }
    var scrubFraction by remember { mutableStateOf<Float?>(null) }
    var sheetOpen by remember { mutableStateOf(false) }
    var burst by remember { mutableStateOf<SeekBurst?>(null) }
    var rippleVisible by remember { mutableStateOf(false) }
    var toast by remember { mutableStateOf<ZoomToast?>(null) }
    var toastCount by remember { mutableIntStateOf(0) }
    val ended = snapshot.ended
    var upNextCancelled by remember(ended, upNext?.id) { mutableStateOf(false) }
    val endCardShown = ended && upNext != null && !upNextCancelled
    val controlsShown = !endCardShown && (visible || ended)
    val scrubbing = scrubFraction != null

    LaunchedEffect(player, controlsShown || snapshot.playing) {
        while (controlsShown || snapshot.playing) {
            snapshot = player.readSnapshot()
            delay(PROGRESS_TICK_MS)
        }
    }

    LaunchedEffect(visible, interactions, snapshot.playing, scrubbing, sheetOpen) {
        if (visible && shouldAutoHide(snapshot.playing, scrubbing, sheetOpen)) {
            delay(CONTROLS_HIDE_DELAY_MS)
            visible = false
        }
    }

    LaunchedEffect(burst) {
        if (burst != null) {
            delay(SEEK_BURST_WINDOW_MS)
            rippleVisible = false
        }
    }

    LaunchedEffect(toast) {
        if (toast != null) {
            delay(TOAST_MS)
            toast = null
        }
    }

    val duration = snapshot.durationMs
    val shownMs = scrubFraction?.let { (it * duration).toLong() } ?: snapshot.positionMs
    val progress = if (duration > 0) (shownMs.toFloat() / duration).coerceIn(0f, 1f) else 0f
    val qualityChoices = remember(qualities, snapshot.videoHeight) { qualityOptions(qualities, snapshot.videoHeight.takeIf { it > 0 }) }

    Box(
        modifier
            .playerTapGestures(
                burstActive = { rippleVisible && burst?.isActive(SystemClock.elapsedRealtime()) == true },
                onTap = {
                    if (!endCardShown) {
                        visible = !visible
                        interactions++
                    }
                },
                onSeekTap = { side ->
                    if (!endCardShown && snapshot.seekable) {
                        val now = SystemClock.elapsedRealtime()
                        burst = burst?.next(side, now) ?: SeekBurst.start(side, now)
                        player.seekTo(side.targetMs(player.currentPosition, snapshot.durationMs))
                        snapshot = player.readSnapshot()
                        visible = false
                        rippleVisible = true
                    }
                },
            )
            .playerPinchGestures(enabled = fullscreen) { zoomToFill ->
                onZoomToFill(zoomToFill)
                toastCount++
                toast = ZoomToast(if (zoomToFill) "Zoomed to fill" else "Original", toastCount)
            },
    ) {
        SeekRipple(SeekSide.Back, burst?.seconds ?: 0, rippleVisible && burst?.side == SeekSide.Back, Modifier.align(Alignment.CenterStart).fillMaxHeight().fillMaxWidth(0.4f))
        SeekRipple(SeekSide.Forward, burst?.seconds ?: 0, rippleVisible && burst?.side == SeekSide.Forward, Modifier.align(Alignment.CenterEnd).fillMaxHeight().fillMaxWidth(0.4f))

        if (!controlsShown && !fullscreen && !endCardShown && duration > 0) {
            InlineProgressLine(progress, Modifier.align(Alignment.BottomCenter))
        }

        AnimatedVisibility(controlsShown, enter = fadeIn(tween(FADE_MS)), exit = fadeOut(tween(FADE_MS))) {
            PlayerControls(
                fullscreen = fullscreen,
                title = title,
                hasNext = upNext != null,
                snapshot = snapshot,
                progress = progress,
                scrubPositionMs = scrubFraction?.let { (it * duration).toLong() },
                onInteract = { interactions++ },
                onMinimize = onMinimize,
                onSettings = { sheetOpen = true },
                onToggleFullscreen = onToggleFullscreen,
                onPlayPause = {
                    when {
                        ended -> {
                            player.seekTo(0)
                            player.play()
                        }
                        player.playWhenReady -> player.pause()
                        else -> player.play()
                    }
                },
                onNext = onPlayNext,
                onScrub = { scrubFraction = it },
                onScrubEnd = {
                    scrubFraction = null
                    if (duration > 0) {
                        player.seekTo((it * duration).toLong())
                        snapshot = player.readSnapshot()
                    }
                    interactions++
                },
                onScrubCancel = { scrubFraction = null },
                modifier = Modifier.fillMaxSize(),
            )
        }

        if (snapshot.buffering && !endCardShown) {
            CircularProgressIndicator(color = t.onMedia, strokeWidth = 3.dp, modifier = Modifier.align(Alignment.Center).size(48.dp))
        }

        if (endCardShown && upNext != null) {
            PlayerEndCard(upNext, onCancel = { upNextCancelled = true }, onPlayNext = onPlayNext, modifier = Modifier.fillMaxSize())
        }

        AnimatedVisibility(
            toast != null,
            Modifier.align(Alignment.TopCenter).padding(top = 56.dp),
            enter = fadeIn(tween(120)),
            exit = fadeOut(tween(200)),
        ) {
            Text(
                toast?.text.orEmpty(),
                color = t.onMedia,
                fontSize = 13.sp,
                modifier = Modifier.background(Color.Black.copy(alpha = 0.7f), RoundedCornerShape(16.dp)).padding(horizontal = 12.dp, vertical = 6.dp),
            )
        }
    }

    if (sheetOpen) {
        PlayerSettingsSheet(
            qualityOptions = qualityChoices,
            quality = quality,
            speed = snapshot.speed,
            onQuality = onQuality,
            onSpeed = { player.setPlaybackSpeed(it) },
            onDismiss = {
                sheetOpen = false
                interactions++
            },
        )
    }
}

@Composable
private fun InlineProgressLine(progress: Float, modifier: Modifier) {
    val t = Kids.tokens
    Box(modifier.fillMaxWidth().height(2.dp).background(t.onMedia.copy(alpha = 0.2f))) {
        Box(Modifier.fillMaxWidth(progress).fillMaxHeight().background(t.accent))
    }
}
