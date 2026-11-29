package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.NorthWest
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids

@Composable
fun SuggestionList(typed: String, suggestions: List<String>, onSearch: (String) -> Unit, onFill: (String) -> Unit) {
    LazyColumn(Modifier.fillMaxSize()) {
        items(suggestions, key = { it }) { suggestion -> SuggestionRow(typed, suggestion, onSearch, onFill) }
    }
}

@Composable
private fun SuggestionRow(typed: String, suggestion: String, onSearch: (String) -> Unit, onFill: (String) -> Unit) {
    val t = Kids.tokens
    val parts = remember(typed, suggestion) { splitSuggestion(typed, suggestion) }
    Row(
        Modifier.fillMaxWidth().height(56.dp).clickable { onSearch(suggestion) }.padding(start = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Outlined.Search, contentDescription = null, tint = t.ink, modifier = Modifier.size(24.dp))
        Spacer(Modifier.width(16.dp))
        Text(
            buildAnnotatedString {
                append(parts.typed)
                withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(parts.completion) }
            },
            color = t.ink,
            fontSize = 16.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Box(Modifier.size(56.dp).clickable { onFill(suggestion) }, contentAlignment = Alignment.Center) {
            Icon(Icons.Outlined.NorthWest, contentDescription = "Use $suggestion in the search box", tint = t.inkSoft, modifier = Modifier.size(22.dp))
        }
    }
}
