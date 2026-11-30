package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.PlaylistPlay
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Avatar
import app.theparentapp.kids.ui.CardAction
import app.theparentapp.kids.ui.CollapsingTopBar
import app.theparentapp.kids.ui.EmptyState
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.VideoCard
import app.theparentapp.kids.ui.subscriptionFeed
import app.theparentapp.kids.ui.videoCardSkeletons

@Composable
fun SubscriptionsScreen(vm: AppViewModel, onSearch: () -> Unit, onWatch: (String) -> Unit, onChannel: (String) -> Unit, onPlaylist: (String) -> Unit) {
    val t = Kids.tokens
    val channels by vm.channels.collectAsState()
    val watchProgress by vm.watchProgress.collectAsState()
    val whitelist by vm.whitelist.collectAsState()
    val feed by vm.feed.collectAsState()
    val videos = subscriptionFeed(feed.videos, channels)
    val listState = rememberLazyListState()

    CollapsingTopBar(listState = listState, header = { KidsTopBar(onSearch) }) { padding ->
        LazyColumn(Modifier.fillMaxSize().background(t.bg), state = listState, contentPadding = padding) {
            if (channels.isNotEmpty()) {
                item {
                    LazyRow(contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        items(channels, key = { it.id }) { channel ->
                            Column(
                                Modifier.width(72.dp).clickable { onChannel(channel.id) },
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Avatar(channel.avatarUrl, channel.name, 56.dp)
                                Text(channel.name, color = t.ink, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                            }
                        }
                    }
                }
            }
            if (whitelist.playlists.isNotEmpty()) {
                item { SectionTitle("Playlists") }
                items(whitelist.playlists, key = { it.refId }) { playlist ->
                    Row(
                        Modifier.fillMaxWidth().clickable { onPlaylist(playlist.refId) }.padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.PlaylistPlay, contentDescription = null, tint = t.ink, modifier = Modifier.size(28.dp))
                        Spacer(Modifier.width(16.dp))
                        Text(playlist.title, color = t.ink, fontSize = 16.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            when {
                videos.isNotEmpty() -> {
                    item { Spacer(Modifier.height(8.dp)) }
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
                channels.isNotEmpty() && feed.loading -> videoCardSkeletons()
                channels.isEmpty() && whitelist.playlists.isEmpty() -> item {
                    EmptyState(
                        title = "No subscriptions yet",
                        body = "Find a channel you like and tap Ask to subscribe. A parent will check it.",
                        action = { PillButton("Find channels", onSearch, primary = true) },
                    )
                }
            }
        }
    }
}

@Composable
fun SectionTitle(text: String) {
    Text(
        text,
        color = Kids.tokens.ink,
        fontSize = 18.sp,
        fontWeight = FontWeight.Bold,
        modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 6.dp),
    )
}
