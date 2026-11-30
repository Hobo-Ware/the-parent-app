package app.theparentapp.kids.sync

import android.util.Log
import app.theparentapp.kids.trust.BundleVerifier
import app.theparentapp.kids.trust.Pairing
import app.theparentapp.kids.trust.Whitelist
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.Json

enum class SyncStatus { Idle, Syncing, Offline, Unpaired }

class WhitelistRepository(
    private val store: LocalStore,
    private val api: SyncApi,
    private val deviceName: String,
) {
    private val json = Json { ignoreUnknownKeys = true }

    private val _pairing = MutableStateFlow(loadPairing())
    val pairing: StateFlow<Pairing?> = _pairing.asStateFlow()

    private val _whitelist = MutableStateFlow(loadWhitelist())
    val whitelist: StateFlow<Whitelist> = _whitelist.asStateFlow()

    private val _status = MutableStateFlow(SyncStatus.Idle)
    val status: StateFlow<SyncStatus> = _status.asStateFlow()

    fun pair(code: String): Boolean {
        val pairing = Pairing.decode(code) ?: return false
        store.write(PAIRING, json.encodeToString(Pairing.serializer(), pairing))
        store.delete(BUNDLE)
        store.delete(NAME_SENT)
        _whitelist.value = Whitelist.EMPTY
        _pairing.value = pairing
        return true
    }

    fun unpair() {
        store.delete(PAIRING)
        store.delete(BUNDLE)
        store.delete(NAME_SENT)
        _pairing.value = null
        _whitelist.value = Whitelist.EMPTY
    }

    suspend fun refresh() {
        val pairing = _pairing.value ?: return
        _status.value = SyncStatus.Syncing
        _status.value = try {
            when (val result = api.pullBundle(pairing)) {
                is PullResult.Bundle -> {
                    acceptIfVerifiedAndNotOlder(result.signedBundle.toString(), pairing)
                    SyncStatus.Idle
                }
                PullResult.NoBundle -> SyncStatus.Idle
                PullResult.Unpaired -> {
                    store.delete(BUNDLE)
                    _whitelist.value = Whitelist.EMPTY
                    SyncStatus.Unpaired
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "sync failed", e)
            SyncStatus.Offline
        }
        if (_status.value == SyncStatus.Idle) sendNameOnce(pairing)
    }

    private suspend fun sendNameOnce(pairing: Pairing) {
        if (deviceName.isBlank() || store.read(NAME_SENT) != null) return
        runCatching { api.sendDeviceName(pairing, deviceName) }
            .onSuccess { store.write(NAME_SENT, deviceName) }
            .onFailure { Log.w(TAG, "device name not sent", it) }
    }

    private fun acceptIfVerifiedAndNotOlder(raw: String, pairing: Pairing) {
        val verified = BundleVerifier.verify(raw, pairing.publicKey, pairing.familyId)
        if (verified == null) {
            Log.w(TAG, "rejected a bundle that failed verification")
            return
        }
        if (verified.issuedAtMs < _whitelist.value.issuedAtMs) return
        store.write(BUNDLE, raw)
        _whitelist.value = verified
    }

    private fun loadPairing(): Pairing? =
        store.read(PAIRING)?.let { runCatching { json.decodeFromString(Pairing.serializer(), it) }.getOrNull() }

    private fun loadWhitelist(): Whitelist {
        val pairing = loadPairing() ?: return Whitelist.EMPTY
        val raw = store.read(BUNDLE) ?: return Whitelist.EMPTY
        return BundleVerifier.verify(raw, pairing.publicKey, pairing.familyId) ?: Whitelist.EMPTY
    }

    private companion object {
        const val TAG = "KidsSync"
        const val PAIRING = "pairing.json"
        const val BUNDLE = "bundle.json"
        const val NAME_SENT = "device-name-sent.txt"
    }
}
