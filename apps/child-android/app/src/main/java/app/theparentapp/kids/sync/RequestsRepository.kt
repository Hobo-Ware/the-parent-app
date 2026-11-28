package app.theparentapp.kids.sync

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json

class RequestsRepository(
    private val store: LocalStore,
    private val api: SyncApi,
    private val whitelist: WhitelistRepository,
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(AccessRequest.serializer())

    private val _requests = MutableStateFlow(load())
    val requests: StateFlow<List<AccessRequest>> = _requests.asStateFlow()

    fun find(target: String, refId: String): AccessRequest? =
        _requests.value.firstOrNull { it.target == target && it.refId == refId }

    val hasPending: Boolean get() = _requests.value.any { it.isPending }

    suspend fun ask(request: NewAccessRequest): Result<AccessRequest> {
        val pairing = whitelist.pairing.value ?: return Result.failure(IllegalStateException("not paired"))
        return runCatching { api.createRequest(pairing, request) }.onSuccess { created ->
            save(listOf(created) + _requests.value.filterNot { it.id == created.id })
        }
    }

    suspend fun refresh() {
        val pairing = whitelist.pairing.value ?: return
        runCatching { api.listMyRequests(pairing) }.onSuccess(::save)
    }

    fun clear() {
        store.delete(FILE)
        _requests.value = emptyList()
    }

    private fun save(requests: List<AccessRequest>) {
        store.write(FILE, json.encodeToString(serializer, requests))
        _requests.value = requests
    }

    private fun load(): List<AccessRequest> =
        store.read(FILE)?.let { runCatching { json.decodeFromString(serializer, it) }.getOrNull() } ?: emptyList()

    private companion object {
        const val FILE = "requests.json"
    }
}
