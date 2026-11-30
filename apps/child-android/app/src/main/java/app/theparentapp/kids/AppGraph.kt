package app.theparentapp.kids

import android.content.Context
import android.os.Build
import app.theparentapp.kids.downloads.DownloadsRepository
import app.theparentapp.kids.player.StreamSources
import app.theparentapp.kids.sync.HistoryRepository
import app.theparentapp.kids.sync.LocalStore
import app.theparentapp.kids.sync.RequestsRepository
import app.theparentapp.kids.sync.SyncApi
import app.theparentapp.kids.sync.WatchTimeRepository
import app.theparentapp.kids.sync.WhitelistRepository
import app.theparentapp.kids.youtube.YouTubeRepository
import okhttp3.OkHttpClient

class AppGraph(context: Context, http: OkHttpClient) {
    val store = LocalStore(context)
    private val api = SyncApi(http)
    val history = HistoryRepository(store)
    val whitelist = WhitelistRepository(store, api, Build.MODEL.trim().take(60))
    val requests = RequestsRepository(store, api, whitelist)
    val watchTime = WatchTimeRepository(store, api, whitelist)
    val youtube = YouTubeRepository(store, http)
    val sources = StreamSources(context)
    val downloads = DownloadsRepository(context, store)
}
