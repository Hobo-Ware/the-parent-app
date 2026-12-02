package app.theparentapp.kids.sync

import java.time.LocalDate

class WatchTimeRepository(
    store: LocalStore,
    private val api: SyncApi,
    private val whitelist: WhitelistRepository,
    private val nowMs: () -> Long = System::currentTimeMillis,
    private val today: () -> LocalDate = LocalDate::now,
) {
    private val file = JsonListFile(store, FILE, WatchTimeEntry.serializer())
    private var pending: List<WatchTimeEntry> = file.read()
    private var lastUploadMs = 0L

    fun add(channelId: String, channelTitle: String, playedMs: Long) {
        val next = WatchTime.add(pending, today(), channelId, channelTitle, (playedMs / 1000).toInt())
        if (next != pending) save(next)
    }

    suspend fun uploadIfDue() {
        if (nowMs() - lastUploadMs >= UPLOAD_EVERY_MS) upload()
    }

    suspend fun upload() {
        val pairing = whitelist.pairing.value ?: return
        val batch = pending.take(WatchTime.MAX_UPLOAD)
        if (batch.isEmpty()) return
        lastUploadMs = nowMs()
        runCatching { api.sendWatchTime(pairing, batch) }.onSuccess { save(WatchTime.subtract(pending, batch)) }
    }

    fun clear() {
        file.delete()
        pending = emptyList()
    }

    private fun save(next: List<WatchTimeEntry>) {
        pending = next
        file.write(next)
    }

    private companion object {
        const val FILE = "watch-time.json"
        const val UPLOAD_EVERY_MS = 10 * 60_000L
    }
}
