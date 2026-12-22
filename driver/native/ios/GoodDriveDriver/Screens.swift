import SwiftUI
import UIKit

struct Shell<Content: View, Footer: View>: View {
    @Bindable var app: DriverApp
    let title: String
    var back = false
    var right: String? = nil
    var rightAction: (() -> Void)? = nil
    @ViewBuilder var footer: () -> Footer
    @ViewBuilder var content: () -> Content

    var body: some View {
        let p = palette(app.dark)
        VStack(spacing: 0) {
            HStack {
                if back {
                    Button(action: app.back) {
                        Text("‹").font(.system(size: 28, weight: .bold)).foregroundStyle(p.ink).frame(width: 44)
                    }
                } else {
                    Color.clear.frame(width: 44, height: 1)
                }
                Text(title).font(.system(size: 16, weight: .heavy)).foregroundStyle(p.ink).frame(maxWidth: .infinity)
                if let right, let rightAction {
                    Button(right, action: rightAction).font(.system(size: 15, weight: .bold)).foregroundStyle(tealDeep)
                } else {
                    Color.clear.frame(width: 44, height: 1)
                }
            }
            .padding(.horizontal, 8)
            .padding(.top, 8)
            ScrollView {
                VStack(alignment: .leading, spacing: 10) { content() }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 16)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            VStack(spacing: 8) { footer() }
                .padding(.horizontal, 20)
                .padding(.bottom, 16)
        }
        .background(p.canvas.ignoresSafeArea())
    }
}

extension Shell where Footer == EmptyView {
    init(app: DriverApp, title: String, back: Bool = false, right: String? = nil, rightAction: (() -> Void)? = nil, @ViewBuilder content: @escaping () -> Content) {
        self.init(app: app, title: title, back: back, right: right, rightAction: rightAction, footer: { EmptyView() }, content: content)
    }
}

struct Primary: View {
    let label: String
    var enabled = true
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(label).font(.system(size: 16, weight: .bold)).foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 54)
        }
        .disabled(!enabled)
        .background(enabled ? teal : teal.opacity(0.4))
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .buttonStyle(.plain)
    }
}

struct Secondary: View {
    let label: String
    var dangerFill = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(dangerFill ? Color.white : tealDeep)
                .frame(maxWidth: .infinity)
                .frame(height: 54)
        }
        .background(dangerFill ? danger : Color(red: 0xE7 / 255, green: 0xF7 / 255, blue: 0xF5 / 255))
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .buttonStyle(.plain)
    }
}

struct CardBox<Content: View>: View {
    let app: DriverApp
    var selected = false
    var action: (() -> Void)? = nil
    @ViewBuilder var content: () -> Content

    var body: some View {
        let p = palette(app.dark)
        let inner = VStack(alignment: .leading, spacing: 4) { content() }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(selected ? p.soft : p.card)
            .clipShape(RoundedRectangle(cornerRadius: 16))
        if let action {
            Button(action: action) { inner }.buttonStyle(.plain)
        } else {
            inner
        }
    }
}

struct Ink: View {
    let app: DriverApp
    let text: String
    var size: CGFloat = 16
    var body: some View {
        Text(text).font(.system(size: size, weight: .bold)).foregroundStyle(palette(app.dark).ink)
    }
}

struct Muted: View {
    let app: DriverApp
    let text: String
    var body: some View {
        Text(text).font(.system(size: 13)).foregroundStyle(palette(app.dark).muted)
    }
}

struct LangRow: View {
    @Bindable var app: DriverApp
    var body: some View {
        let p = palette(app.dark)
        HStack(spacing: 8) {
            ForEach(Lang.allCases) { lang in
                let on = app.lang == lang
                Text(lang.label)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(on ? Color.white : p.ink)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(on ? teal : p.card)
                    .clipShape(Capsule())
                    .onTapGesture { app.lang = lang }
            }
        }
    }
}

struct RoadMap: View {
    var body: some View {
        Canvas { context, size in
            var road = Path()
            road.move(to: CGPoint(x: 0, y: size.height * 0.7))
            road.addLine(to: CGPoint(x: size.width, y: size.height * 0.25))
            context.stroke(road, with: .color(Color(red: 0x94 / 255, green: 0xA3 / 255, blue: 0xB8 / 255)), lineWidth: 22)
            context.stroke(road, with: .color(.white), lineWidth: 3)
            let pin = CGPoint(x: size.width * 0.72, y: size.height * 0.38)
            context.fill(Path(ellipseIn: CGRect(x: pin.x - 18, y: pin.y - 18, width: 36, height: 36)), with: .color(teal))
            context.fill(Path(ellipseIn: CGRect(x: pin.x - 7, y: pin.y - 7, width: 14, height: 14)), with: .color(.white))
        }
        .frame(height: 180)
        .frame(maxWidth: .infinity)
        .background(Color(red: 0xD7 / 255, green: 0xEF / 255, blue: 0xEA / 255))
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }
}

