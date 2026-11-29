package app.theparentapp.kids.player

import app.theparentapp.kids.youtube.StreamFormat
import org.junit.Assert.assertEquals
import org.junit.Test

class QualitiesTest {
    private fun video(height: Int, mime: String = "video/mp4; codecs=\"avc1\"") = StreamFormat(height, "https://v", mime, height * 16 / 9, height, 1, 1, true)
    private fun audio() = StreamFormat(140, "https://a", "audio/mp4; codecs=\"mp4a\"", 0, 0, 1, 1, true)

    @Test
    fun `should list heights up to 720 highest first without duplicates`() {
        val formats = listOf(video(360), video(1080), video(720), video(720, "video/webm"), video(144), audio())
        assertEquals(listOf(720, 360, 144), availableHeights(formats))
    }

    @Test
    fun `should ignore audio only formats`() {
        assertEquals(emptyList<Int>(), availableHeights(listOf(audio())))
    }

    @Test
    fun `should honor a custom ceiling`() {
        assertEquals(listOf(480, 360), availableHeights(listOf(video(720), video(480), video(360)), maxHeight = 480))
    }
}
