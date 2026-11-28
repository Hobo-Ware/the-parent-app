package app.theparentapp.kids.trust

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BundleVerifierTest {
    private val vectors: JsonObject = Json.parseToJsonElement(
        checkNotNull(javaClass.classLoader?.getResource("bundle-vectors.json")).readText(),
    ) as JsonObject

    private fun vector(name: String): String = vectors.getValue(name).jsonPrimitive.content
    private val familyId = vector("familyId")
    private val publicKey = vector("publicKey")

    @Test
    fun `should accept a bundle signed by the TypeScript core`() {
        val whitelist = BundleVerifier.verify(vector("valid"), publicKey, familyId)
        assertNotNull(whitelist)
        whitelist ?: return
        assertEquals(listOf("jNQXAC9IVRw"), whitelist.videos.map { it.refId })
        assertEquals(listOf("UC4QobU6STFB0P71PMvOGN5A"), whitelist.channels.map { it.refId })
        assertEquals(listOf("PLabc_DEF-123"), whitelist.playlists.map { it.refId })
        assertTrue(whitelist.isVideoApproved("jNQXAC9IVRw"))
    }

    @Test
    fun `should ignore unknown keys the way the core schema strips them`() {
        assertNotNull(BundleVerifier.verify(vector("validWithUnknownKeys"), publicKey, familyId))
    }

    @Test
    fun `should reject a bundle with an entry added after signing`() {
        assertNull(BundleVerifier.verify(vector("tampered"), publicKey, familyId))
    }

    @Test
    fun `should reject a bundle checked against another family key`() {
        assertNull(BundleVerifier.verify(vector("valid"), vector("otherPublicKey"), familyId))
    }

    @Test
    fun `should reject a bundle for another family`() {
        assertNull(BundleVerifier.verify(vector("valid"), publicKey, "someone-else"))
    }

    @Test
    fun `should turn an empty signed whitelist into nothing playable`() {
        val whitelist = BundleVerifier.verify(vector("empty"), publicKey, familyId)
        assertTrue(whitelist?.isEmpty == true)
        assertTrue(whitelist?.isVideoApproved("jNQXAC9IVRw") == false)
    }

    @Test
    fun `should reject garbage`() {
        assertNull(BundleVerifier.verify("not json", publicKey, familyId))
        assertNull(BundleVerifier.verify("{}", publicKey, familyId))
        assertNull(BundleVerifier.verify(vector("valid"), "short", familyId))
    }

    @Test
    fun `should decode a pairing code made by the core`() {
        val pairing = Pairing.decode(vector("pairingCode"))
        assertEquals(familyId, pairing?.familyId)
        assertEquals("https://sync.example.com", pairing?.syncEndpoint)
        assertEquals(publicKey, pairing?.publicKey)
        assertNull(Pairing.decode("garbage!!"))
    }
}
