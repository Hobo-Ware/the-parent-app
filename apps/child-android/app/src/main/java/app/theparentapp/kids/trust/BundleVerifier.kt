package app.theparentapp.kids.trust

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import org.bouncycastle.math.ec.rfc8032.Ed25519

/** Port of verifyBundle in packages/core/src/bundle.ts: Zod strips unknown keys before verifying, so only schema fields are canonicalised. */
object BundleVerifier {
    private const val BUNDLE_VERSION = 1L
    private val json = Json { ignoreUnknownKeys = true }

    fun verify(signedBundleJson: String, publicKey: String, familyId: String): Whitelist? {
        val signed = runCatching { json.parseToJsonElement(signedBundleJson) }.getOrNull() as? JsonObject
            ?: return null
        return verify(signed, publicKey, familyId)
    }

    fun verify(signed: JsonObject, publicKey: String, familyId: String): Whitelist? {
        val bundle = signed["bundle"] as? JsonObject ?: return null
        val signature = (signed["signature"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: return null
        val canonical = canonicalBundle(bundle) ?: return null
        if (canonical.familyId != familyId) return null

        val key = Base64Url.decode(publicKey)?.takeIf { it.size == Ed25519.PUBLIC_KEY_SIZE } ?: return null
        val sig = Base64Url.decode(signature)?.takeIf { it.size == Ed25519.SIGNATURE_SIZE } ?: return null
        val message = CanonicalJson.encode(canonical.element).encodeToByteArray()
        val ok = runCatching { Ed25519.verify(sig, 0, key, 0, message, 0, message.size) }.getOrDefault(false)
        if (!ok) return null

        return canonical.whitelist
    }

    private class Canonical(val element: JsonObject, val familyId: String, val whitelist: Whitelist)

    private fun canonicalBundle(bundle: JsonObject): Canonical? {
        val version = bundle.integer("version") ?: return null
        if (version != BUNDLE_VERSION) return null
        val familyId = bundle.text("familyId")?.takeIf { it.isNotEmpty() } ?: return null
        val issuedAtMs = bundle.integer("issuedAtMs") ?: return null
        val rawEntries = bundle["entries"] as? JsonArray ?: return null

        val entries = rawEntries.map { (it as? JsonObject)?.let(::canonicalEntry) ?: return null }

        val element = JsonObject(
            mapOf(
                "version" to bundle.getValue("version"),
                "familyId" to bundle.getValue("familyId"),
                "issuedAtMs" to bundle.getValue("issuedAtMs"),
                "entries" to JsonArray(entries.map { it.first }),
            ),
        )
        val youtube = entries.mapNotNull { it.second }
        val whitelist = Whitelist(
            issuedAtMs = issuedAtMs,
            videos = youtube.filter { it.target == "video" }.map { it.item },
            channels = youtube.filter { it.target == "channel" }.map { it.item },
            playlists = youtube.filter { it.target == "playlist" }.map { it.item },
        )
        return Canonical(element, familyId, whitelist)
    }

    private class YouTubeEntry(val target: String, val item: ApprovedItem)

    private val kindFields = mapOf(
        "youtube" to listOf("target", "refId"),
        "website" to listOf("urlPattern"),
        "app" to listOf("packageId"),
        "contact" to listOf("contactId"),
        "domain" to listOf("domain"),
    )
    private val youtubeTargets = setOf("channel", "playlist", "video")

    private fun canonicalEntry(entry: JsonObject): Pair<JsonObject, YouTubeEntry?>? {
        val kind = entry.text("kind") ?: return null
        val fields = kindFields[kind] ?: return null
        val title = entry.text("title")?.takeIf { it.isNotEmpty() } ?: return null
        val addedAtMs = entry.integer("addedAtMs") ?: return null
        entry.text("addedBy")?.takeIf { it.isNotEmpty() } ?: return null
        if (fields.any { entry.text(it).isNullOrEmpty() }) return null

        val keys = listOf("kind", "title", "addedAtMs", "addedBy") + fields
        val element = JsonObject(keys.associateWith { entry.getValue(it) })

        if (kind != "youtube") return element to null
        val target = entry.text("target")?.takeIf { it in youtubeTargets } ?: return null
        val refId = entry.text("refId") ?: return null
        return element to YouTubeEntry(target, ApprovedItem(refId, title, addedAtMs))
    }

    private fun JsonObject.text(key: String): String? =
        (this[key] as? JsonPrimitive)?.takeIf { it.isString }?.contentOrNull

    private val nonNegativeInteger = Regex("^(0|[1-9][0-9]*)$")

    private fun JsonObject.integer(key: String): Long? {
        val value = this[key] as? JsonPrimitive ?: return null
        if (value.isString) return null
        return value.content.takeIf { nonNegativeInteger.matches(it) }?.toLongOrNull()
    }
}
