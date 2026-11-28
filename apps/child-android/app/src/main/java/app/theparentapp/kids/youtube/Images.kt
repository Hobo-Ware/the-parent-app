package app.theparentapp.kids.youtube

import org.schabi.newpipe.extractor.Image

fun List<Image>.bestUrl(targetWidth: Int): String? {
    if (isEmpty()) return null
    val known = filter { it.width > 0 }
    if (known.isEmpty()) return last().url
    return (known.filter { it.width >= targetWidth }.minByOrNull { it.width } ?: known.maxBy { it.width }).url
}
