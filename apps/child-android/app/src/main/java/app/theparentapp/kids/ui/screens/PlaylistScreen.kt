package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Format
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.SkeletonBlock
import app.theparentapp.kids.ui.Thumbnail
import app.theparentapp.kids.ui.VideoRow
import app.theparentapp.kids.ui.videoRowSkeletons
import app.theparentapp.kids.youtube.VideoSummary
import app.theparentapp.kids.youtube.YouTubeRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class PlaylistViewModel(private val youtube: YouTubeRepository, private val playlistId: String) : ViewModel() {
    private val _ui = MutableStateFlow(ListUi<List<VideoSummary>>())
    val ui = _ui.asStateFlow()

    init {
        load()
    }

    fun load() {
        _ui.value = ListUi()
        viewModelScope.launch {
            _ui.value = runCatching { youtube.playlist(playlistId) }.fold(
                onSuccess = { ListUi(it, loading = false) },
                onFailure = { ListUi(loading = false, failed = true) },
            )
        }
    }
}

@Composable
fun PlaylistScreen(vm: AppViewModel, playlistId: String, onBack: () -> Unit, onWatch: (String) -> Unit) {
    val playlistVm: PlaylistViewModel = viewModel(key = "playlist-$playlistId") { PlaylistViewModel(vm.graph.youtube, playlistId) }
    val ui by playlistVm.ui.collectAsState()
    val watchProgress by vm.watchProgress.collectAsState()
    val title = vm.whitelist.collectAsState().value.playlists.firstOrNull { it.refId == playlistId }?.title.orEmpty()
    val t = Kids.tokens
    Column(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().height(52.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = t.ink) }
        }
        val videos = ui.data
        when {
            videos == null && ui.loading -> LazyColumn(Modifier.fillMaxSize(), userScrollEnabled = false) {
                item { PlaylistHeaderSkeleton() }
                videoRowSkeletons()
            }
            videos == null -> CenterMessage(null, "Couldn't load this playlist", "Check the internet connection and try again.") { PillButton("Try again", playlistVm::load, primary = true) }
            else -> LazyColumn(Modifier.fillMaxSize()) {
                item { PlaylistHeader(title, videos, onPlayAll = { videos.firstOrNull()?.let { onWatch(it.id) } }) }
                items(videos, key = { it.id }) { video -> VideoRow(video = video, onClick = { onWatch(video.id) }, progress = watchProgress[video.id]) }
            }
        }
    }
}

@Composable
private fun PlaylistHeader(title: String, videos: List<VideoSummary>, onPlayAll: () -> Unit) {
    val t = Kids.tokens
    val first = videos.firstOrNull()
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(bottom = 8.dp)) {
        if (first != null) {
            Thumbnail(first.thumbnailUrl, 0, modifier = Modifier.fillMaxWidth(), rounded = 12.dp)
        }
        Text(title, color = t.ink, fontSize = 24.sp, lineHeight = 28.sp, fontWeight = FontWeight.Bold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 16.dp))
        val owner = videos.mapNotNull { it.channelName }.distinct().singleOrNull()
        Text(
            Format.meta(owner, if (videos.size == 1) "1 video" else "${videos.size} videos"),
            color = t.inkSoft,
            fontSize = 14.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(top = 4.dp),
        )
        if (first != null) {
            PillButton(
                "Play all",
                onClick = onPlayAll,
                modifier = Modifier.padding(top = 12.dp).fillMaxWidth(),
                primary = true,
                icon = { Icon(Icons.Filled.PlayArrow, null, tint = t.bg) },
            )
        }
    }
}

@Composable
private fun PlaylistHeaderSkeleton() {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(bottom = 8.dp)) {
        SkeletonBlock(Modifier.fillMaxWidth().aspectRatio(16f / 9f), RoundedCornerShape(12.dp))
        SkeletonBlock(Modifier.padding(top = 16.dp).fillMaxWidth(0.7f).height(24.dp))
        SkeletonBlock(Modifier.padding(top = 8.dp).fillMaxWidth(0.4f).height(14.dp))
        SkeletonBlock(Modifier.padding(top = 12.dp).fillMaxWidth().height(36.dp), RoundedCornerShape(50))
    }
}
