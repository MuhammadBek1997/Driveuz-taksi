import { useCallback, type ComponentType } from 'react'
import { View } from 'react-native'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { FrameScreen, FRAMES } from '../flows/good/frames'
import { Dashboard } from '../flows/good/Dashboard'
import { openTab } from '../store/dashStore'
import { AccountScreen, FavoritesScreen, NotificationsScreen, PaymentsScreen, ReceiptScreen, SavedPlacesScreen, SettingsScreen } from '../flows/good/Client'
import { ArrivedScreen, CancelScreen, FoundScreen, PickupScreen, PinScreen, RateScreen, RidingScreen, SearchScreen, TariffScreen } from '../flows/good/Ride'
import { AcceptedScreen, CafesScreen, CartScreen, CheckoutScreen, DeliveredScreen, DeliveryScreen, DrugScreen, FilterScreen, FlowersScreen, GadgetsScreen, GroceryScreen, HouseholdScreen, MenuScreen, PharmacyScreen } from '../flows/good/Market'
import { CityScreen, OfferScreen, OfferStatusScreen, TicketScreen, TripsScreen } from '../flows/good/Intercity'
import { CarScreen, DriveScreen, KeysScreen, PeregonScreen, WalkScreen } from '../flows/good/Peregon'
import { CargoOffersScreen, CargoScreen, CargoTrackScreen } from '../flows/good/Cargo'

const Stack = createNativeStackNavigator()
const MAIN = Object.keys(FRAMES).filter((name) => !name.startsWith('a'))

function jump(go: string) {
  return function JumpToTab() {
    const navigation = useNavigation<any>()
    useFocusEffect(useCallback(() => {
      openTab(navigation, go)
    }, [navigation, go]))
    return <View style={{ flex: 1 }} />
  }
}

const JumpC1 = jump('c1')
const JumpC2 = jump('c2')
const JumpC4 = jump('c4')
const JumpM1 = jump('m1')
const JumpC5 = jump('c5')

const REAL: Record<string, ComponentType<any>> = {
  c1: JumpC1,
  c2: JumpC2,
  c3: ReceiptScreen,
  c4: JumpC4,
  c5: JumpC5,
  c6: NotificationsScreen,
  c7: SettingsScreen,
  c8: PaymentsScreen,
  t1: PickupScreen,
  t2: PinScreen,
  t3: TariffScreen,
  t4: SearchScreen,
  t5: FoundScreen,
  t6: ArrivedScreen,
  t7: RidingScreen,
  t8: RateScreen,
  t9: CancelScreen,
  m1: JumpM1,
  m2: GroceryScreen,
  m3: CafesScreen,
  m4: MenuScreen,
  d1: PharmacyScreen,
  d2: FilterScreen,
  d3: DrugScreen,
  j1: GadgetsScreen,
  x1: HouseholdScreen,
  s1: CartScreen,
  s2: CheckoutScreen,
  s3: AcceptedScreen,
  s4: DeliveryScreen,
  s5: DeliveredScreen,
  i1: CityScreen,
  i2: TripsScreen,
  i3: OfferScreen,
  i4: OfferStatusScreen,
  i5: TicketScreen,
  p1: PeregonScreen,
  p2: CarScreen,
  p3: WalkScreen,
  p4: DriveScreen,
  p5: KeysScreen,
  y1: CargoScreen,
  y2: CargoOffersScreen,
  y3: CargoTrackScreen,
}

export default function MainNavigator() {
  return (
    <Stack.Navigator initialRouteName="dash" screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="dash" component={Dashboard} />
      {MAIN.map((name) => (
        <Stack.Screen key={name} name={name} component={REAL[name] ?? FrameScreen} />
      ))}
      <Stack.Screen name="account" component={AccountScreen} />
      <Stack.Screen name="places" component={SavedPlacesScreen} />
      <Stack.Screen name="favorites" component={FavoritesScreen} />
      <Stack.Screen name="flowers" component={FlowersScreen} />
    </Stack.Navigator>
  )
}
