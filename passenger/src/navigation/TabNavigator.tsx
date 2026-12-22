import { Pressable, Text, View } from 'react-native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { HistoryScreen, PlacesScreen, ProfileScreen, TaxiHomeScreen } from '../flows/good/Shell'
import { MarketHomeScreen } from '../flows/good/Services'
import { useTheme } from '../ui/theme'

const Tab = createBottomTabNavigator()

const TABS = [
  { name: 'Tarix', label: 'Tarix', component: HistoryScreen },
  { name: 'Xarita', label: 'Xarita', component: PlacesScreen },
  { name: 'Taksi', label: 'TAXI', component: TaxiHomeScreen },
  { name: 'Market', label: 'Marketplace', component: MarketHomeScreen },
  { name: 'Profil', label: 'Profil', component: ProfileScreen },
]

export default function TabNavigator() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Tab.Navigator
      initialRouteName="Taksi"
      screenOptions={{ headerShown: false, tabBarShowLabel: false }}
      tabBar={({ state, navigation }) => (
        <View style={{ backgroundColor: colors.canvas, paddingHorizontal: 12, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 8) }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', backgroundColor: colors.surface, borderRadius: 28, minHeight: 64, paddingBottom: 8, paddingTop: 8 }}>
            {TABS.map((tab, index) => {
              const focused = state.index === index
              const center = tab.name === 'Taksi'
              if (center) {
                return (
                  <Pressable key={tab.name} onPress={() => navigation.navigate(tab.name)} style={{ flex: 1, alignItems: 'center', marginTop: -26 }}>
                    <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.canvas }}>
                      <Text style={{ color: '#fff', fontSize: 18 }}>🚕</Text>
                    </View>
                    <Text style={{ color: colors.text, fontSize: 10, fontWeight: '800', marginTop: 2 }}>TAXI</Text>
                  </Pressable>
                )
              }
              return (
                <Pressable key={tab.name} onPress={() => navigation.navigate(tab.name)} style={{ flex: 1, alignItems: 'center', gap: 2, paddingBottom: 2 }}>
                  <View style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, borderColor: focused ? colors.accent : colors.secondary }} />
                  <Text style={{ color: focused ? colors.accent : colors.secondary, fontSize: 10 }}>{tab.label}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>
      )}
    >
      {TABS.map((tab) => <Tab.Screen key={tab.name} name={tab.name} component={tab.component} />)}
    </Tab.Navigator>
  )
}
