package app.theparentapp.kids.youtube

import app.theparentapp.kids.sync.LocalStore
import app.theparentapp.kids.trust.Whitelist
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import org.schabi.newpipe.extractor.Page
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.channel.ChannelInfo
import org.schabi.newpipe.extractor.channel.ChannelInfoItem
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabInfo
import org.schabi.newpipe.extractor.channel.tabs.ChannelTabs
import org.schabi.newpipe.extractor.linkhandler.ListLinkHandler
import org.schabi.newpipe.extractor.playlist.PlaylistInfo
import org.schabi.newpipe.extractor.search.SearchInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import java.util.concurrent.ConcurrentHashMap

data class ChannelPage(
    val channel: ChannelSummary,
    val videos: List<VideoSummary>,
    val nextPage: Page?,
    val videosTab: ListLinkHandler?,
)

data class SearchPage(val hits: List<SearchHit>, val hiddenCount: Int, val nextPage: Page?)

class YouTubeRepository(private val store: LocalStore, private val http: OkHttpClient) {
    private val service = ServiceList.YouTube
    private val json = Json { ignoreUnknownKeys = true }
    private val parallel = Semaphore(4)

    private val channelCache = ConcurrentHashMap<String, Timed<ChannelPage>>()
    private val playlistCache = ConcurrentHashMap<String, Timed<List<VideoSummary>>>()
    private val player = PlayerClient(http)
    private val streamCache = ConcurrentHashMap<String, Timed<PlayerInfo>>()
    private val videoMeta = ConcurrentHashMap<String, VideoSummary>(loadVideoMeta())
    private val channelMeta = ConcurrentHashMap<String, ChannelSummary>(loadChannelMeta())

    private class Timed<T>(val value: T, val atMs: Long = System.currentTimeMillis()) {
        fun fresh(ttlMs: Long) = System.currentTimeMillis() - atMs < ttlMs
    }

    fun cachedFeed(): List<VideoSummary> =
        store.read(FEED)?.let { runCatching { json.decodeFromString(ListSerializer(VideoSummary.serializer()), it) }.getOrNull() }
            ?: emptyList()

    fun cachedChannel(channelId: String): ChannelSummary? = channelMeta[channelId]

    suspend fun feed(whitelist: Whitelist, force: Boolean = false): List<VideoSummary> = coroutineScope {
        val channelVideos = whitelist.channels.map { approved ->
            async { parallel.withPermit { runCatching { channel(approved.refId, force).videos }.getOrDefault(emptyList()) } }
        }
        val playlistVideos = whitelist.playlists.map { approved ->
            async { parallel.withPermit { runCatching { playlist(approved.refId, force) }.getOrDefault(emptyList()) } }
        }
        val singles = whitelist.videos.map { approved ->
            async { parallel.withPermit { singleVideo(approved.refId, approved.title, approved.addedAtMs) } }
        }
        val all = (channelVideos + playlistVideos + singles.map { s -> async { listOf(s.await()) } }).awaitAll().flatten()
        val feed = all.distinctBy { it.id }.sortedByDescending { it.sortKeyMs }
        store.write(FEED, json.encodeToString(ListSerializer(VideoSummary.serializer()), feed))
        feed
    }

    suspend fun channel(channelId: String, force: Boolean = false): ChannelPage = withContext(Dispatchers.IO) {
        channelCache[channelId]?.takeIf { !force && it.fresh(CHANNEL_TTL_MS) }?.let { return@withContext it.value }
        val info = ChannelInfo.getInfo(service, YouTubeIds.channelUrl(channelId))
        val summary = ChannelSummary(
            id = channelId,
            name = info.name,
            avatarUrl = info.avatars.bestUrl(176),
            bannerUrl = info.banners.bestUrl(1060),
            subscriberCount = info.subscriberCount,
        )
        channelMeta[channelId] = summary
        saveChannelMeta()
        val tab = info.tabs.firstOrNull { ChannelTabs.VIDEOS in it.contentFilters }
        val tabInfo = tab?.let { ChannelTabInfo.getInfo(service, it) }
        val videos = tabInfo?.relatedItems.orEmpty().filterIsInstance<StreamInfoItem>()
            .filter(ContentRules::isAllowedKind)
            .mapIndexed { index, item -> item.toSummary(fallbackChannel = summary, rank = index) }
        ChannelPage(summary, videos, tabInfo?.nextPage, tab).also { channelCache[channelId] = Timed(it) }
    }

