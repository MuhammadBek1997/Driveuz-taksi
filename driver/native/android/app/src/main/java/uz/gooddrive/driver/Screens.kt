package uz.gooddrive.driver

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun DriverRoot(app: DriverApp) {
    when (app.screen) {
        Screen.Join -> JoinScreen(app)
        Screen.CourierJoin -> CourierJoinScreen(app)
        Screen.Review -> ReviewScreen(app)
        Screen.Home -> HomeScreen(app)
        Screen.Offer -> OfferScreen(app)
        Screen.Pickup -> PickupScreen(app)
        Screen.Trip -> TripScreen(app)
        Screen.Cash -> CashScreen(app)
        Screen.Earn -> EarnScreen(app)
        Screen.NewRide -> NewRideScreen(app)
        Screen.Bids -> BidsScreen(app)
        Screen.CourierHome -> CourierHomeScreen(app)
        Screen.CourierOffer -> CourierOfferScreen(app)
        Screen.StorePickup -> StorePickupScreen(app)
        Screen.Drop -> DropScreen(app)
        Screen.Code -> CodeScreen(app)
        Screen.CourierEarn -> CourierEarnScreen(app)
        Screen.CargoAsk -> CargoAskScreen(app)
        Screen.CargoCheck -> CargoCheckScreen(app)
        Screen.CargoDone -> CargoDoneScreen(app)
    }
}

@Composable
private fun JoinScreen(app: DriverApp) {
    FigmaJoin(app)
}

@Composable
private fun CourierJoinScreen(app: DriverApp) {
    Shell(app, app.t("courierTitle"), back = true, footer = { Primary(app.t("continue")) { app.go(Screen.Review) } }) {
        Ink(app, app.t("how"), 20)
        app.kinds.forEachIndexed { index, key ->
            CardBox(app, selected = app.courierKind == index, onClick = { app.courierKind = index }) {
                Ink(app, app.t(key), weight = FontWeight.SemiBold)
            }
        }
        Text(app.t("transport"), color = paint(app.dark).muted, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        CardBox(app) { Muted(app, "${app.t(app.kinds[app.courierKind])} · ${app.t("later")}") }
    }
}

@Composable
private fun ReviewScreen(app: DriverApp) {
    Shell(app, app.t("reviewTitle"), footer = { Primary(app.t("goOnline")) { app.home() } }) {
        Ink(app, app.t("checking"), 22)
        Muted(app, app.t("checkingHint"))
        CardBox(app) { Ink(app, app.t("licenseOk"), weight = FontWeight.SemiBold) }
    }
}

@Composable
private fun HomeScreen(app: DriverApp) {
    Shell(
        app,
        app.t("online"),
        right = {
            Text(app.t("logout"), color = TealDeep, fontWeight = FontWeight.Bold, modifier = Modifier.clickable { app.logout() })
        },
    ) {
        LangRow(app)
        Text(
            if (app.dark) app.t("day") else app.t("night"),
            color = TealDeep,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.clickable { app.dark = !app.dark },
        )
        Muted(app, app.t("waiting"))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatCell(app, app.t("today"), "286 000")
            StatCell(app, app.t("trips"), "12")
            StatCell(app, app.t("rating"), "4.9")
        }
        CardBox(app, onClick = { app.go(Screen.Offer) }) {
            Ink(app, app.t("newOrder"))
            Muted(app, app.t("seconds"))
        }
        CardBox(app, onClick = { app.go(Screen.Earn) }) { Ink(app, app.t("earnings")) }
        CardBox(app, onClick = { app.go(Screen.NewRide) }) { Ink(app, app.t("newRide")) }
        CardBox(app, onClick = { app.go(Screen.CourierHome) }) {
            Ink(app, app.t("courier"))
            Muted(app, app.t("storeOrders"))
        }
        CardBox(app, onClick = { app.go(Screen.CargoAsk) }) { Ink(app, app.t("cargoAsk")) }
    }
}

@Composable
private fun OfferScreen(app: DriverApp) {
    Shell(app, app.t("newOrder"), back = true, footer = {
        Primary(app.t("accept")) { app.go(Screen.Pickup) }
        Secondary(app.t("decline")) { app.back() }
    }) {
        Ink(app, "24 500 ${app.t("sum")}", 28)
        Muted(app, app.t("comfort"))
        CardBox(app) {
            Muted(app, app.t("pickupMeta"))
            Ink(app, app.t("pickupAddr"))
        }
        CardBox(app) {
            Muted(app, app.t("dropMeta"))
            Ink(app, app.t("mall"))
        }
    }
}

