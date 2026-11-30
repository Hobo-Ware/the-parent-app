package app.theparentapp.kids.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.youtube.VideoSummary
import app.theparentapp.kids.R
import coil3.compose.AsyncImage

@Composable
fun KidsLogo(modifier: Modifier = Modifier) {
    val t = Kids.tokens
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.size(width = 30.dp, height = 21.dp).clip(RoundedCornerShape(6.dp)).background(t.accent),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Filled.PlayArrow, contentDescription = null, tint = t.onAccent, modifier = Modifier.size(17.dp))
        }
        Spacer(Modifier.width(4.dp))
        Text(stringResource(R.string.app_name), color = t.ink, fontSize = 20.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.8).sp)
    }
}

@Composable
fun Avatar(url: String?, name: String?, size: Dp, modifier: Modifier = Modifier) {
    val t = Kids.tokens
    Box(modifier.size(size).clip(CircleShape).background(t.surface2), contentAlignment = Alignment.Center) {
        Text(name?.firstOrNull()?.uppercase() ?: "", color = t.inkSoft, fontSize = (size.value * 0.42f).sp, fontWeight = FontWeight.Medium)
        if (url != null) {
            AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        }
    }
}

@Composable
fun Thumbnail(
    url: String,
    durationSec: Long,
    modifier: Modifier = Modifier,
    locked: Boolean = false,
    rounded: Dp = 0.dp,
    progress: Float? = null,
) {
    val t = Kids.tokens
    Box(modifier.aspectRatio(16f / 9f).clip(RoundedCornerShape(rounded)).background(t.surface2)) {
        AsyncImage(model = url, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
        val label = Format.duration(durationSec)
        if (label.isNotEmpty()) {
            Text(
                label,
                color = t.onMedia,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.align(Alignment.BottomEnd).padding(8.dp)
                    .clip(RoundedCornerShape(4.dp)).background(t.mediaOverlay).padding(horizontal = 4.dp, vertical = 1.dp),
            )
        }
        if (locked) {
            Row(
                Modifier.align(Alignment.TopStart).padding(8.dp).clip(RoundedCornerShape(4.dp))
                    .background(t.mediaOverlay).padding(horizontal = 6.dp, vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.Lock, contentDescription = null, tint = t.onMedia, modifier = Modifier.size(12.dp))
                Spacer(Modifier.width(3.dp))
                Text("Ask first", color = t.onMedia, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            }
        }
        if (progress != null) {
            Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(3.dp).background(t.mediaOverlay)) {
                Box(Modifier.fillMaxWidth(progress.coerceIn(0f, 1f)).height(3.dp).background(t.accent))
            }
        }
    }
}

data class CardAction(val label: String, val onClick: () -> Unit)

@Composable
fun VideoCard(
    video: VideoSummary,
    onClick: () -> Unit,
    onChannelClick: (() -> Unit)? = null,
    locked: Boolean = false,
    status: String? = null,
    actions: List<CardAction> = emptyList(),
    progress: Float? = null,
) {
    val t = Kids.tokens
    Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(bottom = 20.dp)) {
        Thumbnail(video.thumbnailUrl, video.durationSec, locked = locked, progress = progress)
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, top = 12.dp), verticalAlignment = Alignment.Top) {
            Avatar(
                video.channelAvatarUrl,
                video.channelName,
                36.dp,
                Modifier.then(if (onChannelClick != null) Modifier.clickable(onClick = onChannelClick) else Modifier),
            )
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    video.title,
                    color = t.ink,
                    fontSize = 16.sp,
                    lineHeight = 22.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(3.dp))
                MetaLine(video.channelName, Format.meta(Format.views(video.viewCount), video.uploadedText))
                if (status != null) {
                    Spacer(Modifier.height(6.dp))
                    StatusPill(status)
                }
            }
            if (actions.isNotEmpty()) OverflowMenu(actions) else Spacer(Modifier.width(12.dp))
        }
    }
}

@Composable
fun VideoRow(video: VideoSummary, onClick: () -> Unit, modifier: Modifier = Modifier, progress: Float? = null) {
    val t = Kids.tokens
    Row(modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.Top) {
        Thumbnail(video.thumbnailUrl, video.durationSec, modifier = Modifier.width(120.dp), rounded = 8.dp, progress = progress)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(video.title, color = t.ink, fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(4.dp))
            Text(
                Format.meta(video.channelName, Format.views(video.viewCount)),
                color = t.inkSoft,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun OverflowMenu(actions: List<CardAction>) {
    var open by remember { mutableStateOf(false) }
    Box {
        IconButton(onClick = { open = true }) {
            Icon(Icons.Filled.MoreVert, contentDescription = "More", tint = Kids.tokens.ink, modifier = Modifier.size(20.dp))
        }
        DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
            actions.forEach { action ->
                DropdownMenuItem(text = { Text(action.label) }, onClick = { open = false; action.onClick() })
            }
        }
    }
}

@Composable
fun StatusPill(text: String) {
    val t = Kids.tokens
    Text(
        text,
        color = t.ink,
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        modifier = Modifier.clip(RoundedCornerShape(50)).background(t.surface2).padding(horizontal = 10.dp, vertical = 4.dp),
    )
}

@Composable
fun Chip(label: String, selected: Boolean, onClick: () -> Unit) {
    val t = Kids.tokens
    Text(
        label,
        color = if (selected) t.bg else t.ink,
        fontSize = 14.sp,
        fontWeight = FontWeight.Medium,
        maxLines = 1,
        modifier = Modifier.clip(RoundedCornerShape(8.dp)).background(if (selected) t.ink else t.surface2)
            .clickable(onClick = onClick).padding(horizontal = 12.dp, vertical = 7.dp),
    )
}

@Composable
fun PillButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, primary: Boolean = false, enabled: Boolean = true, icon: (@Composable () -> Unit)? = null) {
    val t = Kids.tokens
    val bg = when {
        !enabled -> t.surface2
        primary -> t.ink
        else -> t.surface2
    }
    val fg = when {
        !enabled -> t.inkSoft
        primary -> t.bg
        else -> t.ink
    }
    Row(
        modifier.clip(RoundedCornerShape(50)).background(bg)
            .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 16.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (icon != null) {
            icon()
            Spacer(Modifier.width(6.dp))
        }
        Text(label, color = fg, fontSize = 14.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun EmptyState(title: String, body: String, modifier: Modifier = Modifier, action: (@Composable () -> Unit)? = null) {
    val t = Kids.tokens
    Column(
        modifier.fillMaxWidth().padding(PaddingValues(horizontal = 32.dp, vertical = 48.dp)),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(96.dp).clip(CircleShape).background(t.surface2), contentAlignment = Alignment.Center) {
            Icon(Icons.Filled.PlayArrow, contentDescription = null, tint = t.accent, modifier = Modifier.size(56.dp))
        }
        Spacer(Modifier.height(20.dp))
        Text(title, color = t.ink, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text(body, color = t.inkSoft, fontSize = 14.sp, lineHeight = 20.sp, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        if (action != null) {
            Spacer(Modifier.height(20.dp))
            action()
        }
    }
}

@Composable
private fun MetaLine(channel: String?, rest: String) {
    val t = Kids.tokens
    Row {
        if (!channel.isNullOrBlank()) {
            Text(channel, color = t.inkSoft, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
        }
        if (rest.isNotBlank()) {
            Text(if (channel.isNullOrBlank()) rest else " · $rest", color = t.inkSoft, fontSize = 12.sp, maxLines = 1, softWrap = false)
        }
    }
}
