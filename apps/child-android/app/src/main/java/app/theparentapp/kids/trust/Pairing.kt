package app.theparentapp.kids.trust

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Mirrors PairingPayloadSchema in packages/core/src/pairing.ts. */
@Serializable
data class Pairing(
    val familyId: String,
    val deviceToken: String,
    val syncEndpoint: String,
    val publicKey: String,
) {
    companion object {
        private val json = Json { ignoreUnknownKeys = true }

        fun decode(code: String): Pairing? {
            val bytes = Base64Url.decode(code) ?: return null
            val parsed = runCatching { json.decodeFromString(serializer(), bytes.decodeToString()) }.getOrNull()
                ?: return null
            return parsed.takeIf { it.isValid() }
        }
    }

    private fun isValid(): Boolean =
        familyId.isNotBlank() &&
            deviceToken.isNotBlank() &&
            publicKey.isNotBlank() &&
            (syncEndpoint.startsWith("https://") || syncEndpoint.startsWith("http://"))
}
