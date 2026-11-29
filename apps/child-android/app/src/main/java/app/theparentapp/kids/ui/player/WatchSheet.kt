package app.theparentapp.kids.ui.player

import androidx.core.view.WindowCompat
import androidx.compose.runtime.DisposableEffect
import androidx.compose.foundation.isSystemInDarkTheme
import android.app.Activity
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp as lerpColor
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.util.lerp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.media3.common.Player
import app.theparentapp.kids.player.WatchUi
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.screens.BlockedVideo
import app.theparentapp.kids.ui.screens.FailedVideo
import app.theparentapp.kids.ui.screens.LockFullscreen
import app.theparentapp.kids.ui.screens.LockedVideo
import app.theparentapp.kids.ui.screens.WatchDetailsList
import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

private const val VIDEO_ASPECT = 16f / 9f
private const val MINI_HEIGHT_DP = 64f

@Composable
fun WatchSheet(
    vm: AppViewModel,
    sheet: WatchSheetState,
    dockBottomPx: Int,
    onWatch: (String) -> Unit,
    onChannel: (String) -> Unit,
) {
    val playback = vm.playback
    val ui by playback.ui.collectAsState()
    val qualities by playback.qualities.collectAsState()
    val quality by playback.quality.collectAsState()
    val current = ui

    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { playback.pause() }
    LaunchedEffect(current != null) { if (current != null) sheet.enter() else sheet.reset() }
    if (current == null) return

    val t = Kids.tokens
    val density = LocalDensity.current
    val videoMode = current is WatchUi.Loading || current is WatchUi.Playing
    val landscape = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE
    val statusTop = WindowInsets.statusBars.getTop(density).toFloat()
    val flingPx = with(density) { SheetGestures.FLING_DP_PER_SECOND.dp.toPx() }
    val fullscreenSwipePx = with(density) { SheetGestures.FULLSCREEN_SWIPE_DP.dp.toPx() }
    val miniHeight = with(density) { MINI_HEIGHT_DP.dp.toPx() }
    val miniWidth = miniHeight * VIDEO_ASPECT

    val activity = LocalContext.current as? Activity
    LockFullscreen(sheet.fullscreen, lockLandscape = !sheet.sensorDriven || !sheet.fullscreen)
    val darkStatus = videoMode && sheet.appear > 0.5f && sheet.progress < 0.3f
    val systemDark = isSystemInDarkTheme()
    DisposableEffect(darkStatus, activity) {
        val window = activity?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, it.decorView) }
        controller?.isAppearanceLightStatusBars = !darkStatus && !systemDark
        onDispose { controller?.isAppearanceLightStatusBars = !systemDark }
    }
    LaunchedEffect(landscape) {
        val next = SheetGestures.fullscreenForOrientation(landscape, videoMode && sheet.progress < 0.5f, sheet.fullscreen)
        if (next && !sheet.fullscreen) sheet.sensorDriven = true
        sheet.fullscreen = next
        if (!landscape && !next) activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
    LaunchedEffect(sheet.fullscreen) {
        if (sheet.fullscreen) return@LaunchedEffect
        if (sheet.sensorDriven && landscape) activity?.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        sheet.sensorDriven = false
    }
    val backEnabled by remember { derivedStateOf { sheet.fullscreen || sheet.progress < 0.5f } }
    BackHandler(enabled = backEnabled) {
        when {
            sheet.fullscreen -> sheet.fullscreen = false
            videoMode -> sheet.minimize()
            else -> playback.close()
        }
    }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val width = constraints.maxWidth.toFloat()
        val height = constraints.maxHeight.toFloat()
        val miniTop = height - dockBottomPx - miniHeight
        val maxProgress = height / miniTop
        val inlineVideoHeight = width / VIDEO_ASPECT
        val pageHeight = (height - statusTop - inlineVideoHeight).coerceAtLeast(0f)
        val widthDp = with(density) { width.toDp() }
        val isMini by remember(videoMode) { derivedStateOf { videoMode && sheet.progress >= 0.999f && !sheet.fullscreen } }
        val miniVisible by remember { derivedStateOf { sheet.progress > 0.6f && !sheet.fullscreen } }
        val showChrome by remember { derivedStateOf { sheet.progress < 0.5f } }

        var startedMinimized by remember { mutableStateOf(false) }
        var overUp by remember { mutableFloatStateOf(0f) }
        var fullscreenDown by remember { mutableFloatStateOf(0f) }

        val verticalDrag = rememberDraggableState { delta ->
            if (sheet.fullscreen) {
                fullscreenDown += delta
            } else {
                if (sheet.progress == 0f && delta < 0f) overUp += -delta
                sheet.dragBy(delta, miniTop, maxProgress)
            }
        }
        val horizontalDrag = rememberDraggableState { delta -> sheet.dragXBy(delta) }

        val connection = remember(miniTop, maxProgress, flingPx) {
            object : NestedScrollConnection {
                private var dragging = false

                override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                    if (source != NestedScrollSource.UserInput || available.y >= 0f || sheet.progress <= 0f) return Offset.Zero
                    return moveSheet(available.y)
                }

                override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                    if (source != NestedScrollSource.UserInput || available.y <= 0f) return Offset.Zero
                    return moveSheet(available.y)
                }

                override suspend fun onPreFling(available: Velocity): Velocity {
                    if (!dragging) return Velocity.Zero
                    dragging = false
                    settleSheet(sheet, playback::close, available.y, false, flingPx, miniTop, maxProgress)
                    return available
                }

                override suspend fun onPostFling(consumed: Velocity, available: Velocity): Velocity {
                    if (available.y < flingPx || sheet.progress > 0f) return Velocity.Zero
                    settleSheet(sheet, playback::close, available.y, false, flingPx, miniTop, maxProgress)
                    return available
                }

                private fun moveSheet(delta: Float): Offset {
                    val before = sheet.progress
                    sheet.dragBy(delta, miniTop, 1f)
                    dragging = true
                    return Offset(0f, (sheet.progress - before) * miniTop)
                }
            }
        }

        Box(
            Modifier
                .layout { measurable, _ ->
                    val fullscreen = sheet.fullscreen
                    val p = if (videoMode) sheet.progress.coerceIn(0f, 1f) else 0f
                    val h = if (fullscreen) height else lerp(height, miniHeight, p)
                    val top = if (fullscreen) 0f else (if (videoMode) sheet.progress * miniTop else 0f) + (1f - sheet.appear) * height
                    val x = if (fullscreen) 0f else sheet.offsetX
                    val placeable = measurable.measure(Constraints.fixed(width.roundToInt(), h.roundToInt()))
                    layout(placeable.width, placeable.height) { placeable.place(IntOffset(x.roundToInt(), top.roundToInt())) }
                }
                .drawBehind {
                    drawRect(if (sheet.fullscreen) Color.Black else lerpColor(t.bg, t.surface2, sheet.progress.coerceIn(0f, 1f)))
                    if (videoMode && !sheet.fullscreen) {
                        drawRect(Color.Black, size = Size(size.width, statusTop), alpha = (1f - sheet.progress * 3f).coerceIn(0f, 1f))
                    }
                }
                .clipToBounds()
                .draggable(
                    verticalDrag,
                    Orientation.Vertical,
                    enabled = videoMode,
                    onDragStarted = {
                        startedMinimized = sheet.progress >= 0.99f
                        overUp = 0f
                        fullscreenDown = 0f
                    },
                    onDragStopped = { velocity ->
                        if (sheet.fullscreen) {
                            if (SheetGestures.swipeCommits(fullscreenDown, velocity, fullscreenSwipePx, flingPx)) sheet.fullscreen = false
                        } else if (!startedMinimized && SheetGestures.swipeCommits(overUp, -velocity, fullscreenSwipePx, flingPx)) {
                            sheet.enterFullscreen()
                        } else {
                            settleSheet(sheet, playback::close, velocity, startedMinimized, flingPx, miniTop, maxProgress)
                        }
                    },
                )
                .draggable(
                    horizontalDrag,
                    Orientation.Horizontal,
                    enabled = isMini,
                    onDragStopped = { velocity ->
                        if (SheetGestures.dismissesHorizontally(sheet.offsetX, velocity, width, flingPx)) {
                            val direction = if (sheet.offsetX != 0f) sheet.offsetX else velocity
                            sheet.animateOffsetX(if (direction > 0f) width else -width, playback::close)
                        } else {
                            sheet.animateOffsetX(0f)
                        }
                    },
                )
                .pointerInput(isMini) {
                    if (isMini) detectTapGestures { sheet.expand() }
                },
        ) {
            if (videoMode) {
                if (current is WatchUi.Playing) {
                    Box(
                        Modifier
                            .offset { IntOffset(0, lerp(statusTop + inlineVideoHeight, miniHeight, sheet.progress.coerceIn(0f, 1f)).roundToInt()) }
                            .layout { measurable, constraints ->
                                val placeable = measurable.measure(Constraints.fixed(width.roundToInt(), pageHeight.roundToInt()))
                                layout(placeable.width, minOf(placeable.height, constraints.maxHeight)) { placeable.place(0, 0) }
                            }
                            .graphicsLayer { alpha = (1f - sheet.progress * 3f).coerceIn(0f, 1f) }
                            .nestedScroll(connection),
                    ) {
                        WatchDetailsList(vm, current, onWatch, onChannel)
                    }
                }
                val upNext = if (current is WatchUi.Playing) vm.upNext(current).firstOrNull() else null
                VideoFrame(
                    sheet = sheet,
                    player = playback.player,
                    loading = current is WatchUi.Loading,
                    showChrome = showChrome && current is WatchUi.Playing,
                    width = width,
                    inlineHeight = inlineVideoHeight,
                    miniWidth = miniWidth,
                    miniHeight = miniHeight,
                    statusTop = statusTop,
                    title = (current as? WatchUi.Playing)?.video?.title.orEmpty(),
                    upNext = upNext,
                    qualities = qualities,
                    quality = quality,
                    onQuality = playback::setQuality,
                    onPlayNext = playback::playNext,
                )
                if (miniVisible) {
                    MiniControls(
                        sheet = sheet,
                        player = playback.player,
                        video = (current as? WatchUi.Playing)?.video,
                        left = miniWidth,
                        width = width,
                        onClose = playback::close,
                    )
                }
            } else {
                Box(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
                    when (current) {
                        is WatchUi.Locked -> LockedVideo(vm, current.video, vm.whitelist.collectAsState().value.isChannelApproved(current.video.channelId), onChannel)
                        is WatchUi.Blocked -> BlockedVideo(onBack = playback::close)
                        else -> FailedVideo(onRetry = playback::reload)
                    }
                }
            }
        }
    }
}

