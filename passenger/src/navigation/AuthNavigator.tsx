import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { IntroScreen, LanguageScreen, LocationScreen, NameScreen, PhoneScreen, RoleScreen, SmsScreen, SplashScreen, WelcomeScreen } from '../flows/good/Login'
import { BizDocsScreen, BizHoursScreen, BizInfoScreen, BizTypeScreen, CourierGearScreen, CourierPersonalScreen, CourierScheduleScreen, DistrictScreen, DriverCarScreen, DriverPayScreen, DriverPersonalScreen, InterestsScreen, PlacesScreen, SentScreen } from '../flows/good/Kirish'

const Stack = createNativeStackNavigator()

export default function AuthNavigator() {
  return (
    <Stack.Navigator initialRouteName="a1" screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="a1" component={SplashScreen} />
      <Stack.Screen name="a2" component={LanguageScreen} />
      <Stack.Screen name="a3" component={IntroScreen} />
      <Stack.Screen name="a4" component={PhoneScreen} />
      <Stack.Screen name="a5" component={SmsScreen} />
      <Stack.Screen name="a6" component={NameScreen} />
      <Stack.Screen name="a7" component={LocationScreen} />
      <Stack.Screen name="a8" component={RoleScreen} />
      <Stack.Screen name="m1" component={DistrictScreen} />
      <Stack.Screen name="m2" component={PlacesScreen} />
      <Stack.Screen name="m3" component={InterestsScreen} />
      <Stack.Screen name="h1" component={DriverPersonalScreen} />
      <Stack.Screen name="h3" component={DriverCarScreen} />
      <Stack.Screen name="h4" component={DriverPayScreen} />
      <Stack.Screen name="q1" component={CourierPersonalScreen} />
      <Stack.Screen name="q3" component={CourierScheduleScreen} />
      <Stack.Screen name="q4" component={CourierGearScreen} />
      <Stack.Screen name="b1" component={BizTypeScreen} />
      <Stack.Screen name="b2" component={BizInfoScreen} />
      <Stack.Screen name="b3" component={BizHoursScreen} />
      <Stack.Screen name="b4" component={BizDocsScreen} />
      <Stack.Screen name="sent" component={SentScreen} />
      <Stack.Screen name="a9" component={WelcomeScreen} />
    </Stack.Navigator>
  )
}
