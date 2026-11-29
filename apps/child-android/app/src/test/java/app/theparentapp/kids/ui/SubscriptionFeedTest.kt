package app.theparentapp.kids.ui

import app.theparentapp.kids.youtube.ChannelSummary
import app.theparentapp.kids.youtube.VideoSummary
import org.junit.Assert.assertEquals
import org.junit.Test

class SubscriptionFeedTest {
    private fun video(id: String, channelId: String?) = VideoSummary(id = id, title = id, channelId = channelId, thumbnailUrl = "")
    private val channels = listOf(ChannelSummary("a", "A"), ChannelSummary("b", "B"))

    @Test fun keepsOnlyVideosFromSubscribedChannelsInFeedOrder() {
        val feed = listOf(video("1", "a"), video("2", "x"), video("3", "b"), video("4", null))
        assertEquals(listOf("1", "3"), subscriptionFeed(feed, channels).map { it.id })
    }

    @Test fun noChannelsMeansNoVideos() {
        assertEquals(emptyList<VideoSummary>(), subscriptionFeed(listOf(video("1", "a")), emptyList()))
    }
}