private fun settleSheet(
    sheet: WatchSheetState,
    close: () -> Unit,
    velocity: Float,
    startedMinimized: Boolean,
    flingPx: Float,
    miniTop: Float,
    maxProgress: Float,
) {
    val progressVelocity = velocity / miniTop
    when (SheetGestures.settle(sheet.progress, velocity, startedMinimized, flingPx, maxProgress - 1f)) {
        SheetTarget.Expanded -> sheet.animateProgress(0f, progressVelocity)
        SheetTarget.Minimized -> sheet.animateProgress(1f, progressVelocity)
        SheetTarget.Dismissed -> sheet.animateProgress(maxProgress, progressVelocity, close)
    }
}

@Composable
private fun VideoFrame(
    sheet: WatchSheetState,
    player: Player,
    loading: Boolean,
    showChrome: Boolean,
    width: Float,
    inlineHeight: Float,
    miniWidth: Float,
    miniHeight: Float,
    statusTop: Float,
    title: String,
    upNext: VideoSummary?,
    qualities: List<Int>,
    quality: Int?,
    onQuality: (Int?) -> Unit,
    onPlayNext: () -> Unit,
) {
    val t = Kids.tokens
    val flags = rememberPlayerFlags(player)
    Box(
        Modifier
            .offset {
                if (sheet.fullscreen) IntOffset.Zero else IntOffset(0, lerp(statusTop, 0f, sheet.progress.coerceIn(0f, 1f)).roundToInt())
            }
            .layout { measurable, constraints ->
                val p = sheet.progress.coerceIn(0f, 1f)
                val w = if (sheet.fullscreen) constraints.maxWidth.toFloat() else lerp(width, miniWidth, p)
                val h = if (sheet.fullscreen) constraints.maxHeight.toFloat() else lerp(inlineHeight, miniHeight, p)
                val placeable = measurable.measure(Constraints.fixed(w.roundToInt(), h.roundToInt()))
                layout(placeable.width, placeable.height) { placeable.place(0, 0) }
            }
            .background(t.mediaBg),
        contentAlignment = Alignment.Center,
    ) {
        VideoSurface(player, Modifier.fillMaxSize(), zoomToFill = sheet.zoomToFill && sheet.fullscreen)
        if (loading || flags.isBuffering) CircularProgressIndicator(color = t.onMedia, modifier = Modifier.size(32.dp))
        if (showChrome) {
            PlayerChromeSlot(
                player = player,
                fullscreen = sheet.fullscreen,
                title = title,
                upNext = upNext,
                qualities = qualities,
                quality = quality,
                onQuality = onQuality,
                onMinimize = sheet::minimize,
                onToggleFullscreen = { if (sheet.fullscreen) sheet.fullscreen = false else sheet.enterFullscreen() },
                onPlayNext = onPlayNext,
                onZoomToFill = { sheet.zoomToFill = it },
                modifier = Modifier.fillMaxSize(),
            )
        }
    }
}

