package app.theparentapp.kids.ui.player

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.GenericShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronLeft
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids

private val BackShape = GenericShape { size, _ -> addOval(Rect(-size.width, 0f, size.width, size.height)) }
private val ForwardShape = GenericShape { size, _ -> addOval(Rect(0f, 0f, size.width * 2f, size.height)) }

@Composable
internal fun SeekRipple(side: SeekSide, seconds: Int, visible: Boolean, modifier: Modifier) {
    val t = Kids.tokens
    AnimatedVisibility(visible, modifier, enter = fadeIn(tween(120)), exit = fadeOut(tween(200))) {
        Box(
            Modifier.fillMaxSize().clip(if (side == SeekSide.Back) BackShape else ForwardShape).background(t.onMedia.copy(alpha = 0.2f)),
            contentAlignment = Alignment.Center,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Row {
                    repeat(3) { index ->
                        val step = if (side == SeekSide.Back) 2 - index else index
                        Icon(
                            if (side == SeekSide.Back) Icons.Filled.ChevronLeft else Icons.Filled.ChevronRight,
                            contentDescription = null,
                            tint = t.onMedia.copy(alpha = 0.4f + 0.3f * step),
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }
                Text("$seconds seconds", color = t.onMedia, fontSize = 13.sp)
            }
        }
    }
}
