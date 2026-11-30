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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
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
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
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
    val editing: Boolean = false,
    val suggestions: List<String> = emptyList(),
)

class SearchViewModel(private val youtube: YouTubeRepository) : ViewModel() {
    private val _ui = MutableStateFlow(SearchUi())
    val ui = _ui.asStateFlow()

    private var suggestJob: Job? = null

    fun edit(query: String) {
        _ui.value = _ui.value.copy(query = query, editing = true)
        suggestJob?.cancel()
        val delayMs = suggestionDelayMs(query)
        if (delayMs == null) {
            _ui.value = _ui.value.copy(suggestions = emptyList())
            return
        }
        suggestJob = viewModelScope.launch {
            delay(delayMs)
            val found = runCatching { youtube.suggestions(query.trim()) }
            ensureActive()
            _ui.value = _ui.value.copy(suggestions = found.getOrDefault(emptyList()))
        }
    }

    fun submit() {
        val query = _ui.value.query.trim()
        if (query.isEmpty()) return
        suggestJob?.cancel()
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
    val watchProgress by vm.watchProgress.collectAsState()
    val t = Kids.tokens
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    var field by remember { mutableStateOf(TextFieldValue(ui.query, TextRange(ui.query.length))) }
    var fieldLayout by remember { mutableStateOf<TextLayoutResult?>(null) }
    val listState = rememberLazyListState()
    val nearEnd by remember { derivedStateOf { (listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0) >= listState.layoutInfo.totalItemsCount - 3 } }
    whitelistAware(vm)

    val atEnd = field.selection.collapsed && field.selection.end == field.text.length
    val ghost = if (ui.editing && atEnd) ghostText(field.text, ui.suggestions) else ""
    val ghostColor = t.inkSoft.copy(alpha = 0.7f)
    val ghostTransformation = remember(ghost, ghostColor) { GhostTextTransformation(ghost, ghostColor) }
    fun onField(value: TextFieldValue) {
        val changed = value.text != field.text
        field = value
        if (changed) searchVm.edit(value.text)
    }
    fun fill(text: String) = onField(TextFieldValue(text, TextRange(text.length)))
    fun acceptGhost() = fill(field.text + ghost)
    fun searchFor(text: String) {
        fill(text)
        keyboard?.hide()
        searchVm.submit()
    }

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
                    value = field,
                    onValueChange = ::onField,
                    singleLine = true,
                    visualTransformation = ghostTransformation,
                    onTextLayout = { fieldLayout = it },
                    textStyle = TextStyle(color = t.ink, fontSize = 16.sp),
                    cursorBrush = SolidColor(t.accent),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { keyboard?.hide(); searchVm.submit() }),
                    modifier = Modifier.weight(1f).focusRequester(focus)
                        .onPreviewKeyEvent { event ->
                            val accepts = ghost.isNotEmpty() && event.type == KeyEventType.KeyDown && (event.key == Key.Tab || event.key == Key.DirectionRight)
                            if (accepts) acceptGhost()
                            accepts
                        }
                        .pointerInput(ghost) {
                            if (ghost.isEmpty()) return@pointerInput
                            awaitEachGesture {
                                awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                                val up = waitForUpOrCancellation(PointerEventPass.Initial) ?: return@awaitEachGesture
                                val layout = fieldLayout ?: return@awaitEachGesture
                                val typedEnd = layout.getHorizontalPosition(field.text.length, usePrimaryDirection = true)
                                if (up.position.x > typedEnd) {
                                    up.consume()
                                    acceptGhost()
                                }
                            }
                        },
                    decorationBox = { inner ->
                        Box(contentAlignment = Alignment.CenterStart) {
                            if (field.text.isEmpty()) Text("Search", color = t.inkSoft, fontSize = 16.sp)
                            inner()
                        }
                    },
                )
                if (field.text.isNotEmpty()) {
                    Icon(Icons.Filled.Close, contentDescription = "Clear", tint = t.ink, modifier = Modifier.size(20.dp).clickable { fill(""); focus.requestFocus() })
                }
            }
            Spacer(Modifier.width(8.dp))
            Box(Modifier.size(40.dp).clip(RoundedCornerShape(50)).background(t.surface2).clickable { keyboard?.hide(); searchFor(field.text) }, contentAlignment = Alignment.Center) {
                Icon(Icons.Outlined.Search, contentDescription = "Search", tint = t.ink)
            }
        }

        when {
            ui.editing && ui.suggestions.isNotEmpty() -> SuggestionList(field.text, ui.suggestions, onSearch = ::searchFor, onFill = ::fill)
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
                                progress = watchProgress[v.id],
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