    suspend fun moreChannelVideos(page: ChannelPage): ChannelPage = withContext(Dispatchers.IO) {
        val tab = page.videosTab ?: return@withContext page
        val next = page.nextPage ?: return@withContext page
        val more = ChannelTabInfo.getMoreItems(service, tab, next)
        val videos = more.items.filterIsInstance<StreamInfoItem>()
            .filter(ContentRules::isAllowedKind)
            .mapIndexed { index, item -> item.toSummary(fallbackChannel = page.channel, rank = page.videos.size + index) }
        page.copy(videos = (page.videos + videos).distinctBy { it.id }, nextPage = more.nextPage)
    }

    suspend fun playlist(playlistId: String, force: Boolean = false): List<VideoSummary> = withContext(Dispatchers.IO) {
        playlistCache[playlistId]?.takeIf { !force && it.fresh(CHANNEL_TTL_MS) }?.let { return@withContext it.value }
        val info = PlaylistInfo.getInfo(service, YouTubeIds.playlistUrl(playlistId))
        val firstPage = info.relatedItems.filterIsInstance<StreamInfoItem>()
        val secondPage = info.nextPage?.let { runCatching { PlaylistInfo.getMoreItems(service, info.url, it).items }.getOrNull() }
            .orEmpty().filterIsInstance<StreamInfoItem>()
        (firstPage + secondPage).filter(ContentRules::isAllowedKind)
            .mapIndexed { index, item -> item.toSummary(fallbackChannel = null, rank = index) }
            .also { playlistCache[playlistId] = Timed(it) }
    }

    fun approvedPlaylistVideoIds(): Set<String> =
        playlistCache.values.flatMapTo(HashSet()) { timed -> timed.value.map { it.id } }

    suspend fun stream(videoId: String): PlayerInfo {
        streamCache[videoId]?.takeIf { it.fresh(STREAM_TTL_MS) }?.let { return it.value }
        return player.fetch(videoId).also { streamCache[videoId] = Timed(it) }
    }

    fun cachedVideo(videoId: String): VideoSummary? = videoMeta[videoId]

    suspend fun search(query: String): SearchPage = withContext(Dispatchers.IO) {
        if (Blocklist.isBlocked(query)) return@withContext SearchPage(emptyList(), hiddenCount = -1, nextPage = null)
        val handler = service.searchQHFactory.fromQuery(query, emptyList(), "")
        val info = SearchInfo.getInfo(service, handler)
        toSearchPage(info.relatedItems, info.nextPage)
    }

    suspend fun suggestions(query: String): List<String> = withContext(Dispatchers.IO) {
        if (query.isBlank() || Blocklist.isBlocked(query)) return@withContext emptyList()
        service.suggestionExtractor.suggestionList(query).filter { it.isNotBlank() }.distinct().take(MAX_SUGGESTIONS)
    }

    suspend fun moreSearch(query: String, page: Page): SearchPage = withContext(Dispatchers.IO) {
        val handler = service.searchQHFactory.fromQuery(query, emptyList(), "")
        val more = SearchInfo.getMoreItems(service, handler, page)
        toSearchPage(more.items, more.nextPage)
    }

    private fun toSearchPage(items: List<Any>, nextPage: Page?): SearchPage {
        var hidden = 0
        val hits = items.mapNotNull { item ->
            when (item) {
                is StreamInfoItem -> when {
                    !ContentRules.isAllowedKind(item) -> null
                    Blocklist.isBlocked(item.name, item.uploaderName) -> { hidden++; null }
                    else -> SearchHit.Video(item.toSummary(fallbackChannel = null, rank = 0))
                }
                is ChannelInfoItem -> {
                    val id = YouTubeIds.channelId(item.url)
                    when {
                        id == null -> null
                        Blocklist.isBlocked(item.name, item.description) -> { hidden++; null }
                        else -> SearchHit.Channel(
                            ChannelSummary(id, item.name, item.thumbnails.bestUrl(176), null, item.subscriberCount),
                        )
                    }
                }
                else -> null
            }
        }
        return SearchPage(hits, hidden, nextPage)
    }

