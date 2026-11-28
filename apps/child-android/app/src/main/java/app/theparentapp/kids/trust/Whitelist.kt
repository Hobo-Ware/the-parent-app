package app.theparentapp.kids.trust

data class ApprovedItem(val refId: String, val title: String, val addedAtMs: Long)

data class Whitelist(
    val issuedAtMs: Long,
    val videos: List<ApprovedItem>,
    val channels: List<ApprovedItem>,
    val playlists: List<ApprovedItem>,
) {
    private val videoIds = videos.mapTo(HashSet()) { it.refId }
    private val channelIds = channels.mapTo(HashSet()) { it.refId }

    fun isVideoApproved(videoId: String): Boolean = videoId in videoIds

    fun isChannelApproved(channelId: String?): Boolean = channelId != null && channelId in channelIds

    val isEmpty: Boolean get() = videos.isEmpty() && channels.isEmpty() && playlists.isEmpty()

    companion object {
        val EMPTY = Whitelist(0, emptyList(), emptyList(), emptyList())
    }
}
