package app.theparentapp.kids.ui.player

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.media3.common.Player

data class PlayerFlags(val isPlaying: Boolean, val isBuffering: Boolean)

private fun Player.flags() = PlayerFlags(isPlaying, playbackState == Player.STATE_BUFFERING)

@Composable
fun rememberPlayerFlags(player: Player): PlayerFlags {
    var flags by remember(player) { mutableStateOf(player.flags()) }
    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onEvents(player: Player, events: Player.Events) {
                flags = player.flags()
            }
        }
        flags = player.flags()
        player.addListener(listener)
        onDispose { player.removeListener(listener) }
    }
    return flags
}
