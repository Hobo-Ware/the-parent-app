package app.theparentapp.kids.youtube

import kotlinx.serialization.Serializable

@Serializable
data class VideoSummary(
    val id: String,
    val title: String,
    val channelId: String? = null,
    val channelName: String? = null,
    val channelAvatarUrl: String? = null,
    val thumbnailUrl: String,
    val durationSec: Long = 0,
    val viewCount: Long = -1,
    val uploadedText: String? = null,
    val sortKeyMs: Long = 0,
)

@Serializable
data class ChannelSummary(
    val id: String,
    val name: String,
    val avatarUrl: String? = null,
    val bannerUrl: String? = null,
    val subscriberCount: Long = -1,
    val handle: String? = null,
)

sealed interface SearchHit {
    data class Video(val video: VideoSummary) : SearchHit
    data class Channel(val channel: ChannelSummary) : SearchHit
}
