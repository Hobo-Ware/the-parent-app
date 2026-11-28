package app.theparentapp.kids.youtube

object YouTubeIds {
    private val channelPath = Regex("/channel/(UC[A-Za-z0-9_-]{22})")
    private val videoParam = Regex("[?&]v=([A-Za-z0-9_-]{11})")
    private val shortPath = Regex("/shorts/")

    fun channelId(url: String?): String? = url?.let { channelPath.find(it)?.groupValues?.get(1) }

    fun videoId(url: String): String? = videoParam.find(url)?.groupValues?.get(1)

    fun isShortsUrl(url: String): Boolean = shortPath.containsMatchIn(url)

    fun watchUrl(videoId: String): String = "https://www.youtube.com/watch?v=$videoId"

    fun channelUrl(channelId: String): String = "https://www.youtube.com/channel/$channelId"

    fun playlistUrl(playlistId: String): String = "https://www.youtube.com/playlist?list=$playlistId"

    fun thumbnail(videoId: String): String = "https://i.ytimg.com/vi/$videoId/hqdefault.jpg"
}
