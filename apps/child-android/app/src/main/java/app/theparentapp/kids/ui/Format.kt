package app.theparentapp.kids.ui

import java.util.Locale

object Format {
    fun duration(seconds: Long): String {
        if (seconds <= 0) return ""
        val h = seconds / 3600
        val m = (seconds % 3600) / 60
        val s = seconds % 60
        return if (h > 0) String.format(Locale.US, "%d:%02d:%02d", h, m, s) else String.format(Locale.US, "%d:%02d", m, s)
    }

    fun compact(count: Long): String = when {
        count < 0 -> ""
        count < 1_000 -> count.toString()
        count < 10_000 -> trim(count / 1_000.0) + "K"
        count < 1_000_000 -> (count / 1_000).toString() + "K"
        count < 10_000_000 -> trim(count / 1_000_000.0) + "M"
        count < 1_000_000_000 -> (count / 1_000_000).toString() + "M"
        else -> trim(count / 1_000_000_000.0) + "B"
    }

    fun views(count: Long): String? = if (count < 0) null else "${compact(count)} views"

    fun subscribers(count: Long): String? = if (count < 0) null else "${compact(count)} subscribers"

    fun meta(vararg parts: String?): String = parts.filterNot { it.isNullOrBlank() }.joinToString(" · ")

    private fun trim(value: Double): String {
        val text = String.format(Locale.US, "%.1f", value)
        return if (text.endsWith(".0")) text.dropLast(2) else text
    }
}
