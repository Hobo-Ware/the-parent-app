package app.theparentapp.kids.youtube

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

data class StreamFormat(
    val itag: Int,
    val url: String,
    val mimeType: String,
    val width: Int,
    val height: Int,
    val bitrate: Long,
    val contentLength: Long?,
    val isDefaultAudioTrack: Boolean,
) {
    val isAudio get() = mimeType.startsWith("audio/")
    val isMp4 get() = mimeType.startsWith("video/mp4") || mimeType.startsWith("audio/mp4")
    val isAvc get() = mimeType.contains("avc1")
}

data class PlayerInfo(
    val videoId: String,
    val channelId: String?,
    val title: String,
    val author: String,
    val description: String,
    val durationSec: Long,
    val viewCount: Long,
    val isLive: Boolean,
    val thumbnailUrl: String?,
    val formats: List<StreamFormat>,
    val hlsUrl: String?,
)

class PlaybackUnavailableException(reason: String) : IOException(reason)

// The extractor's visionOS client gets "not available" for made-for-kids videos; this one serves them.
// https://github.com/yt-dlp/yt-dlp/pull/17866
class PlayerClient(private val http: OkHttpClient) {
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun fetch(videoId: String): PlayerInfo = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            putJsonObject("context") {
                putJsonObject("client") {
                    put("clientName", CLIENT_NAME)
                    put("clientVersion", CLIENT_VERSION)
                    put("deviceMake", "Apple")
                    put("deviceModel", DEVICE_MODEL)
                    put("osName", "iPhone")
                    put("osVersion", OS_VERSION)
                    put("hl", "en")
                    put("gl", "US")
                }
            }
            put("videoId", videoId)
            put("contentCheckOk", true)
            put("racyCheckOk", true)
        }
        val request = Request.Builder()
            .url(PLAYER_URL)
            .header("User-Agent", USER_AGENT)
            .header("X-YouTube-Client-Name", CLIENT_ID)
            .header("X-YouTube-Client-Version", CLIENT_VERSION)
            .post(body.toString().toRequestBody("application/json".toMediaType()))
            .build()
        val text = http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IOException("player request failed: ${response.code}")
            response.body.string()
        }
        parse(videoId, json.parseToJsonElement(text).jsonObject)
    }

    private fun parse(videoId: String, root: JsonObject): PlayerInfo {
        val playability = root["playabilityStatus"]?.jsonObject
        val status = playability?.string("status")
        if (status != "OK") throw PlaybackUnavailableException("$status: ${playability?.string("reason")}")
        val details = root["videoDetails"]?.jsonObject ?: throw IOException("no video details")
        if (details.string("videoId") != videoId) throw IOException("player answered for another video")
        val streaming = root["streamingData"]?.jsonObject
        return PlayerInfo(
            videoId = videoId,
            channelId = details.string("channelId"),
            title = details.string("title").orEmpty(),
            author = details.string("author").orEmpty(),
            description = details.string("shortDescription").orEmpty(),
            durationSec = details.string("lengthSeconds")?.toLongOrNull() ?: 0,
            viewCount = details.string("viewCount")?.toLongOrNull() ?: -1,
            isLive = details.bool("isLiveContent") == true || details.bool("isLive") == true,
            thumbnailUrl = details["thumbnail"]?.jsonObject?.get("thumbnails")?.jsonArray
                ?.lastOrNull()?.jsonObject?.string("url"),
            formats = (streaming?.get("adaptiveFormats") as? JsonArray).orEmpty().mapNotNull { format(it.jsonObject) },
            hlsUrl = streaming?.string("hlsManifestUrl"),
        )
    }

    private fun format(item: JsonObject): StreamFormat? {
        val url = item.string("url") ?: return null
        return StreamFormat(
            itag = item["itag"]?.jsonPrimitive?.intOrNull ?: return null,
            url = url,
            mimeType = item.string("mimeType").orEmpty(),
            width = item["width"]?.jsonPrimitive?.intOrNull ?: 0,
            height = item["height"]?.jsonPrimitive?.intOrNull ?: 0,
            bitrate = item["bitrate"]?.jsonPrimitive?.longOrNull ?: 0,
            contentLength = item.string("contentLength")?.toLongOrNull(),
            isDefaultAudioTrack = item["audioTrack"]?.jsonObject?.bool("audioIsDefault") ?: true,
        )
    }

    private fun JsonObject.string(key: String) = this[key]?.jsonPrimitive?.contentOrNull
    private fun JsonObject.bool(key: String) = this[key]?.jsonPrimitive?.booleanOrNull

    private companion object {
        const val PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false"
        const val CLIENT_NAME = "IOS_PRODUCER"
        const val CLIENT_ID = "92"
        const val CLIENT_VERSION = "0.147.945"
        const val DEVICE_MODEL = "iPhone16,2"
        const val OS_VERSION = "18.3.2.22D82"
        const val USER_AGENT = "com.google.ios.youtubeproducer/$CLIENT_VERSION ($DEVICE_MODEL; U; CPU iOS 18_3_2 like Mac OS X;)"
    }
}
