package app.theparentapp.kids.player

import app.theparentapp.kids.youtube.VideoSummary

sealed interface WatchUi {
    data object Loading : WatchUi
    data class Playing(val video: VideoSummary, val description: String, val subscribers: Long, val offline: Boolean) : WatchUi
    data class Locked(val video: VideoSummary) : WatchUi
    data class Blocked(val video: VideoSummary?) : WatchUi
    data object Failed : WatchUi
}
