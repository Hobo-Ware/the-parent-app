package app.theparentapp.kids.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.platform.LocalDensity

fun nextBarOffset(current: Float, consumedY: Float, barHeight: Float, listTopScroll: Float?): Float {
    val moved = (current + consumedY).coerceIn(-barHeight, 0f)
    return if (listTopScroll == null) moved else maxOf(moved, -listTopScroll)
}

@Composable
fun CollapsingTopBar(listState: LazyListState, header: @Composable () -> Unit, content: @Composable (PaddingValues) -> Unit) {
    val t = Kids.tokens
    val density = LocalDensity.current
    var offsetPx by remember { mutableFloatStateOf(0f) }
    val heightPx = remember { floatArrayOf(0f) }
    val connection = remember(listState) {
        object : NestedScrollConnection {
            override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                val atTop = listState.firstVisibleItemIndex == 0
                val topScroll = if (atTop) listState.firstVisibleItemScrollOffset.toFloat() else null
                offsetPx = nextBarOffset(offsetPx, consumed.y, heightPx[0], topScroll)
                return Offset.Zero
            }
        }
    }
    LaunchedEffect(listState) {
        snapshotFlow { listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset == 0 }
            .collect { atRest -> if (atRest) offsetPx = 0f }
    }
    SubcomposeLayout(Modifier.fillMaxSize().clipToBounds().nestedScroll(connection)) { constraints ->
        val loose = constraints.copy(minWidth = 0, minHeight = 0)
        val headerPlaceables = subcompose("header") { Box(Modifier.background(t.bg)) { header() } }.map { it.measure(loose) }
        val headerHeight = headerPlaceables.maxOfOrNull { it.height } ?: 0
        heightPx[0] = headerHeight.toFloat()
        val padding = PaddingValues(top = with(density) { headerHeight.toDp() })
        val bodyPlaceables = subcompose("body") { content(padding) }.map { it.measure(constraints) }
        layout(constraints.maxWidth, constraints.maxHeight) {
            bodyPlaceables.forEach { it.place(0, 0) }
            headerPlaceables.forEach { it.placeWithLayer(0, 0) { translationY = offsetPx } }
        }
    }
}