@Composable
private fun PickupScreen(app: DriverApp) {
    Shell(app, app.t("toClient"), back = true, footer = { Primary(app.t("arrived")) { app.go(Screen.Trip) } }) {
        RoadMap()
        Ink(app, "10 m", 32)
        Muted(app, app.t("leftTurn"))
        CardBox(app) {
            Ink(app, app.t("client"))
            Muted(app, app.t("entrance"))
        }
    }
}

@Composable
private fun TripScreen(app: DriverApp) {
    val call = rememberDial("+998901112233")
    val sos = rememberDial("112")
    Shell(app, app.t("onTrip"), footer = { Primary(app.t("finish")) { app.go(Screen.Cash) } }) {
        Ink(app, app.t("mall"), 22)
        Ink(app, "24 500", 28)
        Muted(app, if (app.paused) app.t("paused") else app.t("tripMeta"))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.weight(1f)) { Secondary(app.t("call"), onClick = call) }
            Box(Modifier.weight(1f)) { Secondary(if (app.paused) app.t("resume") else app.t("stop")) { app.paused = !app.paused } }
            Box(Modifier.weight(1f)) { Secondary("SOS", danger = true, onClick = sos) }
        }
    }
}

@Composable
private fun CashScreen(app: DriverApp) {
    Shell(app, app.t("tripDone"), footer = { Primary(app.t("cashGot")) { app.paused = false; app.home() } }) {
        Ink(app, app.t("collectCash"), 22)
        Ink(app, "24 500 ${app.t("sum")}", 28)
        Muted(app, app.t("rate"))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            (1..5).forEach { n ->
                Text(
                    if (n <= app.stars) "★" else "☆",
                    fontSize = 28.sp,
                    modifier = Modifier.clickable { app.stars = n },
                    color = paint(app.dark).ink,
                )
            }
        }
    }
}

@Composable
private fun EarnScreen(app: DriverApp) {
    Shell(app, app.t("earnings"), back = true) {
        CardBox(app) {
            Muted(app, app.t("today"))
            Ink(app, "286 000 ${app.t("sum")}", 28)
        }
        CardBox(app) { Muted(app, app.t("tripsAvg")) }
    }
}

@Composable
private fun NewRideScreen(app: DriverApp) {
    Shell(app, app.t("rideTitle"), back = true, footer = { Primary(app.t("publish")) { app.go(Screen.Bids) } }) {
        FieldBox(app, app.t("from"), app.from) { app.from = it }
        FieldBox(app, app.t("to"), app.to) { app.to = it }
        FieldBox(app, app.t("price"), app.price, number = true) { app.price = it }
    }
}

@Composable
private fun BidsScreen(app: DriverApp) {
    Shell(app, app.t("bidsTitle"), back = true) {
        CardBox(app) {
            Ink(app, app.t("bid1"))
            Muted(app, app.t("bid1sub"))
        }
        CardBox(app) {
            Ink(app, app.t("bid2"))
            Muted(app, app.t("bid2sub"))
        }
    }
}

@Composable
private fun CourierHomeScreen(app: DriverApp) {
    Shell(app, app.t("courierOnline"), back = true) {
        Muted(app, app.t("storesNear"))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            StatCell(app, app.t("today"), "148 000")
            StatCell(app, app.t("orders"), "9")
            StatCell(app, app.t("bonus"), "2/5")
        }
        CardBox(app, onClick = { app.go(Screen.CourierOffer) }) { Ink(app, app.t("newOrder")) }
        CardBox(app, onClick = { app.go(Screen.CourierEarn) }) { Ink(app, app.t("achievements")) }
    }
}

@Composable
private fun CourierOfferScreen(app: DriverApp) {
    Shell(app, app.t("newOrder"), back = true, footer = {
        Primary(app.t("accept")) { app.go(Screen.StorePickup) }
        Secondary(app.t("decline")) { app.back() }
    }) {
        Ink(app, "18 000 ${app.t("sum")}", 24)
        Muted(app, app.t("pharmacy"))
        CardBox(app) {
            Muted(app, app.t("takeMeta"))
            Ink(app, app.t("oxy"))
        }
        CardBox(app) {
            Muted(app, app.t("giveMeta"))
            Ink(app, app.t("flat"))
        }
    }
}

