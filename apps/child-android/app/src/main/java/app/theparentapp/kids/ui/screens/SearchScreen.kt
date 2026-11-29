package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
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
import app.theparentapp.kids.ui.VideoCard
import app.theparentapp.kids.ui.videoCardSkeletons
import app.theparentapp.kids.youtube.ChannelSummary
import app.theparentapp.kids.youtube.SearchHit
import app.theparentapp.kids.youtube.YouTubeRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.schabi.newpipe.extractor.Page

data class SearchUi(
    val query: String = "",
    val submitted: String = "",
    val hits: List<SearchHit> = emptyList(),
    val hidden: Int = 0,
    val blockedQuery: Boolean = false,
    val loading: Boolean = false,
    val failed: Boolean = false,
    val nextPage: Page? = null,
)

class SearchViewModel(private val youtube: YouTubeRepository) : ViewModel() {
    private val _ui = MutableStateFlow(SearchUi())
    val ui = _ui.asStateFlow()

    fun edit(query: String) {
        _ui.value = _ui.value.copy(query = query)
    }

    fun submit() {
        val query = _ui.value.query.trim()
        if (query.isEmpty()) return
        _ui.value = SearchUi(query = _ui.value.query, submitted = query, loading = true)
        viewModelScope.launch {
            _ui.value = runCatching { youtube.search(query) }.fold(
                onSuccess = { page ->
                    _ui.value.copy(
                        hits = page.hits,
                        hidden = page.hiddenCount.coerceAtLeast(0),
                        blockedQuery = page.hiddenCount < 0,
                        loading = false,
                        nextPage = page.nextPage,
                    )
                },
                onFailure = { _ui.value.copy(loading = false, failed = true) },
            )
        }
    }

    fun loadMore() {
        val state = _ui.value
        val page = state.nextPage ?: return
        if (state.loading) return
        _ui.value = state.copy(loading = true)
        viewModelScope.launch {
            val more = runCatching { youtube.moreSearch(state.submitted, page) }.getOrNull()
            _ui.value = _ui.value.copy(
                hits = (_ui.value.hits + more?.hits.orEmpty()).distinctBy { hitKey(it) },
                hidden = _ui.value.hidden + (more?.hiddenCount ?: 0).coerceAtLeast(0),
                loading = false,
                nextPage = more?.nextPage,
            )
        }
    }
}

fun hitKey(hit: SearchHit): String = when (hit) {
    is SearchHit.Video -> "v:${hit.video.id}"
    is SearchHit.Channel -> "c:${hit.channel.id}"
}

