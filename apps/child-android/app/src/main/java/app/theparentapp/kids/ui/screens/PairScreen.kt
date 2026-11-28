package app.theparentapp.kids.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.activity.compose.rememberLauncherForActivityResult
import app.theparentapp.kids.ui.AppViewModel
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.ui.KidsLogo
import app.theparentapp.kids.ui.PillButton
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions

@Composable
fun PairScreen(vm: AppViewModel) {
    val t = Kids.tokens
    var code by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }

    fun tryPair(value: String) {
        error = if (vm.pair(value.trim())) null else "That code didn't work. Ask a parent for a new one."
    }

    val scanner = rememberLauncherForActivityResult(ScanContract()) { result ->
        result.contents?.let(::tryPair)
    }

    Column(
        Modifier.fillMaxSize().background(t.bg).systemBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Spacer(Modifier.height(48.dp))
        KidsLogo()
        Spacer(Modifier.height(32.dp))
        Text("Let's get set up", color = t.ink, fontSize = 26.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(10.dp))
        Text(
            "Ask a parent to open the parent website, go to Pair, and show you the code.",
            color = t.inkSoft,
            fontSize = 15.sp,
            lineHeight = 21.sp,
            textAlign = TextAlign.Center,
        )
        Spacer(Modifier.height(28.dp))
        PillButton(
            "Scan the code",
            onClick = {
                scanner.launch(
                    ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setBeepEnabled(false).setOrientationLocked(false).setPrompt("Point at the code on the parent's screen"),
                )
            },
            primary = true,
            modifier = Modifier.fillMaxWidth(),
            icon = { Icon(Icons.Outlined.QrCodeScanner, null, tint = t.bg, modifier = Modifier.size(20.dp)) },
        )
        Spacer(Modifier.height(28.dp))
        Text("or paste the code", color = t.inkSoft, fontSize = 13.sp)
        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = code,
            onValueChange = { code = it; error = null },
            placeholder = { Text("Pairing code") },
            singleLine = true,
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = t.ink, cursorColor = t.accent),
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(12.dp))
        PillButton("Pair", onClick = { tryPair(code) }, enabled = code.isNotBlank(), modifier = Modifier.fillMaxWidth())
        error?.let {
            Spacer(Modifier.height(12.dp))
            Text(it, color = t.accent, fontSize = 14.sp, textAlign = TextAlign.Center)
        }
    }
}
