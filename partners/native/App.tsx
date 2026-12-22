import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DeskScreen, FinanceScreen, HandoffScreen, JoinScreen, OrderScreen } from './src/screens'
import { RootStack } from './src/navigation/types'
import { usePartner } from './src/store'

const Stack = createNativeStackNavigator<RootStack>()

export default function App() {
  const session = usePartner((s) => s.session)

  if (!session) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <JoinScreen />
      </SafeAreaProvider>
    )
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Desk" component={DeskScreen} />
            <Stack.Screen name="Order" component={OrderScreen} />
            <Stack.Screen name="Handoff" component={HandoffScreen} />
            <Stack.Screen name="Finance" component={FinanceScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
