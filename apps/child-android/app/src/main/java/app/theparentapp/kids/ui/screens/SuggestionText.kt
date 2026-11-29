package app.theparentapp.kids.ui.screens

const val SUGGESTION_DEBOUNCE_MS = 150L

data class SuggestionParts(val typed: String, val completion: String)

fun suggestionDelayMs(query: String): Long? = if (query.isBlank()) null else SUGGESTION_DEBOUNCE_MS

fun splitSuggestion(typed: String, suggestion: String): SuggestionParts {
    val prefix = typed.trimStart()
    if (prefix.isEmpty() || !suggestion.startsWith(prefix, ignoreCase = true)) return SuggestionParts("", suggestion)
    return SuggestionParts(suggestion.take(prefix.length), suggestion.drop(prefix.length))
}

fun ghostText(typed: String, suggestions: List<String>): String {
    if (typed.isBlank()) return ""
    val top = suggestions.firstOrNull() ?: return ""
    if (!top.startsWith(typed, ignoreCase = true)) return ""
    return top.drop(typed.length)
}
