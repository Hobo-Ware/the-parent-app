package app.theparentapp.kids.ui.player

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.theparentapp.kids.ui.Kids
import app.theparentapp.kids.youtube.VideoSummary
import coil3.compose.AsyncImage
import androidx.compose.ui.graphics.Color

@Composable
internal fun PlayerEndCard(upNext: VideoSummary, onCancel: () -> Unit, onPlayNext: () -> Unit, modifier: Modifier) {
    val t = Kids.tokens
    val progress = remember(upNext.id) { Animatable(0f) }
    var fired by remember(upNext.id) { mutableStateOf(false) }
    val currentPlayNext by rememberUpdatedState(onPlayNext)
    val playNow = {
        if (!fired) {
            fired = true
            currentPlayNext()
        }
    }
    LaunchedEffect(upNext.id) {
        progress.animateTo(1f, tween(END_COUNTDOWN_SECONDS * 1000, easing = LinearEasing))
        playNow()
    }

    Box(modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.85f)), contentAlignment = Alignment.Center) {
        Column(Modifier.padding(horizontal = 16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("Up next", color = t.onMedia.copy(alpha = 0.7f), fontSize = 13.sp)
            Spacer(Modifier.size(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                AsyncImage(
                    model = upNext.thumbnailUrl,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.width(112.dp).aspectRatio(16f / 9f).clip(RoundedCornerShape(6.dp)),
                )
                Spacer(Modifier.width(12.dp))
                Text(
                    upNext.title,
                    color = t.onMedia,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.width(180.dp),
                )
            }
            Spacer(Modifier.size(8.dp))
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                val secondsLeft = countdownSecondsLeft(progress.value)
                Box(
                    Modifier.size(44.dp).semantics { contentDescription = "Playing the next video in $secondsLeft seconds" },
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(
                        progress = { progress.value },
                        color = t.onMedia,
                        trackColor = t.onMedia.copy(alpha = 0.3f),
                        strokeWidth = 3.dp,
                        modifier = Modifier.fillMaxSize(),
                    )
                    Text(secondsLeft.toString(), color = t.onMedia, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                }
                TextButton(onClick = onCancel, modifier = Modifier.heightIn(min = 48.dp), colors = ButtonDefaults.textButtonColors(contentColor = t.onMedia)) {
                    Text("Cancel")
                }
                Button(
                    onClick = { playNow() },
                    modifier = Modifier.heightIn(min = 48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = t.onMedia, contentColor = t.mediaBg),
                ) {
                    Text("Play now")
                }
            }
        }
    }
}
