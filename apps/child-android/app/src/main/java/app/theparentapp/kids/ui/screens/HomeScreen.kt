package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.sync.SyncStatus
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.CardAction
import app.theparentapp.kids.ui.Chip
import app.theparentapp.kids.ui.CollapsingTopBar
import app.theparentapp.kids.ui.EmptyState
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.KidsLogo
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.VideoCard
import app.theparentapp.kids.ui.videoCardSkeletons

@Composable
fun KidsTopBar(onSearch: () -> Unit) {
    val t = Kids.tokens
    Row(
        Modifier.fillMaxWidth().background(t.bg).padding(start = 14.dp, end = 4.dp).height(52.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        KidsLogo()
        Box(Modifier.weight(1f))
        IconButton(onClick = onSearch) {
            Icon(Icons.Outlined.Search, contentDescription = "Search", tint = t.ink)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(vm: AppViewModel, onSearch: () -> Unit, onWatch: (String) -> Unit, onChannel: (String) -> Unit) {
    val t = Kids.tokens
    val feed by vm.feed.collectAsState()
    val watchProgress by vm.watchProgress.collectAsState()
    val channels by vm.channels.collectAsState()
    val status by vm.status.collectAsState()
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    val videos = feed.videos.filter { selected == null || it.channelId == selected }

    val listState = rememberLazyListState()
    val pullState = rememberPullToRefreshState()

    CollapsingTopBar(
        listState = listState,
        header = {
            Column {
                KidsTopBar(onSearch)
                if (channels.isNotEmpty()) {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        item { Chip("All", selected == null) { selected = null } }
                        items(channels, key = { it.id }) { channel ->
                            Chip(channel.name, selected == channel.id) { selected = if (selected == channel.id) null else channel.id }
                        }
                    }
                }
            }
        },
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = feed.loading && feed.videos.isNotEmpty(),
            onRefresh = vm::refreshAll,
            state = pullState,
            modifier = Modifier.fillMaxSize().background(t.bg),
            indicator = {
                PullToRefreshDefaults.Indicator(
                    state = pullState,
                    isRefreshing = feed.loading && feed.videos.isNotEmpty(),
                    modifier = Modifier.align(Alignment.TopCenter).padding(top = padding.calculateTopPadding()),
                )
            },
        ) {
            LazyColumn(Modifier.fillMaxSize(), state = listState, contentPadding = padding) {
                when {
                    videos.isNotEmpty() -> {
                        if (status == SyncStatus.Offline) item { OfflineBanner() }
                        items(videos, key = { it.id }) { video ->
                            VideoCard(
                                video = video,
                                onClick = { onWatch(video.id) },
                                onChannelClick = video.channelId?.let { id -> { onChannel(id) } },
                                actions = listOf(CardAction("Download") { vm.download(video) }),
                                progress = watchProgress[video.id],
                            )
                        }
                    }
                    feed.loading -> videoCardSkeletons()
                    status == SyncStatus.Unpaired -> item {
                        EmptyState(
                            title = "This phone was disconnected",
                            body = "A parent removed this phone. Ask them to pair it again from the parent website.",
                        )
                    }
                    else -> item {
                        EmptyState(
                            title = if (feed.failed) "Can't load videos" else "Nothing here yet",
                            body = if (feed.failed) {
                                "Check the internet connection and pull down to try again."
                            } else {
                                "Search for videos or channels you like and ask a parent. When they say yes, they show up here."
                            },
                            action = { PillButton("Search", onSearch, primary = true) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun OfflineBanner() {
    val t = Kids.tokens
    Text(
        "You're offline. Your downloads still work.",
        color = t.ink,
        fontSize = 13.sp,
        modifier = Modifier.fillMaxWidth().background(t.surface2).padding(horizontal = 16.dp, vertical = 10.dp),
    )
}