func dial(_ number: String) {
    guard let url = URL(string: "tel:\(number)") else { return }
    UIApplication.shared.open(url)
}

struct JoinScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        let rows: [(String, Bool, () -> Void)] = [
            ("taxi", app.taxi, { app.taxi.toggle() }),
            ("peregon", app.peregon, { app.peregon.toggle() }),
            ("intercity", app.intercity, { app.intercity.toggle() }),
        ]
        Shell(app: app, title: app.t("joinTitle"), footer: { Primary(label: app.t("continue")) { app.go(.review) } }) {
            LangRow(app: app)
            Muted(app: app, text: app.t("step"))
            Ink(app: app, text: app.t("servicesQ"), size: 22)
            ForEach(rows, id: \.0) { key, on, toggle in
                CardBox(app: app, selected: on, action: toggle) {
                    Ink(app: app, text: app.t(key))
                    Muted(app: app, text: app.t(key + "Sub"))
                }
            }
            Text(app.t("docs")).font(.system(size: 12, weight: .bold)).foregroundStyle(palette(app.dark).muted)
            CardBox(app: app) { Muted(app: app, text: app.t("docsHint")) }
            Secondary(label: app.t("becomeCourier")) { app.go(.courierJoin) }
        }
    }
}

struct CourierJoinScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("courierTitle"), back: true, footer: { Primary(label: app.t("continue")) { app.go(.review) } }) {
            Ink(app: app, text: app.t("how"), size: 20)
            ForEach(Array(app.kinds.enumerated()), id: \.offset) { index, key in
                CardBox(app: app, selected: app.courierKind == index, action: { app.courierKind = index }) {
                    Ink(app: app, text: app.t(key))
                }
            }
            Text(app.t("transport")).font(.system(size: 12, weight: .bold)).foregroundStyle(palette(app.dark).muted)
            CardBox(app: app) { Muted(app: app, text: "\(app.t(app.kinds[app.courierKind])) · \(app.t("later"))") }
        }
    }
}

struct ReviewScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("reviewTitle"), footer: { Primary(label: app.t("goOnline")) { app.home() } }) {
            Ink(app: app, text: app.t("checking"), size: 22)
            Muted(app: app, text: app.t("checkingHint"))
            CardBox(app: app) { Ink(app: app, text: app.t("licenseOk")) }
        }
    }
}

struct HomeScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("online"), right: app.t("logout"), rightAction: app.logout) {
            LangRow(app: app)
            Button(app.dark ? app.t("day") : app.t("night")) { app.dark.toggle() }
                .font(.system(size: 15, weight: .bold))
                .foregroundStyle(tealDeep)
                .buttonStyle(.plain)
            Muted(app: app, text: app.t("waiting"))
            HStack(spacing: 8) {
                stat(app.t("today"), "286 000")
                stat(app.t("trips"), "12")
                stat(app.t("rating"), "4.9")
            }
            CardBox(app: app, action: { app.go(.offer) }) {
                Ink(app: app, text: app.t("newOrder"))
                Muted(app: app, text: app.t("seconds"))
            }
            CardBox(app: app, action: { app.go(.earn) }) { Ink(app: app, text: app.t("earnings")) }
            CardBox(app: app, action: { app.go(.newRide) }) { Ink(app: app, text: app.t("newRide")) }
            CardBox(app: app, action: { app.go(.courierHome) }) {
                Ink(app: app, text: app.t("courier"))
                Muted(app: app, text: app.t("storeOrders"))
            }
            CardBox(app: app, action: { app.go(.cargoAsk) }) { Ink(app: app, text: app.t("cargoAsk")) }
        }
    }

    private func stat(_ label: String, _ value: String) -> some View {
        CardBox(app: app) {
            Muted(app: app, text: label)
            Ink(app: app, text: value, size: 18)
        }
    }
}

struct OfferScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("newOrder"), back: true, footer: {
            Primary(label: app.t("accept")) { app.go(.pickup) }
            Secondary(label: app.t("decline")) { app.back() }
        }) {
            Ink(app: app, text: "24 500 \(app.t("sum"))", size: 28)
            Muted(app: app, text: app.t("comfort"))
            CardBox(app: app) {
                Muted(app: app, text: app.t("pickupMeta"))
                Ink(app: app, text: app.t("pickupAddr"))
            }
            CardBox(app: app) {
                Muted(app: app, text: app.t("dropMeta"))
                Ink(app: app, text: app.t("mall"))
            }
        }
    }
}

