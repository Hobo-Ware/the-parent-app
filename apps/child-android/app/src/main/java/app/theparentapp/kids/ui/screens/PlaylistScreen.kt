package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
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
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import app.theparentapp.kids.ui.VideoCard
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
    val title = vm.whitelist.collectAsState().value.playlists.firstOrNull { it.refId == playlistId }?.title.orEmpty()
    val t = Kids.tokens
    Column(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().height(52.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = t.ink) }
            Text(title, color = t.ink, fontSize = 18.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        val videos = ui.data
        when {
            videos == null && ui.loading -> Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = t.accent) }
            videos == null -> CenterMessage(null, "Couldn't load this playlist", "Check the internet connection and try again.") { PillButton("Try again", playlistVm::load, primary = true) }
            else -> LazyColumn(Modifier.fillMaxSize()) {
                items(videos, key = { it.id }) { video -> VideoCard(video = video, onClick = { onWatch(video.id) }) }
            }
        }
    }
}
