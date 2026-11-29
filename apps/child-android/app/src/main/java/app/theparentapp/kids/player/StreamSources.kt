package app.theparentapp.kids.player

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.MediaSource
import androidx.media3.exoplayer.source.MergingMediaSource
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import app.theparentapp.kids.youtube.PlayerInfo
import app.theparentapp.kids.youtube.StreamFormat
import java.io.File

@OptIn(UnstableApi::class)
class StreamSources(context: Context) {
    private val network: DataSource.Factory = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)
    private val local: DataSource.Factory = DefaultDataSource.Factory(context)

    fun pickVideo(info: PlayerInfo, maxHeight: Int = MAX_QUALITY_HEIGHT): StreamFormat? =
        info.formats
            .filter { !it.isAudio && it.height in 1..maxHeight }
            .sortedWith(compareByDescending<StreamFormat> { it.height }.thenBy { if (it.isAvc) 0 else 1 })
            .firstOrNull()

    fun pickAudio(info: PlayerInfo): StreamFormat? =
        info.formats
            .filter { it.isAudio && it.isDefaultAudioTrack }
            .sortedWith(compareBy<StreamFormat> { if (it.isMp4) 0 else 1 }.thenByDescending { it.bitrate })
            .firstOrNull()

    fun heights(info: PlayerInfo): List<Int> = availableHeights(info.formats)

    fun build(info: PlayerInfo, maxHeight: Int? = null): MediaSource? {
        if (maxHeight == null) {
            info.hlsUrl?.let { return HlsMediaSource.Factory(network).createMediaSource(MediaItem.fromUri(it)) }
        }
        val video = pickVideo(info, maxHeight ?: MAX_QUALITY_HEIGHT) ?: return null
        val audio = pickAudio(info) ?: return null
        return merged(ProgressiveMediaSource.Factory(network), Uri.parse(video.url), Uri.parse(audio.url))
    }

    fun buildOffline(videoFile: File, audioFile: File): MediaSource =
        merged(ProgressiveMediaSource.Factory(local), Uri.fromFile(videoFile), Uri.fromFile(audioFile))

    private fun merged(factory: ProgressiveMediaSource.Factory, video: Uri, audio: Uri): MediaSource =
        MergingMediaSource(
            true,
            factory.createMediaSource(MediaItem.fromUri(video)),
            factory.createMediaSource(MediaItem.fromUri(audio)),
        )
}