struct PickupScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("toClient"), back: true, footer: { Primary(label: app.t("arrived")) { app.go(.trip) } }) {
            RoadMap()
            Ink(app: app, text: "10 m", size: 32)
            Muted(app: app, text: app.t("leftTurn"))
            CardBox(app: app) {
                Ink(app: app, text: app.t("client"))
                Muted(app: app, text: app.t("entrance"))
            }
        }
    }
}

struct TripScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("onTrip"), footer: { Primary(label: app.t("finish")) { app.go(.cash) } }) {
            Ink(app: app, text: app.t("mall"), size: 22)
            Ink(app: app, text: "24 500", size: 28)
            Muted(app: app, text: app.paused ? app.t("paused") : app.t("tripMeta"))
            HStack(spacing: 8) {
                Secondary(label: app.t("call")) { dial("+998901112233") }
                Secondary(label: app.paused ? app.t("resume") : app.t("stop")) { app.paused.toggle() }
                Secondary(label: "SOS", dangerFill: true) { dial("112") }
            }
        }
    }
}

struct CashScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("tripDone"), footer: { Primary(label: app.t("cashGot")) { app.paused = false; app.home() } }) {
            Ink(app: app, text: app.t("collectCash"), size: 22)
            Ink(app: app, text: "24 500 \(app.t("sum"))", size: 28)
            Muted(app: app, text: app.t("rate"))
            HStack(spacing: 8) {
                ForEach(1...5, id: \.self) { n in
                    Text(n <= app.stars ? "★" : "☆")
                        .font(.system(size: 28))
                        .foregroundStyle(palette(app.dark).ink)
                        .onTapGesture { app.stars = n }
                }
            }
        }
    }
}

struct EarnScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("earnings"), back: true) {
            CardBox(app: app) {
                Muted(app: app, text: app.t("today"))
                Ink(app: app, text: "286 000 \(app.t("sum"))", size: 28)
            }
            CardBox(app: app) { Muted(app: app, text: app.t("tripsAvg")) }
        }
    }
}

struct NewRideScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("rideTitle"), back: true, footer: { Primary(label: app.t("publish")) { app.go(.bids) } }) {
            field(app.t("from"), $app.fromCity)
            field(app.t("to"), $app.toCity)
            field(app.t("price"), $app.price, number: true)
        }
    }

    private func field(_ label: String, _ value: Binding<String>, number: Bool = false) -> some View {
        TextField(label, text: value)
            .keyboardType(number ? .numberPad : .default)
            .padding(14)
            .background(palette(app.dark).card)
            .foregroundStyle(palette(app.dark).ink)
            .clipShape(RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(palette(app.dark).line))
    }
}

struct BidsScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("bidsTitle"), back: true) {
            CardBox(app: app) {
                Ink(app: app, text: app.t("bid1"))
                Muted(app: app, text: app.t("bid1sub"))
            }
            CardBox(app: app) {
                Ink(app: app, text: app.t("bid2"))
                Muted(app: app, text: app.t("bid2sub"))
            }
        }
    }
}

struct CourierHomeScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("courierOnline"), back: true) {
            Muted(app: app, text: app.t("storesNear"))
            HStack(spacing: 8) {
                stat(app.t("today"), "148 000")
                stat(app.t("orders"), "9")
                stat(app.t("bonus"), "2/5")
            }
            CardBox(app: app, action: { app.go(.courierOffer) }) { Ink(app: app, text: app.t("newOrder")) }
            CardBox(app: app, action: { app.go(.courierEarn) }) { Ink(app: app, text: app.t("achievements")) }
        }
    }

    private func stat(_ label: String, _ value: String) -> some View {
        CardBox(app: app) {
            Muted(app: app, text: label)
            Ink(app: app, text: value, size: 18)
        }
    }
}

struct CourierOfferScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("newOrder"), back: true, footer: {
            Primary(label: app.t("accept")) { app.go(.storePickup) }
            Secondary(label: app.t("decline")) { app.back() }
        }) {
            Ink(app: app, text: "18 000 \(app.t("sum"))", size: 24)
            Muted(app: app, text: app.t("pharmacy"))
            CardBox(app: app) {
                Muted(app: app, text: app.t("takeMeta"))
                Ink(app: app, text: app.t("oxy"))
            }
            CardBox(app: app) {
                Muted(app: app, text: app.t("giveMeta"))
                Ink(app: app, text: app.t("flat"))
            }
        }
    }
}

