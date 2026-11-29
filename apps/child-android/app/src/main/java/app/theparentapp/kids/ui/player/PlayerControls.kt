package app.theparentapp.kids.ui.player

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fullscreen
import androidx.compose.material.icons.filled.FullscreenExit
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids

@Composable
internal fun PlayerControls(
    fullscreen: Boolean,
    title: String,
    hasNext: Boolean,
    snapshot: PlayerSnapshot,
    progress: Float,
    scrubPositionMs: Long?,
    onInteract: () -> Unit,
    onMinimize: () -> Unit,
    onSettings: () -> Unit,
    onToggleFullscreen: () -> Unit,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onScrub: (Float) -> Unit,
    onScrubEnd: (Float) -> Unit,
    onScrubCancel: () -> Unit,
    modifier: Modifier,
) {
    val t = Kids.tokens
    val sideInsets = if (fullscreen) Modifier.windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal)) else Modifier
    val shownMs = scrubPositionMs ?: snapshot.positionMs
    val durationText = formatClock(snapshot.durationMs)

    Box(modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.4f))) {
        Row(
            Modifier.align(Alignment.TopCenter).fillMaxWidth().then(sideInsets).padding(horizontal = 4.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (fullscreen) {
                Text(
                    title,
                    color = t.onMedia,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(start = 12.dp, end = 8.dp),
                )
            } else {
                ChromeIconButton(Icons.Filled.KeyboardArrowDown, "Minimize player", onMinimize)
                Spacer(Modifier.weight(1f))
            }
            ChromeIconButton(Icons.Filled.Settings, "Settings") {
                onInteract()
                onSettings()
            }
        }

        Row(Modifier.align(Alignment.Center), verticalAlignment = Alignment.CenterVertically) {
            Spacer(Modifier.size(if (hasNext) 64.dp else 0.dp))
            Box(Modifier.size(72.dp), contentAlignment = Alignment.Center) {
                if (!snapshot.buffering) {
                    val (icon, description) = when {
                        snapshot.ended -> Icons.Filled.Replay to "Replay"
                        snapshot.playWhenReady -> Icons.Filled.Pause to "Pause"
                        else -> Icons.Filled.PlayArrow to "Play"
                    }
                    IconButton(onClick = { onInteract(); onPlayPause() }, modifier = Modifier.size(72.dp)) {
                        Icon(icon, contentDescription = description, tint = t.onMedia, modifier = Modifier.size(52.dp))
                    }
                }
            }
            if (hasNext) {
                IconButton(onClick = { onInteract(); onNext() }, modifier = Modifier.size(64.dp)) {
                    Icon(Icons.Filled.SkipNext, contentDescription = "Play next video", tint = t.onMedia, modifier = Modifier.size(40.dp))
                }
            }
        }

        Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().then(sideInsets)) {
            Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    buildAnnotatedString {
                        withStyle(SpanStyle(color = t.onMedia, fontWeight = FontWeight.Medium)) { append(formatClock(shownMs)) }
                        withStyle(SpanStyle(color = t.onMedia.copy(alpha = 0.7f))) { append(" / $durationText") }
                    },
                    fontSize = 12.sp,
                    modifier = Modifier.weight(1f),
                )
                ChromeIconButton(
                    if (fullscreen) Icons.Filled.FullscreenExit else Icons.Filled.Fullscreen,
                    if (fullscreen) "Exit fullscreen" else "Enter fullscreen",
                ) {
                    onInteract()
                    onToggleFullscreen()
                }
            }
            PlayerSeekBar(
                progress = progress,
                buffered = if (snapshot.durationMs > 0) snapshot.bufferedMs.toFloat() / snapshot.durationMs else 0f,
                scrubbing = scrubPositionMs != null,
                bubbleText = formatClock(shownMs),
                stateText = "${formatClock(shownMs)} of $durationText",
                enabled = snapshot.seekable && snapshot.durationMs > 0,
                onScrub = onScrub,
                onScrubEnd = onScrubEnd,
                onScrubCancel = onScrubCancel,
                modifier = Modifier.padding(horizontal = 4.dp),
            )
        }
    }
}

@Composable
private fun ChromeIconButton(icon: ImageVector, description: String, onClick: () -> Unit) {
    IconButton(onClick = onClick) {
        Icon(icon, contentDescription = description, tint = Kids.tokens.onMedia)
    }
}
