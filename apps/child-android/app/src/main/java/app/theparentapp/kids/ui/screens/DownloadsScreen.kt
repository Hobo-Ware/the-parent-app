package app.theparentapp.kids.ui.screens

import android.text.format.Formatter
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.downloads.DownloadRecord
import app.theparentapp.kids.downloads.DownloadState
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.CardAction
import app.theparentapp.kids.ui.CollapsingTopBar
import app.theparentapp.kids.ui.EmptyState
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.OverflowMenu
import app.theparentapp.kids.ui.Thumbnail

@Composable
fun DownloadsScreen(vm: AppViewModel, onSearch: () -> Unit, onWatch: (String) -> Unit) {
    val t = Kids.tokens
    val downloads by vm.downloads.collectAsState()
    val listState = rememberLazyListState()
    CollapsingTopBar(listState = listState, header = { KidsTopBar(onSearch) }) { padding ->
        LazyColumn(Modifier.fillMaxSize().background(t.bg), state = listState, contentPadding = padding) {
            item {
                Text("Downloads", color = t.ink, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
            }
            if (downloads.isEmpty()) {
                item {
                    EmptyState(
                        title = "No downloads yet",
                        body = "Tap Download under a video to watch it later without internet.",
                    )
                }
            }
            items(downloads, key = { it.video.id }) { record -> DownloadRow(record, onWatch, onDelete = { vm.deleteDownload(record.video.id) }) }
        }
    }
}

@Composable
fun DownloadRow(record: DownloadRecord, onWatch: (String) -> Unit, onDelete: () -> Unit) {
    val t = Kids.tokens
    val video = record.video
    Row(
        Modifier.fillMaxWidth().clickable(enabled = record.state == DownloadState.Done) { onWatch(video.id) }.padding(start = 16.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Thumbnail(
            video.thumbnailUrl,
            video.durationSec,
            modifier = Modifier.width(160.dp),
            rounded = 8.dp,
            progress = if (record.state == DownloadState.Done) null else record.progress,
        )
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(video.title, color = t.ink, fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(4.dp))
            Text(video.channelName.orEmpty(), color = t.inkSoft, fontSize = 12.sp, maxLines = 1)
            Text(
                when (record.state) {
                    DownloadState.Queued -> "Waiting to download"
                    DownloadState.Downloading -> "Downloading ${(record.progress * 100).toInt()}%"
                    DownloadState.Done -> Formatter.formatShortFileSize(LocalContext.current, record.bytes)
                    DownloadState.Failed -> "Download failed"
                },
                color = if (record.state == DownloadState.Failed) t.accent else t.inkSoft,
                fontSize = 12.sp,
            )
        }
        OverflowMenu(listOf(CardAction("Delete download", onDelete)))
    }
}
