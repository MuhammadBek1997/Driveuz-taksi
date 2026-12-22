import { Pressable, StyleSheet, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { SvgXml } from 'react-native-svg'
import { Text } from './fonts'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { useTheme } from './theme'

const ICONS: Record<string, string> = {
  home: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M3 10.5 12 3l9 7.5" stroke="COL" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" stroke="COL" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.5 21v-6h5v6" stroke="COL" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  orders: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="5" y="3" width="14" height="18" rx="2" stroke="COL" stroke-width="1.8"/><path d="M9 8h6M9 12h6M9 16h4" stroke="COL" stroke-width="1.8" stroke-linecap="round"/></svg>',
  earn: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="13" rx="2.5" stroke="COL" stroke-width="1.8"/><path d="M3 10h18" stroke="COL" stroke-width="1.8"/><circle cx="16.5" cy="14.5" r="1.3" fill="COL"/></svg>',
  profile: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.4" stroke="COL" stroke-width="1.8"/><path d="M5.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" stroke="COL" stroke-width="1.8" stroke-linecap="round"/></svg>',
}

const TABS = [
  { key: 'home', label: 'Asosiy', route: 'Home' },
  { key: 'orders', label: 'Buyurtmalar', route: 'Bids' },
  { key: 'earn', label: 'Daromad', route: 'Earn' },
  { key: 'profile', label: 'Profil', route: 'Profile' },
] as const

export function DriverTabs({ active }: { active: string }) {
  const { colors, dark } = useTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation<any>()
  return (
    <View
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 0,
        flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-around',
        paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12),
        borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.06)',
      }}
    >
      <BlurView intensity={60} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      {/* Kontrast qatlami — blur ishlamaganda ham o'qilishi uchun */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: dark ? 'rgba(31,41,55,0.62)' : 'rgba(255,255,255,0.62)' }} />
      {TABS.map((tab) => {
        const on = tab.key === active
        const col = on ? '#E6401C' : colors.secondary
        return (
          <Pressable
            key={tab.key}
            onPress={() => !on && navigation.navigate(tab.route)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
            style={{ alignItems: 'center', gap: 4, minWidth: 64 }}
          >
            <SvgXml xml={ICONS[tab.key].replace(/COL/g, col)} width={24} height={24} />
            <Text style={{ fontSize: 10, color: col, fontWeight: on ? '700' : '400' }}>{tab.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}
