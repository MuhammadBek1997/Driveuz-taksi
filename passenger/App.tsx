import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { NavigationBar } from 'expo-navigation-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClientProvider } from '@tanstack/react-query'
import RootNavigator from './src/navigation'
import { ThemeProvider, useTheme } from './src/ui/theme'
import { useAppFonts } from './src/ui/fonts'
import { OfflineBanner } from './src/ui/offline'
import { bootAuth, useAuthStore } from './src/store/authStore'
import { usePrefs } from './src/store/prefsStore'
import { registerPush } from './src/services/push'
import { queryClient } from './src/services/queryClient'

// Tokens live in SecureStore: read them before the first navigation render.
bootAuth()

function ThemedStatus() {
  const { dark } = useTheme()
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <NavigationBar hidden />
    </>
  )
}

function ThemedApp() {
  const { colors } = useTheme()
  const token = useAuthStore((s) => s.token)
  const lang = usePrefs((s) => s.lang)
  const ready = useAuthStore((s) => s.ready)

  // Foydalanuvchi kirgach push bildirishnomaga ro'yxatdan o'tamiz.
  useEffect(() => {
    if (token) registerPush(lang.toLowerCase())
  }, [token, lang])

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ThemedStatus />
      {ready ? <RootNavigator /> : null}
      <OfflineBanner />
    </GestureHandlerRootView>
  )
}

export default function App() {
  const fontsLoaded = useAppFonts()
  if (!fontsLoaded) return null
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ThemedApp />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