@Composable
private fun PlayerChromeSlot(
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
    val flags = rememberPlayerFlags(player)
    Box(
        modifier.clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {
            if (player.isPlaying) player.pause() else player.play()
        },
        contentAlignment = Alignment.Center,
    ) {
        if (!flags.isPlaying && !flags.isBuffering) {
            Icon(Icons.Filled.PlayArrow, "Play", tint = t.onMedia, modifier = Modifier.size(56.dp))
        }
    }
}

@Composable
private fun MiniControls(
    sheet: WatchSheetState,
    player: Player,
    video: VideoSummary?,
    left: Float,
    width: Float,
    onClose: () -> Unit,
) {
    val t = Kids.tokens
    val density = LocalDensity.current
    val flags = rememberPlayerFlags(player)
    val fraction by produceState(0f, player) {
        while (true) {
            val duration = player.duration
            value = if (duration > 0) (player.currentPosition.toFloat() / duration).coerceIn(0f, 1f) else 0f
            delay(250)
        }
    }
    val alpha = { ((sheet.progress - 0.6f) / 0.4f).coerceIn(0f, 1f) }
    Box(
        Modifier
            .size(with(density) { width.toDp() }, MINI_HEIGHT_DP.dp)
            .graphicsLayer { this.alpha = alpha() },
    ) {
        Box(Modifier.fillMaxWidth().height(2.dp).background(t.line))
        Box(Modifier.fillMaxWidth(fraction).height(2.dp).background(t.accent))
        Row(
            Modifier.offset { IntOffset(left.roundToInt(), 0) }.size(with(density) { (width - left).toDp() }, MINI_HEIGHT_DP.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f).padding(start = 12.dp)) {
                Text(video?.title.orEmpty(), color = t.ink, fontSize = 14.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(video?.channelName.orEmpty(), color = t.inkSoft, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            IconButton(onClick = { if (player.isPlaying) player.pause() else player.play() }, modifier = Modifier.size(48.dp)) {
                Icon(if (flags.isPlaying) Icons.Filled.Pause else Icons.Filled.PlayArrow, if (flags.isPlaying) "Pause" else "Play", tint = t.ink)
            }
            IconButton(onClick = onClose, modifier = Modifier.size(48.dp)) {
                Icon(Icons.Filled.Close, "Close", tint = t.ink)
            }
        }
    }
}