@Composable
fun SearchScreen(vm: AppViewModel, onBack: () -> Unit, onWatch: (String) -> Unit, onChannel: (String) -> Unit) {
    val searchVm: SearchViewModel = viewModel { SearchViewModel(vm.graph.youtube) }
    val ui by searchVm.ui.collectAsState()
    val t = Kids.tokens
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    val listState = rememberLazyListState()
    val nearEnd by remember { derivedStateOf { (listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0) >= listState.layoutInfo.totalItemsCount - 3 } }
    whitelistAware(vm)

    LaunchedEffect(Unit) { if (ui.submitted.isEmpty()) focus.requestFocus() }
    LaunchedEffect(nearEnd, ui.hits.size) { if (nearEnd && ui.hits.isNotEmpty()) searchVm.loadMore() }

    Column(Modifier.fillMaxSize().background(t.bg).statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().height(56.dp).padding(end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = t.ink) }
            Row(
                Modifier.weight(1f).height(40.dp).clip(RoundedCornerShape(50)).background(t.surface2).padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                BasicTextField(
                    value = ui.query,
                    onValueChange = searchVm::edit,
                    singleLine = true,
                    textStyle = TextStyle(color = t.ink, fontSize = 16.sp),
                    cursorBrush = SolidColor(t.accent),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { keyboard?.hide(); searchVm.submit() }),
                    modifier = Modifier.weight(1f).focusRequester(focus),
                    decorationBox = { inner ->
                        Box(contentAlignment = Alignment.CenterStart) {
                            if (ui.query.isEmpty()) Text("Search", color = t.inkSoft, fontSize = 16.sp)
                            inner()
                        }
                    },
                )
                if (ui.query.isNotEmpty()) {
                    Icon(Icons.Filled.Close, contentDescription = "Clear", tint = t.ink, modifier = Modifier.size(20.dp).clickable { searchVm.edit(""); focus.requestFocus() })
                }
            }
            Spacer(Modifier.width(8.dp))
            Box(Modifier.size(40.dp).clip(RoundedCornerShape(50)).background(t.surface2).clickable { keyboard?.hide(); searchVm.submit() }, contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.Search, contentDescription = "Search", tint = t.ink)
            }
        }

        when {
            ui.submitted.isEmpty() -> SearchIntro("Search for videos and channels you like. When you find one, ask a parent and they can say yes.")
            ui.blockedQuery -> SearchHint("Let's search for something else.")
            ui.failed -> SearchHint("Search didn't work. Check the internet and try again.")
            ui.loading && ui.hits.isEmpty() -> LazyColumn(Modifier.fillMaxSize(), userScrollEnabled = false) { videoCardSkeletons(3) }
            ui.hits.isEmpty() -> SearchHint("No results. Try other words.")
            else -> LazyColumn(Modifier.fillMaxSize(), state = listState) {
                if (ui.hidden > 0) {
                    item {
                        Text(
                            "Shorts, live videos and some other results are hidden.",
                            color = t.inkSoft,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                        )
                    }
                }
                itemsIndexed(ui.hits, key = { _, hit -> hitKey(hit) }) { _, hit ->
                    when (hit) {
                        is SearchHit.Video -> {
                            val v = hit.video
                            val playable = vm.isPlayable(v.id, v.channelId)
                            VideoCard(
                                video = v,
                                onClick = { onWatch(v.id) },
                                onChannelClick = v.channelId?.let { id -> { onChannel(id) } },
                                locked = !playable,
                                status = if (playable) null else requestStatusText(vm.requestFor("video", v.id)),
                            )
                        }
                        is SearchHit.Channel -> ChannelHit(vm, hit.channel, onChannel)
                    }
                }
                if (ui.nextPage != null) {
                    item { Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator(color = t.accent) } }
                }
            }
        }
    }
}

@Composable
private fun whitelistAware(vm: AppViewModel) {
    vm.whitelist.collectAsState().value
    vm.requests.collectAsState().value
}

@Composable
private fun SearchIntro(text: String) {
    val t = Kids.tokens
    Column(Modifier.fillMaxSize().padding(horizontal = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Spacer(Modifier.weight(0.6f))
        Icon(Icons.Outlined.Search, contentDescription = null, tint = t.inkSoft.copy(alpha = 0.5f), modifier = Modifier.size(96.dp))
        Spacer(Modifier.height(16.dp))
        Text(text, color = t.inkSoft, fontSize = 15.sp, lineHeight = 21.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.weight(1.4f))
    }
}

@Composable
private fun SearchHint(text: String) {
    Text(
        text,
        color = Kids.tokens.inkSoft,
        fontSize = 15.sp,
        lineHeight = 21.sp,
        textAlign = TextAlign.Center,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 40.dp),
    )
}

@Composable
fun ChannelHit(vm: AppViewModel, channel: ChannelSummary, onChannel: (String) -> Unit) {
    val t = Kids.tokens
    val subscribed = vm.whitelist.collectAsState().value.isChannelApproved(channel.id)
    Column(
        Modifier.fillMaxWidth().clickable { onChannel(channel.id) }.padding(vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Avatar(channel.avatarUrl, channel.name, 88.dp)
        Spacer(Modifier.height(10.dp))
        Text(channel.name, color = t.ink, fontSize = 16.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Format.subscribers(channel.subscriberCount)?.let { Text(it, color = t.inkSoft, fontSize = 12.sp) }
        Spacer(Modifier.height(10.dp))
        if (subscribed) {
            PillButton("Subscribed", onClick = { onChannel(channel.id) })
        } else {
            AskButton(vm, NewAccessRequest("channel", channel.id, channel.name, channel.name, channel.avatarUrl), "Ask to subscribe")
        }
    }
}