@Composable
private fun StorePickupScreen(app: DriverApp) {
    val items = listOf("para", "vitamin", "plaster")
    val left = app.checks.count { !it }
    Shell(app, "Oxy Pharm", back = true, footer = {
        Primary(app.t("taken"), enabled = left == 0) { app.go(Screen.Drop) }
    }) {
        Muted(app, app.t("orderNo"))
        Text(app.t("check"), color = paint(app.dark).muted, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        items.forEachIndexed { index, key ->
            CardBox(app, onClick = { app.checks[index] = !app.checks[index] }) {
                Ink(app, "${if (app.checks[index]) "☑" else "☐"} ${app.t(key)}", weight = FontWeight.SemiBold)
            }
        }
        if (left > 0) Muted(app, moreItems(app.lang, left))
    }
}

@Composable
private fun DropScreen(app: DriverApp) {
    Shell(app, app.t("toCustomer"), footer = { Primary(app.t("here")) { app.go(Screen.Code) } }) {
        Ink(app, app.t("leftKm"))
        Muted(app, app.t("pickupAddr"))
        CardBox(app) {
            Ink(app, app.t("customer"))
            Muted(app, app.t("floor"))
            Muted(app, app.t("paidCard"))
        }
    }
}

@Composable
private fun CodeScreen(app: DriverApp) {
    val call = rememberDial("+998901112233")
    Shell(app, app.t("handoff"), back = true, footer = {
        Primary(app.t("give"), enabled = app.code.trim().length >= 4) {
            app.code = ""
            app.checks[0] = true
            app.checks[1] = true
            app.checks[2] = false
            app.go(Screen.CourierHome)
        }
    }) {
        Ink(app, app.t("askCode"))
        Muted(app, app.t("codeHint"))
        FieldBox(app, app.t("code"), app.code, number = true) { app.code = it.filter { ch -> ch.isDigit() }.take(4) }
        Text(app.t("codeHelp"), color = TealDeep, fontWeight = FontWeight.SemiBold, modifier = Modifier.clickable(onClick = call))
    }
}

@Composable
private fun CourierEarnScreen(app: DriverApp) {
    Shell(app, app.t("achievements"), back = true) {
        Text(app.t("badges"), color = paint(app.dark).muted, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        CardBox(app) { Ink(app, app.t("goal5"), weight = FontWeight.SemiBold) }
        CardBox(app) { Ink(app, app.t("firstWeek"), weight = FontWeight.SemiBold) }
    }
}

@Composable
private fun CargoAskScreen(app: DriverApp) {
    Shell(app, app.t("cargoAsk"), back = true, footer = {
        Primary(app.t("accept")) { app.go(Screen.CargoCheck) }
        Secondary(app.t("decline")) { app.back() }
    }) {
        Ink(app, app.t("cargoLine"))
        Ink(app, "120 000 ${app.t("sum")}", 26)
        Muted(app, app.t("cargoMeta"))
        CardBox(app) {
            Muted(app, app.t("load"))
            Ink(app, app.t("loadAddr"), weight = FontWeight.SemiBold)
        }
        CardBox(app) {
            Muted(app, app.t("unload"))
            Ink(app, app.t("unloadAddr"), weight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun CargoCheckScreen(app: DriverApp) {
    val items = listOf("wrapped", "corners", "weight", "called")
    val left = app.cargoChecks.count { !it }
    Shell(app, app.t("load"), back = true, footer = {
        Primary(app.t("leave"), enabled = left == 0) { app.go(Screen.CargoDone) }
    }) {
        Muted(app, app.t("loadAddr"))
        if (left > 0) Muted(app, morePoints(app.lang, left))
        items.forEachIndexed { index, key ->
            CardBox(app, onClick = { app.cargoChecks[index] = !app.cargoChecks[index] }) {
                Ink(app, "${if (app.cargoChecks[index]) "☑" else "☐"} ${app.t(key)}", weight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
private fun CargoDoneScreen(app: DriverApp) {
    Shell(app, app.t("delivered"), footer = { Primary(app.t("backToOrders")) { app.home() } }) {
        Muted(app, app.t("receiver"))
    }
}
