package app.theparentapp.kids.downloads

import android.content.Context
import android.net.Uri
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import app.theparentapp.kids.KidsApp
import app.theparentapp.kids.youtube.Access
import app.theparentapp.kids.youtube.PlaybackGate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

class DownloadWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val videoId = inputData.getString(VIDEO_ID) ?: return Result.failure()
        val graph = (applicationContext as KidsApp).graph
        val downloads = graph.downloads
        if (downloads.find(videoId) == null) return Result.failure()

        return try {
            val info = graph.youtube.stream(videoId)
            val access = PlaybackGate.authorize(info, graph.whitelist.whitelist.value, graph.youtube.approvedPlaylistVideoIds())
            if (access != Access.Approved) {
                downloads.delete(videoId)
                return Result.failure()
            }
            val video = graph.sources.pickVideo(info, maxHeight = DOWNLOAD_MAX_HEIGHT) ?: throw IOException("no video stream")
            val audio = graph.sources.pickAudio(info) ?: throw IOException("no audio stream")
            val videoLength = video.contentLength?.takeIf { it > 0 }
            val audioLength = audio.contentLength?.takeIf { it > 0 }
            val total = (videoLength ?: 0) + (audioLength ?: 0)

            downloads.update(videoId) { it.copy(state = DownloadState.Downloading) }
            downloads.folder(videoId).mkdirs()
            val client = KidsApp.downloader.client
            var doneBefore = 0L
            for ((url, file, length) in listOf(
                Triple(video.url, downloads.videoFile(videoId), videoLength),
                Triple(audio.url, downloads.audioFile(videoId), audioLength),
            )) {
                fetch(client, url, file, length) { written ->
                    if (total > 0) downloads.update(videoId) { it.copy(progress = (doneBefore + written).toFloat() / total) }
                }
                doneBefore += file.length()
            }
            val thumbnail = saveThumbnail(client, info.thumbnailUrl, downloads.thumbnailFile(videoId))
            downloads.update(videoId) { record ->
                val video = thumbnail?.let { record.video.copy(thumbnailUrl = Uri.fromFile(it).toString()) } ?: record.video
                record.copy(video = video, state = DownloadState.Done, progress = 1f, bytes = doneBefore)
            }
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < MAX_ATTEMPTS) {
                Result.retry()
            } else {
                downloads.update(videoId) { it.copy(state = DownloadState.Failed) }
                Result.failure()
            }
        }
    }

    private suspend fun saveThumbnail(client: OkHttpClient, url: String?, file: File): File? = withContext(Dispatchers.IO) {
        if (url == null) return@withContext null
        runCatching {
            client.newCall(Request.Builder().url(url).build()).execute().use { response ->
                if (!response.isSuccessful) return@runCatching null
                FileOutputStream(file).use { out -> response.body.byteStream().copyTo(out) }
                file
            }
        }.getOrNull()
    }

    private suspend fun fetch(client: OkHttpClient, url: String, file: File, knownLength: Long?, onProgress: (Long) -> Unit) =
        withContext(Dispatchers.IO) {
            var offset = file.takeIf { it.exists() }?.length() ?: 0L
            while (knownLength == null || offset < knownLength) {
                val end = offset + CHUNK_BYTES - 1
                val request = Request.Builder().url(url).header("Range", "bytes=$offset-$end").build()
                val read = client.newCall(request).execute().use { response ->
                    if (response.code == 416) return@use 0L
                    if (!response.isSuccessful) throw IOException("download failed: ${response.code}")
                    FileOutputStream(file, true).use { out -> response.body.byteStream().copyTo(out) }
                }
                if (read <= 0L) break
                offset += read
                onProgress(offset)
                if (read < CHUNK_BYTES) break
            }
        }

    companion object {
        const val VIDEO_ID = "videoId"
        private const val CHUNK_BYTES = 4L * 1024 * 1024
        private const val MAX_ATTEMPTS = 5
        private const val DOWNLOAD_MAX_HEIGHT = 480
    }
}
