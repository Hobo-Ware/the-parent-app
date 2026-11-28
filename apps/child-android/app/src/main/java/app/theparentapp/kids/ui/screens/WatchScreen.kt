package app.theparentapp.kids.ui.screens

import android.app.Activity
import android.content.pm.ActivityInfo
import androidx.activity.compose.BackHandler
import androidx.annotation.OptIn
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Block
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.outlined.DownloadDone
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.PlayerView
import app.theparentapp.kids.downloads.DownloadState
import app.theparentapp.kids.sync.NewAccessRequest
import app.theparentapp.kids.sync.SyncStatus
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Avatar
import app.theparentapp.kids.ui.Format
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.VideoCard
import app.theparentapp.kids.youtube.VideoSummary
import coil3.compose.AsyncImage

@Composable
fun WatchScreen(vm: AppViewModel, videoId: String, onBack: () -> Unit, onWatch: (String) -> Unit, onChannel: (String) -> Unit) {
    val context = LocalContext.current
    val watchVm: WatchViewModel = viewModel(key = "watch-$videoId") { WatchViewModel(context, vm.graph, videoId) }
    val ui by watchVm.ui.collectAsState()
    val whitelist by vm.whitelist.collectAsState()
    val status by vm.status.collectAsState()
    var fullscreen by rememberSaveable { mutableStateOf(false) }
    val t = Kids.tokens

    LockFullscreen(fullscreen)
    BackHandler(enabled = fullscreen) { fullscreen = false }

    val current = ui
    if (current is WatchUi.Playing && fullscreen) {
        Box(Modifier.fillMaxSize().background(t.mediaBg)) {
            VideoPlayer(watchVm, fullscreen = true, onFullscreen = { fullscreen = it }, modifier = Modifier.fillMaxSize())
        }
        return
    }

    Column(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
        when (current) {
            WatchUi.Loading -> {
                Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f).background(t.mediaBg), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = t.accent)
                }
            }
            is WatchUi.Playing -> {
                VideoPlayer(watchVm, fullscreen = false, onFullscreen = { fullscreen = it }, modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f))
                LazyColumn(Modifier.fillMaxSize()) {
                    item { PlayingDetails(vm, current, onChannel) }
                    val more = if (current.offline || status == SyncStatus.Offline) downloadedUpNext(vm, current.video) else upNext(vm, current.video)
                    if (more.isNotEmpty()) {
                        items(more, key = { it.id }) { video ->
                            VideoCard(video = video, onClick = { onWatch(video.id) }, onChannelClick = video.channelId?.let { id -> { onChannel(id) } })
                        }
                    }
                }
            }
            is WatchUi.Locked -> LockedVideo(vm, current.video, whitelist.isChannelApproved(current.video.channelId), onChannel)
            is WatchUi.Blocked -> CenterMessage(
                icon = { Icon(Icons.Filled.Block, null, tint = t.inkSoft, modifier = Modifier.size(48.dp)) },
                title = "This video can't play here",
                body = "Shorts and live videos are not part of this app.",
                action = { PillButton("Go back", onBack) },
            )
            WatchUi.Failed -> CenterMessage(
                icon = null,
                title = "Couldn't load this video",
                body = "Check the internet connection and try again.",
                action = { PillButton("Try again", watchVm::load, primary = true) },
            )
        }
    }
}

private fun downloadedUpNext(vm: AppViewModel, current: VideoSummary): List<VideoSummary> =
    vm.downloads.value.filter { it.state == DownloadState.Done && it.video.id != current.id }.map { it.video }

private fun upNext(vm: AppViewModel, current: VideoSummary): List<VideoSummary> {
    val feed = vm.feed.value.videos.filter { it.id != current.id }
    val sameChannel = feed.filter { it.channelId != null && it.channelId == current.channelId }
    return (sameChannel + feed).distinctBy { it.id }.take(20)
}

@OptIn(UnstableApi::class)
@Composable
private fun VideoPlayer(watchVm: WatchViewModel, fullscreen: Boolean, onFullscreen: (Boolean) -> Unit, modifier: Modifier) {
    val t = Kids.tokens
    AndroidView(
        modifier = modifier.background(t.mediaBg),
        factory = { ctx ->
            PlayerView(ctx).apply {
                player = watchVm.player
                setShowNextButton(false)
                setShowPreviousButton(false)
                setShowSubtitleButton(false)
                setShowShuffleButton(false)
                controllerShowTimeoutMs = 2500
                setFullscreenButtonClickListener { onFullscreen(it) }
            }
        },
        update = { view ->
            view.setFullscreenButtonState(fullscreen)
            view.setFullscreenButtonClickListener { onFullscreen(it) }
        },
    )
}

