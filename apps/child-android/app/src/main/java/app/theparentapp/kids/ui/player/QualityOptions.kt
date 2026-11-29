package app.theparentapp.kids.ui.player

data class QualityOption(val height: Int?, val label: String)

fun qualityOptions(qualities: List<Int>, playingHeight: Int?): List<QualityOption> {
    val auto = QualityOption(null, if (playingHeight != null && playingHeight > 0) "Auto (${playingHeight}p)" else "Auto")
    val fixed = qualities.filter { it > 0 }.distinct().sortedDescending().map { QualityOption(it, "${it}p") }
    return listOf(auto) + fixed
}

fun selectedQualityLabel(options: List<QualityOption>, quality: Int?): String =
    options.firstOrNull { it.height == quality }?.label ?: quality?.let { "${it}p" } ?: "Auto"
