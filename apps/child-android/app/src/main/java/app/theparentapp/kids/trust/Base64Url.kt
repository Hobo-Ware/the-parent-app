package app.theparentapp.kids.trust

import java.util.Base64

object Base64Url {
    fun decode(value: String): ByteArray? = try {
        Base64.getUrlDecoder().decode(value.trim().trimEnd('='))
    } catch (_: IllegalArgumentException) {
        null
    }
}