    private suspend fun singleVideo(videoId: String, approvedTitle: String, addedAtMs: Long): VideoSummary {
        videoMeta[videoId]?.let { return it.copy(sortKeyMs = addedAtMs) }
        val fallback = VideoSummary(id = videoId, title = approvedTitle, thumbnailUrl = YouTubeIds.thumbnail(videoId), sortKeyMs = addedAtMs)
        val fetched = runCatching { oEmbed(videoId, fallback) }.getOrNull() ?: return fallback
        videoMeta[videoId] = fetched
        saveVideoMeta()
        return fetched
    }

    @Serializable
    private data class OEmbed(val title: String? = null, val author_name: String? = null, val author_url: String? = null)

    private suspend fun oEmbed(videoId: String, fallback: VideoSummary): VideoSummary = withContext(Dispatchers.IO) {
        val url = "https://www.youtube.com/oembed".toHttpUrl().newBuilder()
            .addQueryParameter("url", YouTubeIds.watchUrl(videoId))
            .addQueryParameter("format", "json")
            .build()
        http.newCall(Request.Builder().url(url).build()).execute().use { response ->
            if (!response.isSuccessful) return@withContext fallback
            val data = json.decodeFromString(OEmbed.serializer(), response.body.string())
            fallback.copy(title = data.title ?: fallback.title, channelName = data.author_name)
        }
    }

    private fun StreamInfoItem.toSummary(fallbackChannel: ChannelSummary?, rank: Int): VideoSummary {
        val id = YouTubeIds.videoId(url) ?: url
        val uploadedMs = uploadDate?.offsetDateTime()?.toInstant()?.toEpochMilli()
        return VideoSummary(
            id = id,
            title = name,
            channelId = YouTubeIds.channelId(uploaderUrl) ?: fallbackChannel?.id,
            channelName = uploaderName ?: fallbackChannel?.name,
            channelAvatarUrl = uploaderAvatars.bestUrl(88) ?: fallbackChannel?.avatarUrl,
            thumbnailUrl = thumbnails.bestUrl(480) ?: YouTubeIds.thumbnail(id),
            durationSec = duration,
            viewCount = viewCount,
            uploadedText = textualUploadDate,
            sortKeyMs = uploadedMs ?: (System.currentTimeMillis() - rank * 3_600_000L),
        )
    }

    private val videoMetaSerializer = MapSerializer(String.serializer(), VideoSummary.serializer())
    private val channelMetaSerializer = MapSerializer(String.serializer(), ChannelSummary.serializer())

    private fun loadVideoMeta(): Map<String, VideoSummary> =
        store.read(VIDEO_META)?.let { runCatching { json.decodeFromString(videoMetaSerializer, it) }.getOrNull() } ?: emptyMap()

    private fun saveVideoMeta() = store.write(VIDEO_META, json.encodeToString(videoMetaSerializer, videoMeta.toMap()))

    private fun loadChannelMeta(): Map<String, ChannelSummary> =
        store.read(CHANNEL_META)?.let { runCatching { json.decodeFromString(channelMetaSerializer, it) }.getOrNull() } ?: emptyMap()

    private fun saveChannelMeta() = store.write(CHANNEL_META, json.encodeToString(channelMetaSerializer, channelMeta.toMap()))

    private companion object {
        const val MAX_SUGGESTIONS = 10
        const val FEED = "feed.json"
        const val VIDEO_META = "video-meta.json"
        const val CHANNEL_META = "channel-meta.json"
        const val CHANNEL_TTL_MS = 15 * 60_000L
        const val STREAM_TTL_MS = 60 * 60_000L
    }
}
