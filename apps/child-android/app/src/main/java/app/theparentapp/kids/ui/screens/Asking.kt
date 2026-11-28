package app.theparentapp.kids.ui.screens

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.size
import app.theparentapp.kids.sync.AccessRequest
import app.theparentapp.kids.sync.NewAccessRequest
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.PillButton
import kotlinx.coroutines.launch

fun requestStatusText(request: AccessRequest?): String? = when (request?.status) {
    null -> null
    "pending" -> "Waiting for a parent"
    "denied" -> "Not this time"
    else -> "Approved"
}

@Composable
fun AskButton(vm: AppViewModel, request: NewAccessRequest, askLabel: String, modifier: Modifier = Modifier) {
    val requests by vm.requests.collectAsState()
    val existing = requests.firstOrNull { it.target == request.target && it.refId == request.refId }
    val scope = rememberCoroutineScope()
    var sending by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    val t = Kids.tokens

    when {
        existing?.isPending == true -> PillButton(
            "Asked",
            onClick = {},
            enabled = false,
            modifier = modifier,
            icon = { Icon(Icons.Filled.Check, null, tint = t.inkSoft, modifier = Modifier.size(18.dp)) },
        )
        existing?.isDenied == true -> PillButton("Not this time", onClick = {}, enabled = false, modifier = modifier)
        existing != null -> PillButton("Approved", onClick = {}, enabled = false, modifier = modifier)
        else -> PillButton(
            label = when {
                sending -> "Asking..."
                failed -> "Try again"
                else -> askLabel
            },
            onClick = {
                if (sending) return@PillButton
                sending = true
                scope.launch {
                    failed = !vm.ask(request)
                    sending = false
                }
            },
            primary = true,
            modifier = modifier,
            icon = { Icon(Icons.Outlined.NotificationsActive, null, tint = t.bg, modifier = Modifier.size(18.dp)) },
        )
    }
}
