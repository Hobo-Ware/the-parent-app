package app.theparentapp.kids.ui

import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Subscriptions
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Subscriptions
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import app.theparentapp.kids.ui.screens.ChannelScreen
import app.theparentapp.kids.ui.screens.DownloadsScreen
import app.theparentapp.kids.ui.screens.HomeScreen
import app.theparentapp.kids.ui.screens.PairScreen
import app.theparentapp.kids.ui.screens.PlaylistScreen
import app.theparentapp.kids.ui.screens.SearchScreen
import app.theparentapp.kids.ui.screens.SubscriptionsScreen
import app.theparentapp.kids.ui.player.WatchSheet
import app.theparentapp.kids.ui.player.rememberWatchSheetState
import app.theparentapp.kids.ui.screens.YouScreen

private data class Tab(val route: String, val label: String, val icon: ImageVector, val selectedIcon: ImageVector)

private val tabs = listOf(
    Tab("home", "Home", Icons.Outlined.Home, Icons.Filled.Home),
    Tab("subscriptions", "Subscriptions", Icons.Outlined.Subscriptions, Icons.Filled.Subscriptions),
    Tab("downloads", "Downloads", Icons.Outlined.Download, Icons.Filled.Download),
    Tab("you", "You", Icons.Outlined.Person, Icons.Filled.Person),
)

@Composable
fun KidsRoot(vm: AppViewModel) {
    val pairing by vm.pairing.collectAsState()
    if (pairing == null) {
        PairScreen(vm)
        return
    }
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val onTab = tabs.any { it.route == route }
    val t = Kids.tokens

    val sheet = rememberWatchSheetState()
    val density = LocalDensity.current
    var bottomBarPx by remember { mutableIntStateOf(0) }
    val navInsetPx = WindowInsets.navigationBars.getBottom(density)
    val dockBottomPx by animateIntAsState(if (onTab) bottomBarPx else navInsetPx, tween(200), label = "dock")
    val watch: (String) -> Unit = { id ->
        vm.playback.open(id)
        sheet.expand()
    }

    Box(Modifier.fillMaxSize()) {
        Column(Modifier.fillMaxSize().background(t.bg)) {
            Box(Modifier.weight(1f).then(if (onTab) Modifier.statusBarsPadding() else Modifier)) {
                NavHost(
                    nav,
                    startDestination = "home",
                    enterTransition = { fadeIn(tween(160)) },
                    exitTransition = { fadeOut(tween(120)) },
                ) {
                    val channel: (String) -> Unit = { id -> nav.navigate("channel/$id") }
                    val search: () -> Unit = { nav.navigate("search") }
                    composable("home") { HomeScreen(vm, search, watch, channel) }
                    composable("subscriptions") { SubscriptionsScreen(vm, search, watch, channel) { id -> nav.navigate("playlist/$id") } }
                    composable("downloads") { DownloadsScreen(vm, search, watch) }
                    composable("you") { YouScreen(vm, search, watch, channel, onDownloads = { openTab(nav, "downloads") }) }
                    composable("search") { SearchScreen(vm, onBack = { nav.popBackStack() }, onWatch = watch, onChannel = channel) }
                    composable("channel/{id}") { back ->
                        ChannelScreen(vm, back.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }, onSearch = search, onWatch = watch)
                    }
                    composable("playlist/{id}") { back ->
                        PlaylistScreen(vm, back.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }, onWatch = watch)
                    }
                }
            }
            if (onTab) Column(Modifier.onSizeChanged { bottomBarPx = it.height }) { BottomBar(vm, nav, route) }
        }
        WatchSheet(
            vm = vm,
            sheet = sheet,
            dockBottomPx = dockBottomPx,
            onWatch = watch,
            onChannel = { id ->
                sheet.minimize()
                nav.navigate("channel/$id")
            },
        )
    }
}

private fun openTab(nav: NavHostController, route: String) {
    nav.navigate(route) {
        popUpTo(nav.graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }
}

@Composable
private fun BottomBar(vm: AppViewModel, nav: NavHostController, route: String?) {
    val t = Kids.tokens
    val requests by vm.requests.collectAsState()
    val pending = requests.count { it.isPending }
    Box(Modifier.fillMaxWidth().height(1.dp).background(t.line))
    NavigationBar(containerColor = t.bg, tonalElevation = 0.dp, modifier = Modifier.navigationBarsPadding().height(64.dp)) {
        tabs.forEach { tab ->
            val selected = route == tab.route
            NavigationBarItem(
                selected = selected,
                onClick = {
                    openTab(nav, tab.route)
                },
                icon = {
                    BadgedBox(badge = { if (tab.route == "you" && pending > 0) Badge(containerColor = t.accent) { Text("$pending") } }) {
                        Icon(if (selected) tab.selectedIcon else tab.icon, contentDescription = tab.label)
                    }
                },
                label = { Text(tab.label, fontSize = 10.sp) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = t.ink,
                    selectedTextColor = t.ink,
                    unselectedIconColor = t.ink,
                    unselectedTextColor = t.ink,
                    indicatorColor = t.bg,
                ),
            )
        }
    }
}
