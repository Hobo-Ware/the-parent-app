package app.theparentapp.kids.ui.player

import kotlin.math.abs

object PlaybackSpeeds {
    val options: List<Float> = listOf(0.25f, 0.5f, 0.75f, 1f, 1.25f, 1.5f, 1.75f, 2f)

    fun matches(a: Float, b: Float): Boolean = abs(a - b) < 0.001f

    fun isNormal(speed: Float): Boolean = matches(speed, 1f)

    fun label(speed: Float): String = if (isNormal(speed)) "Normal" else speed.toString().removeSuffix(".0") + "x"
}
