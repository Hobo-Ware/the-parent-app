package app.theparentapp.kids.sync

import app.theparentapp.kids.trust.Pairing
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

sealed interface PullResult {
    data class Bundle(val signedBundle: JsonObject) : PullResult
    data object NoBundle : PullResult
    data object Unpaired : PullResult
}

class SyncApi(private val client: OkHttpClient) {
    private val json = Json { ignoreUnknownKeys = true }
    private val jsonType = "application/json".toMediaType()

    suspend fun pullBundle(pairing: Pairing): PullResult = withContext(Dispatchers.IO) {
        val request = authorized(pairing, "bundle").get().build()
        client.newCall(request).execute().use { response ->
            if (response.code == 403 || response.code == 404) return@use PullResult.Unpaired
            if (!response.isSuccessful) throw IOException("pull failed: ${response.code}")
            val body = json.parseToJsonElement(response.body.string()) as? JsonObject
                ?: throw IOException("pull returned no object")
            when (val signed = body["signedBundle"]) {
                null, JsonNull -> PullResult.NoBundle
                is JsonObject -> PullResult.Bundle(signed)
                else -> throw IOException("pull returned a malformed bundle")
            }
        }
    }

    suspend fun createRequest(pairing: Pairing, request: NewAccessRequest): AccessRequest = withContext(Dispatchers.IO) {
        val body = json.encodeToString(NewAccessRequest.serializer(), request).toRequestBody(jsonType)
        client.newCall(authorized(pairing, "requests").post(body).build()).execute().use { response ->
            if (!response.isSuccessful) throw IOException("request failed: ${response.code}")
            json.decodeFromString(RequestEnvelope.serializer(), response.body.string()).request
        }
    }

    suspend fun listMyRequests(pairing: Pairing): List<AccessRequest> = withContext(Dispatchers.IO) {
        client.newCall(authorized(pairing, "my-requests").get().build()).execute().use { response ->
            if (!response.isSuccessful) throw IOException("list failed: ${response.code}")
            json.decodeFromString(RequestList.serializer(), response.body.string()).requests
        }
    }

    suspend fun sendWatchTime(pairing: Pairing, entries: List<WatchTimeEntry>) = withContext(Dispatchers.IO) {
        val body = json.encodeToString(WatchTimeUpload.serializer(), WatchTimeUpload(entries)).toRequestBody(jsonType)
        client.newCall(authorized(pairing, "watch-time").post(body).build()).execute().use { response ->
            if (!response.isSuccessful) throw IOException("watch time failed: ${response.code}")
        }
    }

    suspend fun sendDeviceName(pairing: Pairing, name: String) = withContext(Dispatchers.IO) {
        val body = json.encodeToString(DeviceName.serializer(), DeviceName(name)).toRequestBody(jsonType)
        client.newCall(authorized(pairing, "device-name").put(body).build()).execute().use { response ->
            if (!response.isSuccessful) throw IOException("device name failed: ${response.code}")
        }
    }

    private fun authorized(pairing: Pairing, path: String): Request.Builder =
        Request.Builder()
            .url("${pairing.syncEndpoint.trimEnd('/')}/families/${pairing.familyId}/$path")
            .header("Authorization", "Bearer ${pairing.deviceToken}")

    @Serializable
    private data class DeviceName(val name: String)

    @Serializable
    private data class RequestEnvelope(val request: AccessRequest)

    @Serializable
    private data class RequestList(val requests: List<AccessRequest>)

    @Serializable
    private data class WatchTimeUpload(val entries: List<WatchTimeEntry>)
}
