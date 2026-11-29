package app.theparentapp.kids.ui.player

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids

private enum class SettingsPage { Main, Quality, Speed }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun PlayerSettingsSheet(
    qualityOptions: List<QualityOption>,
    quality: Int?,
    speed: Float,
    onQuality: (Int?) -> Unit,
    onSpeed: (Float) -> Unit,
    onDismiss: () -> Unit,
) {
    val t = Kids.tokens
    var page by remember { mutableStateOf(SettingsPage.Main) }
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = t.surface,
        contentColor = t.ink,
    ) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(bottom = 16.dp)) {
            when (page) {
                SettingsPage.Main -> {
                    if (qualityOptions.size > 1) {
                        SettingsRow("Quality", selectedQualityLabel(qualityOptions, quality)) { page = SettingsPage.Quality }
                    }
                    SettingsRow("Playback speed", PlaybackSpeeds.label(speed)) { page = SettingsPage.Speed }
                }
                SettingsPage.Quality -> {
                    SubPageHeader("Quality") { page = SettingsPage.Main }
                    qualityOptions.forEach { option ->
                        OptionRow(option.label, option.height == quality) {
                            onQuality(option.height)
                            onDismiss()
                        }
                    }
                }
                SettingsPage.Speed -> {
                    SubPageHeader("Playback speed") { page = SettingsPage.Main }
                    PlaybackSpeeds.options.forEach { option ->
                        OptionRow(PlaybackSpeeds.label(option), PlaybackSpeeds.matches(speed, option)) {
                            onSpeed(option)
                            onDismiss()
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsRow(label: String, value: String, onClick: () -> Unit) {
    val t = Kids.tokens
    Row(
        Modifier.fillMaxWidth().heightIn(min = 56.dp).clickable(onClick = onClick).padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = t.ink, fontSize = 16.sp, modifier = Modifier.weight(1f))
        Text(value, color = t.inkSoft, fontSize = 14.sp)
        Spacer(Modifier.size(4.dp))
        Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = t.inkSoft)
    }
}

@Composable
private fun SubPageHeader(title: String, onBack: () -> Unit) {
    val t = Kids.tokens
    Row(
        Modifier.fillMaxWidth().heightIn(min = 56.dp).clickable(onClick = onBack).padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(Icons.Filled.ChevronLeft, contentDescription = "Back to settings", tint = t.ink)
        Text(title, color = t.ink, fontSize = 16.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun OptionRow(label: String, selected: Boolean, onClick: () -> Unit) {
    val t = Kids.tokens
    Row(
        Modifier.fillMaxWidth().heightIn(min = 52.dp).clickable(onClick = onClick).padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = t.ink, fontSize = 16.sp, modifier = Modifier.weight(1f))
        if (selected) Icon(Icons.Filled.Check, contentDescription = "Selected", tint = t.ink)
    }
}
