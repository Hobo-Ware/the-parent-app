package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import app.theparentapp.kids.sync.NewAccessRequest
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Avatar
import app.theparentapp.kids.ui.Format
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.SkeletonBlock
import app.theparentapp.kids.ui.VideoCard
import app.theparentapp.kids.ui.videoCardSkeletons
import app.theparentapp.kids.youtube.ChannelPage
import app.theparentapp.kids.youtube.VideoSummary
import app.theparentapp.kids.youtube.YouTubeRepository
import coil3.compose.AsyncImage
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class ListUi<T>(val data: T? = null, val loading: Boolean = true, val failed: Boolean = false)

class ChannelViewModel(private val youtube: YouTubeRepository, private val channelId: String) : ViewModel() {
    private val _ui = MutableStateFlow(ListUi<ChannelPage>())
    val ui = _ui.asStateFlow()

    init {
        load()
    }

    fun load() {
        _ui.value = ListUi()
        viewModelScope.launch {
            _ui.value = runCatching { youtube.channel(channelId) }.fold(
                onSuccess = { ListUi(it, loading = false) },
                onFailure = { ListUi(loading = false, failed = true) },
            )
        }
    }

    fun loadMore() {
        val page = _ui.value.data ?: return
        if (page.nextPage == null || _ui.value.loading) return
        _ui.value = _ui.value.copy(loading = true)
        viewModelScope.launch {
            val more = runCatching { youtube.moreChannelVideos(page) }.getOrDefault(page.copy(nextPage = null))
            _ui.value = ListUi(more, loading = false)
        }
    }
}

@Composable
fun ChannelScreen(vm: AppViewModel, channelId: String, onBack: () -> Unit, onSearch: () -> Unit, onWatch: (String) -> Unit) {
    val channelVm: ChannelViewModel = viewModel(key = "channel-$channelId") { ChannelViewModel(vm.graph.youtube, channelId) }
    val ui by channelVm.ui.collectAsState()
    val watchProgress by vm.watchProgress.collectAsState()
    val whitelist by vm.whitelist.collectAsState()
    vm.requests.collectAsState().value
    val approved = whitelist.isChannelApproved(channelId)
    val t = Kids.tokens
    val listState = rememberLazyListState()
    val nearEnd by remember { derivedStateOf { (listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0) >= listState.layoutInfo.totalItemsCount - 3 } }
    LaunchedEffect(nearEnd) { if (nearEnd) channelVm.loadMore() }

    Column(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().height(52.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = t.ink) }
            Spacer(Modifier.weight(1f))
            IconButton(onClick = onSearch) { Icon(Icons.Outlined.Search, "Search", tint = t.ink) }
        }
        val page = ui.data
        when {
            page == null && ui.loading -> LazyColumn(Modifier.fillMaxSize(), userScrollEnabled = false) {
                item { ChannelHeaderSkeleton() }
                videoCardSkeletons(2)
            }
            page == null -> CenterMessage(null, "Couldn't load this channel", "Check the internet connection and try again.") { PillButton("Try again", channelVm::load, primary = true) }
            else -> LazyColumn(Modifier.fillMaxSize(), state = listState) {
                item { ChannelHeader(vm, page, approved) }
                items(page.videos, key = { it.id }) { video: VideoSummary ->
                    VideoCard(video = video, onClick = { onWatch(video.id) }, locked = !approved && !vm.isPlayable(video.id, video.channelId), progress = watchProgress[video.id])
                }
                if (page.nextPage != null) {
                    item { Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = t.accent) } }
                }
            }
        }
    }
}

@Composable
private fun ChannelHeader(vm: AppViewModel, page: ChannelPage, approved: Boolean) {
    val t = Kids.tokens
    val channel = page.channel
    Column(Modifier.fillMaxWidth()) {
        if (channel.bannerUrl != null) {
            AsyncImage(
                model = channel.bannerUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.padding(horizontal = 16.dp).fillMaxWidth().aspectRatio(BANNER_RATIO).clip(RoundedCornerShape(12.dp)).background(t.surface2),
            )
        }
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(channel.avatarUrl, channel.name, 80.dp)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                Text(channel.name, color = t.ink, fontSize = 24.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Spacer(Modifier.height(2.dp))
                val line = Format.meta(channel.handle, Format.subscribers(channel.subscriberCount))
                if (line.isNotEmpty()) Text(line, color = t.inkSoft, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Box(Modifier.padding(horizontal = 16.dp)) {
            if (approved) {
                PillButton("Subscribed", onClick = {}, modifier = Modifier.fillMaxWidth(), icon = { Icon(Icons.Filled.Check, null, tint = t.ink) })
            } else {
                AskButton(vm, NewAccessRequest("channel", channel.id, channel.name, channel.name, channel.avatarUrl), "Ask to subscribe", Modifier.fillMaxWidth())
            }
        }
        Spacer(Modifier.height(8.dp))
        Column(Modifier.padding(start = 16.dp).width(IntrinsicSize.Min)) {
            Text("Videos", color = t.ink, fontSize = 16.sp, fontWeight = FontWeight.Medium, maxLines = 1, modifier = Modifier.padding(vertical = 12.dp))
            Box(Modifier.fillMaxWidth().height(3.dp).clip(RoundedCornerShape(topStart = 3.dp, topEnd = 3.dp)).background(t.ink))
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(t.line))
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun ChannelHeaderSkeleton() {
    Column(Modifier.fillMaxWidth()) {
        SkeletonBlock(Modifier.padding(horizontal = 16.dp).fillMaxWidth().aspectRatio(BANNER_RATIO), RoundedCornerShape(12.dp))
        Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            SkeletonBlock(Modifier.size(80.dp), CircleShape)
            Spacer(Modifier.width(16.dp))
            Column(Modifier.weight(1f)) {
                SkeletonBlock(Modifier.fillMaxWidth(0.8f).height(22.dp))
                Spacer(Modifier.height(10.dp))
                SkeletonBlock(Modifier.fillMaxWidth(0.5f).height(12.dp))
            }
        }
        SkeletonBlock(Modifier.padding(horizontal = 16.dp).fillMaxWidth().height(36.dp), RoundedCornerShape(50))
        Spacer(Modifier.height(8.dp))
        Box(Modifier.padding(start = 16.dp).width(56.dp).height(45.dp))
        Box(Modifier.fillMaxWidth().height(1.dp).background(Kids.tokens.line))
        Spacer(Modifier.height(12.dp))
    }
}

private const val BANNER_RATIO = 3.6f
