package app.theparentapp.kids.ui.player

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.platform.LocalView
import androidx.media3.common.Player

@Composable
fun KeepScreenOnWhilePlaying(player: Player) {
    val flags = rememberPlayerFlags(player)
    val view = LocalView.current
    val awake = flags.isPlaying || (flags.isBuffering && player.playWhenReady)
    DisposableEffect(view, awake) {
        view.keepScreenOn = awake
        onDispose { view.keepScreenOn = false }
    }
}
