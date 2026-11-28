package app.theparentapp.kids.youtube

import org.schabi.newpipe.extractor.stream.StreamInfoItem
import org.schabi.newpipe.extractor.stream.StreamType

object ContentRules {
    private const val SHORTS_MAX_SECONDS = 180L

    fun isAllowedKind(item: StreamInfoItem): Boolean =
        !item.isShortFormContent &&
            !YouTubeIds.isShortsUrl(item.url) &&
            item.streamType == StreamType.VIDEO_STREAM

    fun isAllowedKind(info: PlayerInfo): Boolean = !info.isLive && !looksLikeShort(info)

    private fun looksLikeShort(info: PlayerInfo): Boolean {
        if (info.durationSec <= 0 || info.durationSec > SHORTS_MAX_SECONDS) return false
        val best = info.formats.filterNot { it.isAudio }.maxByOrNull { it.height } ?: return false
        return best.height > best.width && best.width > 0
    }
}
