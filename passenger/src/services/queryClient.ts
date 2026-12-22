import { AppState, Platform } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

// React Native has no window focus/online events: wire them to AppState and NetInfo so
// active-order queries refetch when the app returns to the foreground or the network comes back.
focusManager.setEventListener((onFocus) => {
  const sub = AppState.addEventListener('change', (state) => {
    if (Platform.OS !== 'web') onFocus(state === 'active')
  })
  return () => sub.remove()
})

onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => {
    setOnline(state.isConnected !== false)
  }),
)
