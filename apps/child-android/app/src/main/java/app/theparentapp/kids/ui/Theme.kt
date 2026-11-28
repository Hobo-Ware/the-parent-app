package app.theparentapp.kids.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

private object Palette {
    val white = Color(0xFFFFFFFF)
    val black = Color(0xFF000000)
    val neutral50 = Color(0xFFF2F2F2)
    val neutral100 = Color(0xFFE5E5E5)
    val neutral400 = Color(0xFF909090)
    val neutral500 = Color(0xFF606060)
    val neutral700 = Color(0xFF3F3F3F)
    val neutral800 = Color(0xFF272727)
    val neutral900 = Color(0xFF0F0F0F)
    val neutral200 = Color(0xFFAAAAAA)
    val neutral50Ink = Color(0xFFF1F1F1)
    val red = Color(0xFFFF0033)
    val redDark = Color(0xFFCC0000)
    val blue = Color(0xFF065FD4)
    val blueLight = Color(0xFF3EA6FF)
    val overlay = Color(0xCC000000)
}

@Immutable
data class Tokens(
    val bg: Color,
    val surface: Color,
    val surface2: Color,
    val ink: Color,
    val inkSoft: Color,
    val line: Color,
    val accent: Color,
    val onAccent: Color,
    val link: Color,
    val mediaOverlay: Color,
    val onMedia: Color,
    val mediaBg: Color,
)

private val Light = Tokens(
    bg = Palette.white,
    surface = Palette.white,
    surface2 = Palette.neutral50,
    ink = Palette.neutral900,
    inkSoft = Palette.neutral500,
    line = Palette.neutral100,
    accent = Palette.red,
    onAccent = Palette.white,
    link = Palette.blue,
    mediaOverlay = Palette.overlay,
    onMedia = Palette.white,
    mediaBg = Palette.black,
)

private val Dark = Tokens(
    bg = Palette.neutral900,
    surface = Palette.neutral900,
    surface2 = Palette.neutral800,
    ink = Palette.neutral50Ink,
    inkSoft = Palette.neutral200,
    line = Palette.neutral700,
    accent = Palette.red,
    onAccent = Palette.white,
    link = Palette.blueLight,
    mediaOverlay = Palette.overlay,
    onMedia = Palette.white,
    mediaBg = Palette.black,
)

val LocalTokens = staticCompositionLocalOf { Light }

object Kids {
    val tokens: Tokens @Composable get() = LocalTokens.current
}

@Composable
fun KidsTheme(content: @Composable () -> Unit) {
    val dark = isSystemInDarkTheme()
    val tokens = if (dark) Dark else Light
    val scheme = if (dark) {
        darkColorScheme(
            primary = tokens.ink, onPrimary = tokens.bg, background = tokens.bg, onBackground = tokens.ink,
            surface = tokens.surface, onSurface = tokens.ink, surfaceVariant = tokens.surface2,
            onSurfaceVariant = tokens.inkSoft, outline = tokens.line, error = Palette.redDark,
            surfaceContainer = tokens.surface, secondaryContainer = tokens.surface2,
        )
    } else {
        lightColorScheme(
            primary = tokens.ink, onPrimary = tokens.bg, background = tokens.bg, onBackground = tokens.ink,
            surface = tokens.surface, onSurface = tokens.ink, surfaceVariant = tokens.surface2,
            onSurfaceVariant = tokens.inkSoft, outline = tokens.line, error = Palette.redDark,
            surfaceContainer = tokens.surface, secondaryContainer = tokens.surface2,
        )
    }
    CompositionLocalProvider(LocalTokens provides tokens) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}
