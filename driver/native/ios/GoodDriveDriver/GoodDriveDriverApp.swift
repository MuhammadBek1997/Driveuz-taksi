import SwiftUI

@main
struct GoodDriveDriverApp: App {
    @State private var app = DriverApp()

    var body: some Scene {
        WindowGroup {
            RootView(app: app)
                .preferredColorScheme(app.dark ? .dark : .light)
        }
    }
}

struct RootView: View {
    @Bindable var app: DriverApp

    var body: some View {
        switch app.screen {
        case .join: JoinScreen(app: app)
        case .courierJoin: CourierJoinScreen(app: app)
        case .review: ReviewScreen(app: app)
        case .home: HomeScreen(app: app)
        case .offer: OfferScreen(app: app)
        case .pickup: PickupScreen(app: app)
        case .trip: TripScreen(app: app)
        case .cash: CashScreen(app: app)
        case .earn: EarnScreen(app: app)
        case .newRide: NewRideScreen(app: app)
        case .bids: BidsScreen(app: app)
        case .courierHome: CourierHomeScreen(app: app)
        case .courierOffer: CourierOfferScreen(app: app)
        case .storePickup: StorePickupScreen(app: app)
        case .drop: DropScreen(app: app)
        case .code: CodeScreen(app: app)
        case .courierEarn: CourierEarnScreen(app: app)
        case .cargoAsk: CargoAskScreen(app: app)
        case .cargoCheck: CargoCheckScreen(app: app)
        case .cargoDone: CargoDoneScreen(app: app)
        }
    }
}
