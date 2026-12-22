import { createNativeStackNavigator } from '@react-navigation/native-stack'
import PhoneScreen from '../screens/auth/PhoneScreen'
import OtpScreen from '../screens/auth/OtpScreen'
import { CourierJoinScreen, DriveJoinScreen, ReviewScreen } from '../flows/good/Drive'

export type AuthStackParamList = {
  Phone: undefined
  Otp: { phone: string; requestId: string; resendAfterSec: number }
  Join: undefined
  CourierJoin: undefined
  Review: undefined
}

const Stack = createNativeStackNavigator<AuthStackParamList>()

export default function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Phone">
      <Stack.Screen name="Phone" component={PhoneScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="Join" component={DriveJoinScreen} />
      <Stack.Screen name="CourierJoin" component={CourierJoinScreen} />
      <Stack.Screen name="Review" component={ReviewScreen} />
    </Stack.Navigator>
  )
}
