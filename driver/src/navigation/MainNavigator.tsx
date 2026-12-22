import { createNativeStackNavigator } from '@react-navigation/native-stack'
import {
  BidsScreen,
  CargoAskScreen,
  CargoCheckScreen,
  CargoDoneScreen,
  CashScreen,
  CodeScreen,
  CourierEarnScreen,
  CourierHomeScreen,
  CourierOfferScreen,
  DriveHomeScreen,
  DropScreen,
  EarnScreen,
  HelpScreen,
  NewRideScreen,
  OfferScreen,
  PickupScreen,
  ProfileScreen,
  VehicleDocsScreen,
  StorePickupScreen,
  TripScreen,
} from '../flows/good/Drive'

const Stack = createNativeStackNavigator()

export default function MainNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={DriveHomeScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="VehicleDocs" component={VehicleDocsScreen} />
      <Stack.Screen name="Help" component={HelpScreen} />
      <Stack.Screen name="Offer" component={OfferScreen} />
      <Stack.Screen name="Pickup" component={PickupScreen} />
      <Stack.Screen name="Trip" component={TripScreen} />
      <Stack.Screen name="Cash" component={CashScreen} />
      <Stack.Screen name="Earn" component={EarnScreen} />
      <Stack.Screen name="NewRide" component={NewRideScreen} />
      <Stack.Screen name="Bids" component={BidsScreen} />
      <Stack.Screen name="CourierHome" component={CourierHomeScreen} />
      <Stack.Screen name="CourierOffer" component={CourierOfferScreen} />
      <Stack.Screen name="StorePickup" component={StorePickupScreen} />
      <Stack.Screen name="Drop" component={DropScreen} />
      <Stack.Screen name="Code" component={CodeScreen} />
      <Stack.Screen name="CourierEarn" component={CourierEarnScreen} />
      <Stack.Screen name="CargoAsk" component={CargoAskScreen} />
      <Stack.Screen name="CargoCheck" component={CargoCheckScreen} />
      <Stack.Screen name="CargoDone" component={CargoDoneScreen} />
    </Stack.Navigator>
  )
}
