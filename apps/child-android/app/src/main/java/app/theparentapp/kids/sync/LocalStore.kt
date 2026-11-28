package app.theparentapp.kids.sync

import android.content.Context
import java.io.File

class LocalStore(context: Context) {
    private val dir = File(context.filesDir, "state").apply { mkdirs() }

    fun read(name: String): String? = File(dir, name).takeIf { it.exists() }?.readText()

    fun write(name: String, value: String) {
        val tmp = File(dir, "$name.tmp")
        tmp.writeText(value)
        tmp.renameTo(File(dir, name))
    }

    fun delete(name: String) {
        File(dir, name).delete()
    }
}
