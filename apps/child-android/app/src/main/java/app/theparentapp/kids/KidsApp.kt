package app.theparentapp.kids

import android.app.Application
import app.theparentapp.kids.youtube.HttpDownloader
import okhttp3.OkHttpClient
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization
import java.util.Locale

class KidsApp : Application() {
    lateinit var graph: AppGraph
        private set

    override fun onCreate() {
        super.onCreate()
        instance = this
        val http = OkHttpClient()
        downloader = HttpDownloader(http)
        val locale = Locale.getDefault()
        NewPipe.init(
            downloader,
            Localization.fromLocale(locale),
            ContentCountry(locale.country.ifEmpty { "US" }),
        )
        graph = AppGraph(this, downloader.client)
    }

    companion object {
        lateinit var instance: KidsApp
            private set
        lateinit var downloader: HttpDownloader
            private set
    }
}
