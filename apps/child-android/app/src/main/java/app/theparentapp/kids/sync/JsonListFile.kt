package app.theparentapp.kids.sync

import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json

class JsonListFile<T>(
    private val store: LocalStore,
    private val file: String,
    element: KSerializer<T>,
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val serializer = ListSerializer(element)

    fun read(): List<T> =
        store.read(file)?.let { runCatching { json.decodeFromString(serializer, it) }.getOrNull() } ?: emptyList()

    fun write(items: List<T>) = store.write(file, json.encodeToString(serializer, items))

    fun delete() = store.delete(file)
}
