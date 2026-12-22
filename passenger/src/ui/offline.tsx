import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import NetInfo from '@react-native-community/netinfo'
import { Text } from './fonts'
import { usePaint } from './theme'

// Internet aloqasi bor-yo'qligini real vaqtda kuzatadi.
export function useOnline() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      // isInternetReachable null bo'lsa (hali aniqlanmagan) — ulangan deb hisoblaymiz.
      const reachable = state.isInternetReachable
      setOnline(Boolean(state.isConnected) && reachable !== false)
    })
    return () => unsub()
  }, [])
  return online
}

// Aloqa uzilganda ekran tepasida ko'rinadigan global banner.
export function OfflineBanner() {
  const online = useOnline()
  const insets = useSafeAreaInsets()
  const p = usePaint()
  if (online) return null
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1000,
        paddingTop: insets.top + 6, paddingBottom: 8, paddingHorizontal: 16,
        backgroundColor: p.danger, alignItems: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>Internet aloqasi yo‘q</Text>
    </View>
  )
}
