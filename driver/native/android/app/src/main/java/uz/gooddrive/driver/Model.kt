package uz.gooddrive.driver

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

enum class Screen {
    Join, CourierJoin, Review, Home,
    Offer, Pickup, Trip, Cash, Earn,
    NewRide, Bids,
    CourierHome, CourierOffer, StorePickup, Drop, Code, CourierEarn,
    CargoAsk, CargoCheck, CargoDone,
}

class DriverApp {
    var lang by mutableStateOf(Lang.UZ)
    var dark by mutableStateOf(false)
    val stack = mutableStateListOf(Screen.Join)

    var taxi by mutableStateOf(true)
    var peregon by mutableStateOf(true)
    var intercity by mutableStateOf(false)
    var selfieDone by mutableStateOf(false)
    val photos = mutableStateListOf(true, true, true, false, false, false, false)
    var courierKind by mutableStateOf(2)
    var stars by mutableStateOf(5)
    var paused by mutableStateOf(false)
    val checks = mutableStateListOf(true, true, false)
    val cargoChecks = mutableStateListOf(false, false, true, true)
    var code by mutableStateOf("")
    var from by mutableStateOf("Toshkent")
    var to by mutableStateOf("Samarqand")
    var price by mutableStateOf("80000")

    val screen: Screen get() = stack.last()
    val kinds get() = listOf("walk", "bike", "moto", "car")

    fun t(key: String) = s(lang, key)
    fun go(next: Screen) = stack.add(next)
    fun back() { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
    fun home() { stack.clear(); stack.add(Screen.Home) }
    fun logout() { stack.clear(); stack.add(Screen.Join) }
}
