package app.theparentapp.kids.youtube

import app.theparentapp.kids.trust.ApprovedItem
import app.theparentapp.kids.trust.Whitelist
import org.junit.Assert.assertEquals
import org.junit.Test

class PlaybackGateTest {
    private val channelId = "UCPlwvN0w4qFSP1FllALB92w"

    private fun video(
        id: String = "ZOiHh80n2EI",
        channel: String? = channelId,
        durationSec: Long = 600,
        isLive: Boolean = false,
        width: Int = 1280,
        height: Int = 720,
    ) = PlayerInfo(
        videoId = id,
        channelId = channel,
        title = "t",
        author = "a",
        description = "",
        durationSec = durationSec,
        viewCount = 1,
        isLive = isLive,
        thumbnailUrl = null,
        formats = listOf(StreamFormat(136, "https://v", "video/mp4; codecs=\"avc1\"", width, height, 1, 1, true)),
        hlsUrl = null,
    )

    private fun whitelist(videos: List<String> = emptyList(), channels: List<String> = emptyList()) =
        Whitelist(1, videos.map { ApprovedItem(it, it, 1) }, channels.map { ApprovedItem(it, it, 1) }, emptyList())

    @Test
    fun `should deny every video when the whitelist is empty`() {
        assertEquals(Access.NotApproved, PlaybackGate.authorize(video(), Whitelist.EMPTY, emptySet()))
        assertEquals(Access.NotApproved, PlaybackGate.authorize(video(channel = null), Whitelist.EMPTY, emptySet()))
    }

    @Test
    fun `should allow a video from an approved channel`() {
        assertEquals(Access.Approved, PlaybackGate.authorize(video(), whitelist(channels = listOf(channelId)), emptySet()))
    }

    @Test
    fun `should allow a single approved video but not its unapproved neighbours`() {
        val list = whitelist(videos = listOf("ZOiHh80n2EI"))
        assertEquals(Access.Approved, PlaybackGate.authorize(video(), list, emptySet()))
        assertEquals(Access.NotApproved, PlaybackGate.authorize(video(id = "other123456"), list, emptySet()))
    }

    @Test
    fun `should allow a video found in an approved playlist`() {
        assertEquals(Access.Approved, PlaybackGate.authorize(video(), Whitelist.EMPTY, setOf("ZOiHh80n2EI")))
    }

    @Test
    fun `should block live streams even from an approved channel`() {
        val list = whitelist(channels = listOf(channelId))
        assertEquals(Access.BlockedKind, PlaybackGate.authorize(video(isLive = true), list, emptySet()))
    }

    @Test
    fun `should block short vertical videos even from an approved channel`() {
        val list = whitelist(channels = listOf(channelId))
        assertEquals(Access.BlockedKind, PlaybackGate.authorize(video(durationSec = 45, width = 1080, height = 1920), list, emptySet()))
        assertEquals(Access.Approved, PlaybackGate.authorize(video(durationSec = 45), list, emptySet()))
        assertEquals(Access.Approved, PlaybackGate.authorize(video(durationSec = 900, width = 1080, height = 1920), list, emptySet()))
    }
}