@Composable
private fun LockFullscreen(fullscreen: Boolean) {
    val activity = LocalContext.current as? Activity ?: return
    DisposableEffect(fullscreen) {
        val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
        if (fullscreen) {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
        onDispose {
            if (fullscreen) {
                activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                controller.show(WindowInsetsCompat.Type.systemBars())
            }
        }
    }
}

@Composable
private fun PlayingDetails(vm: AppViewModel, state: WatchUi.Playing, onChannel: (String) -> Unit) {
    val t = Kids.tokens
    val video = state.video
    var expanded by rememberSaveable { mutableStateOf(false) }
    val downloads by vm.downloads.collectAsState()
    val download = downloads.firstOrNull { it.video.id == video.id }

    Column(Modifier.fillMaxWidth().padding(top = 12.dp)) {
        Column(Modifier.fillMaxWidth().clickable { expanded = !expanded }.padding(horizontal = 12.dp).animateContentSize()) {
            Text(video.title, color = t.ink, fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.Bold, maxLines = if (expanded) 6 else 2, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(6.dp))
            Row {
                Text(Format.meta(Format.views(video.viewCount), video.uploadedText), color = t.inkSoft, fontSize = 12.sp)
                if (state.description.isNotEmpty()) {
                    Text(if (expanded) "  less" else "  ...more", color = t.ink, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                }
            }
            if (expanded && state.description.isNotEmpty()) {
                Spacer(Modifier.height(10.dp))
                Text(
                    state.description,
                    color = t.ink,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(t.surface2).padding(12.dp),
                )
            }
        }
        Spacer(Modifier.height(14.dp))
        Row(
            Modifier.fillMaxWidth().then(if (video.channelId != null) Modifier.clickable { onChannel(video.channelId) } else Modifier)
                .padding(horizontal = 12.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Avatar(video.channelAvatarUrl, video.channelName, 36.dp)
            Spacer(Modifier.width(10.dp))
            Text(video.channelName.orEmpty(), color = t.ink, fontSize = 15.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
            Format.subscribers(state.subscribers)?.let {
                Spacer(Modifier.width(8.dp))
                Text(Format.compact(state.subscribers), color = t.inkSoft, fontSize = 12.sp)
            }
            Spacer(Modifier.weight(1f))
            if (vm.whitelist.collectAsState().value.isChannelApproved(video.channelId)) {
                PillButton("Subscribed", onClick = { video.channelId?.let(onChannel) }, icon = { Icon(Icons.Filled.Check, null, tint = t.ink, modifier = Modifier.size(16.dp)) })
            }
        }
        Spacer(Modifier.height(12.dp))
        LazyRow(contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                when {
                    state.offline || download?.state == DownloadState.Done -> PillButton(
                        "Downloaded",
                        onClick = {},
                        icon = { Icon(Icons.Outlined.DownloadDone, null, tint = t.ink, modifier = Modifier.size(18.dp)) },
                    )
                    download != null && download.state != DownloadState.Failed -> PillButton(
                        "Downloading ${(download.progress * 100).toInt()}%",
                        onClick = {},
                        icon = { CircularProgressIndicator(progress = { download.progress }, color = t.accent, strokeWidth = 2.dp, modifier = Modifier.size(16.dp)) },
                    )
                    else -> PillButton(
                        if (download?.state == DownloadState.Failed) "Retry download" else "Download",
                        onClick = { vm.download(video) },
                        icon = { Icon(Icons.Outlined.Download, null, tint = t.ink, modifier = Modifier.size(18.dp)) },
                    )
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun LockedVideo(vm: AppViewModel, video: VideoSummary, channelApproved: Boolean, onChannel: (String) -> Unit) {
    val t = Kids.tokens
    val requests by vm.requests.collectAsState()
    val request = requests.firstOrNull { it.target == "video" && it.refId == video.id }
    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Box(Modifier.fillMaxWidth().aspectRatio(16f / 9f).background(t.mediaBg), contentAlignment = Alignment.Center) {
                AsyncImage(model = video.thumbnailUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize(), alpha = 0.35f)
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(Modifier.size(64.dp).clip(RoundedCornerShape(50)).background(t.mediaOverlay), contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.Lock, null, tint = t.onMedia, modifier = Modifier.size(32.dp))
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(requestStatusText(request) ?: "Ask a parent first", color = t.onMedia, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                }
            }
        }
        item {
            Column(Modifier.fillMaxWidth().padding(16.dp)) {
                Text(video.title, color = t.ink, fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.Bold, maxLines = 3, overflow = TextOverflow.Ellipsis)
                Spacer(Modifier.height(14.dp))
                Row(
                    Modifier.fillMaxWidth().then(if (video.channelId != null) Modifier.clickable { onChannel(video.channelId) } else Modifier),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Avatar(video.channelAvatarUrl, video.channelName, 36.dp)
                    Spacer(Modifier.width(10.dp))
                    Text(video.channelName.orEmpty(), color = t.ink, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                }
                Spacer(Modifier.height(24.dp))
                Text(
                    when (request?.status) {
                        "pending" -> "We told your parent. This video will play as soon as they say yes."
                        "denied" -> "A parent said not this time. Try asking for something else."
                        else -> "This video needs a yes from a parent before you can watch it."
                    },
                    color = t.inkSoft,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                )
                Spacer(Modifier.height(16.dp))
                AskButton(vm, NewAccessRequest("video", video.id, video.title, video.channelName, video.thumbnailUrl), "Ask to watch", Modifier.fillMaxWidth())
                if (!channelApproved && video.channelId != null) {
                    Spacer(Modifier.height(10.dp))
                    AskButton(
                        vm,
                        NewAccessRequest("channel", video.channelId, video.channelName ?: video.title, video.channelName, video.channelAvatarUrl),
                        "Ask to subscribe to ${video.channelName ?: "this channel"}",
                        Modifier.fillMaxWidth(),
                    )
                }
            }
        }
    }
}

@Composable
fun CenterMessage(icon: (@Composable () -> Unit)?, title: String, body: String, action: (@Composable () -> Unit)?) {
    val t = Kids.tokens
    Column(Modifier.fillMaxSize().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        icon?.invoke()
        Spacer(Modifier.height(16.dp))
        Text(title, color = t.ink, fontSize = 18.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        Text(body, color = t.inkSoft, fontSize = 14.sp, textAlign = TextAlign.Center)
        if (action != null) {
            Spacer(Modifier.height(20.dp))
            action()
        }
    }
}
