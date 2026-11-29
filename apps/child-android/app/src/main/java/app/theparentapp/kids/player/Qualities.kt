package app.theparentapp.kids.player

import app.theparentapp.kids.youtube.StreamFormat

const val MAX_QUALITY_HEIGHT = 720

fun availableHeights(formats: List<StreamFormat>, maxHeight: Int = MAX_QUALITY_HEIGHT): List<Int> =
    formats
        .filter { !it.isAudio && it.height in 1..maxHeight }
        .map { it.height }
        .distinct()
        .sortedDescending()
