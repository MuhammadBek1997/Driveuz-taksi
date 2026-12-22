import SwiftUI

enum Screen: Hashable {
    case join, courierJoin, review, home
    case offer, pickup, trip, cash, earn
    case newRide, bids
    case courierHome, courierOffer, storePickup, drop, code, courierEarn
    case cargoAsk, cargoCheck, cargoDone
}

@Observable
final class DriverApp {
    var lang: Lang = .uz
    var dark = false
    var stack: [Screen] = [.join]
    var taxi = true
    var peregon = false
    var intercity = false
    var courierKind = 2
    var stars = 5
    var paused = false
    var checks = [true, true, false]
    var cargoChecks = [false, false, true, true]
    var code = ""
    var fromCity = "Toshkent"
    var toCity = "Samarqand"
    var price = "80000"

    var screen: Screen { stack.last ?? .join }
    let kinds = ["walk", "bike", "moto", "car"]

    func t(_ key: String) -> String { s(lang, key) }
    func go(_ next: Screen) { stack.append(next) }
    func back() { if stack.count > 1 { stack.removeLast() } }
    func home() { stack = [.home] }
    func logout() { stack = [.join] }
}