struct StorePickupScreen: View {
    @Bindable var app: DriverApp
    private let items = ["para", "vitamin", "plaster"]
    var body: some View {
        let left = app.checks.filter { !$0 }.count
        Shell(app: app, title: "Oxy Pharm", back: true, footer: {
            Primary(label: app.t("taken"), enabled: left == 0) { app.go(.drop) }
        }) {
            Muted(app: app, text: app.t("orderNo"))
            Text(app.t("check")).font(.system(size: 12, weight: .bold)).foregroundStyle(palette(app.dark).muted)
            ForEach(Array(items.enumerated()), id: \.offset) { index, key in
                CardBox(app: app, action: { app.checks[index].toggle() }) {
                    Ink(app: app, text: "\(app.checks[index] ? "☑" : "☐") \(app.t(key))")
                }
            }
            if left > 0 { Muted(app: app, text: moreItems(app.lang, left)) }
        }
    }
}

struct DropScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("toCustomer"), footer: { Primary(label: app.t("here")) { app.go(.code) } }) {
            Ink(app: app, text: app.t("leftKm"))
            Muted(app: app, text: app.t("pickupAddr"))
            CardBox(app: app) {
                Ink(app: app, text: app.t("customer"))
                Muted(app: app, text: app.t("floor"))
                Muted(app: app, text: app.t("paidCard"))
            }
        }
    }
}

struct CodeScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("handoff"), back: true, footer: {
            Primary(label: app.t("give"), enabled: app.code.trimmingCharacters(in: .whitespaces).count >= 4) {
                app.code = ""
                app.checks = [true, true, false]
                app.go(.courierHome)
            }
        }) {
            Ink(app: app, text: app.t("askCode"))
            Muted(app: app, text: app.t("codeHint"))
            TextField(app.t("code"), text: $app.code)
                .keyboardType(.numberPad)
                .onChange(of: app.code) { _, value in
                    let digits = String(value.filter(\.isNumber).prefix(4))
                    if digits != value { app.code = digits }
                }
                .padding(14)
                .background(palette(app.dark).card)
                .foregroundStyle(palette(app.dark).ink)
                .clipShape(RoundedRectangle(cornerRadius: 14))
            Button(app.t("codeHelp")) { dial("+998901112233") }
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(tealDeep)
                .buttonStyle(.plain)
        }
    }
}

struct CourierEarnScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("achievements"), back: true) {
            Text(app.t("badges")).font(.system(size: 12, weight: .bold)).foregroundStyle(palette(app.dark).muted)
            CardBox(app: app) { Ink(app: app, text: app.t("goal5")) }
            CardBox(app: app) { Ink(app: app, text: app.t("firstWeek")) }
        }
    }
}

struct CargoAskScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("cargoAsk"), back: true, footer: {
            Primary(label: app.t("accept")) { app.go(.cargoCheck) }
            Secondary(label: app.t("decline")) { app.back() }
        }) {
            Ink(app: app, text: app.t("cargoLine"))
            Ink(app: app, text: "120 000 \(app.t("sum"))", size: 26)
            Muted(app: app, text: app.t("cargoMeta"))
            CardBox(app: app) {
                Muted(app: app, text: app.t("load"))
                Ink(app: app, text: app.t("loadAddr"))
            }
            CardBox(app: app) {
                Muted(app: app, text: app.t("unload"))
                Ink(app: app, text: app.t("unloadAddr"))
            }
        }
    }
}

struct CargoCheckScreen: View {
    @Bindable var app: DriverApp
    private let items = ["wrapped", "corners", "weight", "called"]
    var body: some View {
        let left = app.cargoChecks.filter { !$0 }.count
        Shell(app: app, title: app.t("load"), back: true, footer: {
            Primary(label: app.t("leave"), enabled: left == 0) { app.go(.cargoDone) }
        }) {
            Muted(app: app, text: app.t("loadAddr"))
            if left > 0 { Muted(app: app, text: morePoints(app.lang, left)) }
            ForEach(Array(items.enumerated()), id: \.offset) { index, key in
                CardBox(app: app, action: { app.cargoChecks[index].toggle() }) {
                    Ink(app: app, text: "\(app.cargoChecks[index] ? "☑" : "☐") \(app.t(key))")
                }
            }
        }
    }
}

struct CargoDoneScreen: View {
    @Bindable var app: DriverApp
    var body: some View {
        Shell(app: app, title: app.t("delivered"), footer: { Primary(label: app.t("backToOrders")) { app.home() } }) {
            Muted(app: app, text: app.t("receiver"))
        }
    }
}
