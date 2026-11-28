package app.theparentapp.kids.sync

import kotlinx.serialization.Serializable

/** Mirrors AccessRequest in packages/sync-protocol. */
@Serializable
data class AccessRequest(
    val id: String,
    val target: String,
    val refId: String,
    val title: String,
    val channelTitle: String? = null,
    val thumbnailUrl: String? = null,
    val status: String,
    val createdAtMs: Long,
    val decidedAtMs: Long? = null,
) {
    val isPending: Boolean get() = status == "pending"
    val isDenied: Boolean get() = status == "denied"
}

@Serializable
data class NewAccessRequest(
    val target: String,
    val refId: String,
    val title: String,
    val channelTitle: String? = null,
    val thumbnailUrl: String? = null,
)
