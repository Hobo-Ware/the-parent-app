package app.theparentapp.kids.youtube

import app.theparentapp.kids.trust.Whitelist

enum class Access { Approved, NotApproved, BlockedKind }

/** The one place that decides whether a video may play; everything else only displays. */
object PlaybackGate {
    fun access(
        videoId: String,
        channelId: String?,
        whitelist: Whitelist,
        approvedPlaylistVideoIds: Set<String>,
    ): Access = when {
        whitelist.isVideoApproved(videoId) -> Access.Approved
        whitelist.isChannelApproved(channelId) -> Access.Approved
        videoId in approvedPlaylistVideoIds -> Access.Approved
        else -> Access.NotApproved
    }

    fun authorize(info: PlayerInfo, whitelist: Whitelist, approvedPlaylistVideoIds: Set<String>): Access {
        if (!ContentRules.isAllowedKind(info)) return Access.BlockedKind
        return access(info.videoId, info.channelId, whitelist, approvedPlaylistVideoIds)
    }
}
