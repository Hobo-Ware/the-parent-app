package app.theparentapp.kids.sync

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class RequestsRepository(
    store: LocalStore,
    private val api: SyncApi,
    private val whitelist: WhitelistRepository,
) {
    private val file = JsonListFile(store, FILE, AccessRequest.serializer())

    private val _requests = MutableStateFlow(file.read())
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
        file.delete()
        _requests.value = emptyList()
    }

    private fun save(requests: List<AccessRequest>) {
        file.write(requests)
        _requests.value = requests
    }

    private companion object {
        const val FILE = "requests.json"
    }
}
