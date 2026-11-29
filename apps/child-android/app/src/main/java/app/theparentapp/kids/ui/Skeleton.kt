package app.theparentapp.kids.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Composable
fun SkeletonBlock(modifier: Modifier, shape: Shape = RoundedCornerShape(4.dp)) {
    Box(modifier.clip(shape).background(Kids.tokens.surface2))
}

@Composable
fun VideoCardSkeleton() {
    Column(Modifier.fillMaxWidth().padding(bottom = 20.dp)) {
        SkeletonBlock(Modifier.fillMaxWidth().aspectRatio(16f / 9f), RectangleShape)
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, top = 12.dp, end = 12.dp)) {
            SkeletonBlock(Modifier.size(36.dp), CircleShape)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f).height(63.dp)) {
                SkeletonBlock(Modifier.fillMaxWidth(0.92f).height(14.dp))
                Spacer(Modifier.height(8.dp))
                SkeletonBlock(Modifier.fillMaxWidth(0.7f).height(14.dp))
                Spacer(Modifier.height(13.dp))
                SkeletonBlock(Modifier.fillMaxWidth(0.45f).height(10.dp))
            }
        }
    }
}

@Composable
fun VideoRowSkeleton(thumbWidth: Dp = 120.dp) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
        SkeletonBlock(Modifier.width(thumbWidth).aspectRatio(16f / 9f), RoundedCornerShape(8.dp))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            SkeletonBlock(Modifier.fillMaxWidth(0.9f).height(14.dp))
            Spacer(Modifier.height(8.dp))
            SkeletonBlock(Modifier.fillMaxWidth(0.6f).height(14.dp))
            Spacer(Modifier.height(10.dp))
            SkeletonBlock(Modifier.fillMaxWidth(0.4f).height(10.dp))
        }
    }
}

fun LazyListScope.videoCardSkeletons(count: Int = 3) {
    items(count) { VideoCardSkeleton() }
}

fun LazyListScope.videoRowSkeletons(count: Int = 6) {
    items(count) { VideoRowSkeleton() }
}
