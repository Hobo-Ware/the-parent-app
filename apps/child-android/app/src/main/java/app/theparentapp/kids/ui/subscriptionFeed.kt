package app.theparentapp.kids.ui

import app.theparentapp.kids.youtube.ChannelSummary
import app.theparentapp.kids.youtube.VideoSummary

fun subscriptionFeed(feed: List<VideoSummary>, channels: List<ChannelSummary>): List<VideoSummary> {
    val ids = channels.mapTo(HashSet()) { it.id }
    return feed.filter { video -> video.channelId?.let { it in ids } == true }
}
