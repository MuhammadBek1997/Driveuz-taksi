import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import RootNavigator from './src/navigation'
import { ThemeProvider, useTheme } from './src/ui/theme'
import { useAppFonts } from './src/ui/fonts'
import { OfflineBanner } from './src/ui/offline'
import { useAuthStore } from './src/store/authStore'
import { registerPush } from './src/services/push'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

function ThemedStatus() {
  const { dark } = useTheme()
  return <StatusBar style={dark ? 'light' : 'dark'} />
}

function Shell() {
  const token = useAuthStore((s) => s.token)
  // Haydovchi kirgach push bildirishnomaga ro'yxatdan o'tamiz.
  useEffect(() => {
    if (token) registerPush('uz')
  }, [token])
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemedStatus />
      <RootNavigator />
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
          <Shell />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
