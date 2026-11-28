package app.theparentapp.kids.downloads

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import app.theparentapp.kids.sync.LocalStore
import app.theparentapp.kids.youtube.VideoSummary
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.io.File
import java.util.concurrent.TimeUnit

@Serializable
enum class DownloadState { Queued, Downloading, Done, Failed }

@Serializable
data class DownloadRecord(
    val video: VideoSummary,
    val state: DownloadState,
    val progress: Float = 0f,
    val bytes: Long = 0,
)

class DownloadsRepository(private val context: Context, private val store: LocalStore) {
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(DownloadRecord.serializer())
    private val root = File(context.filesDir, "downloads").apply { mkdirs() }

    private val _items = MutableStateFlow(load())
    val items: StateFlow<List<DownloadRecord>> = _items.asStateFlow()

    fun find(videoId: String): DownloadRecord? = _items.value.firstOrNull { it.video.id == videoId }

    fun enqueue(video: VideoSummary) {
        if (find(video.id)?.state == DownloadState.Done) return
        upsert(DownloadRecord(video, DownloadState.Queued))
        val request = OneTimeWorkRequestBuilder<DownloadWorker>()
            .setInputData(workDataOf(DownloadWorker.VIDEO_ID to video.id))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(workName(video.id), ExistingWorkPolicy.KEEP, request)
    }

    fun delete(videoId: String) {
        WorkManager.getInstance(context).cancelUniqueWork(workName(videoId))
        folder(videoId).deleteRecursively()
        save(_items.value.filterNot { it.video.id == videoId })
    }

    fun retainOnly(isStillApproved: (VideoSummary) -> Boolean) {
        _items.value.filterNot { isStillApproved(it.video) }.forEach { delete(it.video.id) }
    }

    fun folder(videoId: String): File = File(root, videoId)

    fun videoFile(videoId: String): File = File(folder(videoId), "video")

    fun audioFile(videoId: String): File = File(folder(videoId), "audio")

    fun thumbnailFile(videoId: String): File = File(folder(videoId), "thumbnail")

    fun playableFiles(videoId: String): Pair<File, File>? {
        if (find(videoId)?.state != DownloadState.Done) return null
        val video = videoFile(videoId)
        val audio = audioFile(videoId)
        return if (video.exists() && audio.exists()) video to audio else null
    }

    fun update(videoId: String, change: (DownloadRecord) -> DownloadRecord) {
        _items.update { list -> list.map { if (it.video.id == videoId) change(it) else it } }
        persist()
    }

    private fun upsert(record: DownloadRecord) {
        save(listOf(record) + _items.value.filterNot { it.video.id == record.video.id })
    }

    private fun save(list: List<DownloadRecord>) {
        _items.value = list
        persist()
    }

    private fun persist() = store.write(FILE, json.encodeToString(serializer, _items.value))

    private fun load(): List<DownloadRecord> =
        store.read(FILE)?.let { runCatching { json.decodeFromString(serializer, it) }.getOrNull() }
            ?.map { if (it.state == DownloadState.Downloading) it.copy(state = DownloadState.Queued) else it }
            ?: emptyList()

    private fun workName(videoId: String) = "download-$videoId"

    private companion object {
        const val FILE = "downloads.json"
    }
}
