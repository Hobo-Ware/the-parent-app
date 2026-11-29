package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.LinkOff
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.BuildConfig
import app.theparentapp.kids.sync.AccessRequest
import app.theparentapp.kids.sync.SyncStatus
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Avatar
import app.theparentapp.kids.ui.CollapsingTopBar
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.StatusPill
import coil3.compose.AsyncImage

@Composable
fun YouScreen(vm: AppViewModel, onSearch: () -> Unit, onWatch: (String) -> Unit, onChannel: (String) -> Unit, onDownloads: () -> Unit) {
    val t = Kids.tokens
    val requests by vm.requests.collectAsState()
    val status by vm.status.collectAsState()
    val downloads by vm.downloads.collectAsState()
    var confirmUnpair by remember { mutableStateOf(false) }
    val listState = rememberLazyListState()

    CollapsingTopBar(listState = listState, header = { KidsTopBar(onSearch) }) { padding ->
        LazyColumn(Modifier.fillMaxSize().background(t.bg), state = listState, contentPadding = padding) {
            item { SectionHeading("Your requests") }
            if (requests.isEmpty()) {
                item {
                    Text(
                        "When you ask for a video or a channel, it shows up here so you can see what a parent said.",
                        color = t.inkSoft,
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                    )
                }
            }
            items(requests, key = { it.id }) { request ->
                RequestRow(request) {
                    when (request.target) {
                        "video" -> onWatch(request.refId)
                        "channel" -> onChannel(request.refId)
                    }
                }
            }
            item {
                Spacer(Modifier.height(16.dp))
                Box(Modifier.fillMaxWidth().height(1.dp).background(t.line))
                Spacer(Modifier.height(8.dp))
                SettingRow(
                    icon = { Icon(Icons.Outlined.Download, null, tint = t.ink) },
                    title = "Downloads",
                    subtitle = when (downloads.size) {
                        0 -> "No downloads yet"
                        1 -> "1 video"
                        else -> "${downloads.size} videos"
                    },
                    onClick = onDownloads,
                )
                SettingRow(
                    icon = { Icon(Icons.Outlined.Refresh, null, tint = t.ink) },
                    title = "Check for new videos",
                    subtitle = when (status) {
                        SyncStatus.Syncing -> "Checking..."
                        SyncStatus.Offline -> "Offline right now"
                        SyncStatus.Unpaired -> "This phone was removed by a parent"
                        SyncStatus.Idle -> "Up to date"
                    },
                    onClick = vm::refreshAll,
                )
                SettingRow(
                    icon = { Icon(Icons.Outlined.LinkOff, null, tint = t.ink) },
                    title = "Unpair this phone",
                    subtitle = "A parent can pair it again with a new code",
                    onClick = { confirmUnpair = true },
                )
                Text(
                    "Version ${BuildConfig.VERSION_NAME}",
                    color = t.inkSoft,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(start = 16.dp, top = 24.dp, bottom = 16.dp),
                )
            }
        }
    }

    if (confirmUnpair) {
        AlertDialog(
            onDismissRequest = { confirmUnpair = false },
            title = { Text("Unpair this phone?") },
            text = { Text("All videos and downloads disappear until a parent pairs it again.") },
            confirmButton = { TextButton(onClick = { confirmUnpair = false; vm.unpair() }) { Text("Unpair") } },
            dismissButton = { TextButton(onClick = { confirmUnpair = false }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun SectionHeading(text: String) {
    Text(text, color = Kids.tokens.ink, fontSize = 18.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 4.dp))
}

@Composable
private fun RequestRow(request: AccessRequest, onClick: () -> Unit) {
    val t = Kids.tokens
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.Top) {
        if (request.target == "channel") {
            Box(Modifier.width(120.dp).aspectRatio(16f / 9f), contentAlignment = Alignment.Center) {
                Avatar(request.thumbnailUrl, request.title, 56.dp)
            }
        } else {
            AsyncImage(
                model = request.thumbnailUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.width(120.dp).aspectRatio(16f / 9f).clip(RoundedCornerShape(8.dp)).background(t.surface2),
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(request.title, color = t.ink, fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(if (request.target == "channel") "Channel" else request.channelTitle.orEmpty(), color = t.inkSoft, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(4.dp))
            StatusPill(requestStatusText(request).orEmpty())
        }
    }
}

@Composable
private fun SettingRow(icon: @Composable () -> Unit, title: String, subtitle: String, onClick: () -> Unit) {
    val t = Kids.tokens
    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.size(24.dp)) { icon() }
        Spacer(Modifier.width(24.dp))
        Column {
            Text(title, color = t.ink, fontSize = 16.sp)
            Text(subtitle, color = t.inkSoft, fontSize = 12.sp)
        }
    }
}
