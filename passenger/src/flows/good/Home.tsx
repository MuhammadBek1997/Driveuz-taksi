import { Image, Pressable, ScrollView, View, ViewStyle } from 'react-native'
import { Text } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { homeSvg } from '../../ui/homeSvg'
import { useAuthStore } from '../../store/authStore'
import { usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { t } from '../../ui/copy'
import { openTab, useInDash } from '../../store/dashStore'
import { ClientTabs } from './Client'
import { taxiHeroImage } from '../../ui/taxiAssets'
import { BrandLockup } from '../../ui/brandAssets'

function Icon({ bag, name, style }: { bag: Record<string, string>; name: string; style?: ViewStyle }) {
  const p = usePaint()
  const xml = bag[name]
  const width = Number(xml.match(/width="([\d.]+)"/)?.[1] ?? 0)
  const height = Number(xml.match(/height="([\d.]+)"/)?.[1] ?? 0)
  const keep = name === 'dash' || name === 'arr' || name === 'tabTaxi'
  return (
    <View style={style} pointerEvents="none">
      <SvgXml xml={toneIcon(xml, p.dark && !keep)} width={width} height={height} />
    </View>
  )
}

function greeting(lang: 'UZ' | 'CY' | 'RU' | 'EN') {
  const hour = new Date().getHours()
  if (hour < 12) return t(lang, 'morn')
  if (hour < 18) return t(lang, 'day')
  return t(lang, 'eve')
}

const PLACES = [
  { icon: 'home', key: 'home', label: '' },
  { icon: 'work', key: 'work', label: '' },
  { icon: 'star', key: 'market', label: 'Oloy bozori' },
] as const

export function HomeScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const inDash = useInDash()
  const insets = useSafeAreaInsets()
  const user = useAuthStore((s) => s.user)
  const lang = usePrefs((s) => s.lang)
  const first = user?.name.split(' ')[0] || 'Eldor'
  const initials = (user?.name || 'Eldor Komilov')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  function openTaxi(place?: string) {
    const dest = place?.trim()
    navigation.navigate('t1', { to: dest || undefined })
  }

  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 108 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <BrandLockup variant={p.dark ? 'dark' : 'light'} width={132} />
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => navigation.navigate('c6')} hitSlop={6} accessibilityRole="button" accessibilityLabel="Notifications">
            <Icon bag={homeSvg} name="bell" />
          </Pressable>
          <Pressable
            onPress={() => openTab(navigation, 'c5')}
            accessibilityRole="button"
            accessibilityLabel="Profile"
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}
          >
            <Text style={{ color: p.onTeal, fontSize: 13, lineHeight: 16, fontWeight: '700' }}>{initials}</Text>
          </Pressable>
        </View>

        <Text style={{ color: p.muted, fontSize: 13, lineHeight: 16, marginTop: 16 }}>{greeting(lang)}, {first}</Text>
        <Text style={{ color: p.ink, fontSize: 22, lineHeight: 28, fontWeight: '700', marginTop: 4 }}>{t(lang, 'homeHint')}</Text>

        <Pressable
          onPress={() => openTaxi()}
          accessibilityRole="button"
          accessibilityLabel={t(lang, 'taxi')}
          style={{
            marginTop: 18,
            borderRadius: 22,
            overflow: 'hidden',
            minHeight: 168,
            backgroundColor: p.tealDeep,
          }}
        >
          <Image
            source={taxiHeroImage}
            resizeMode="contain"
            style={{ position: 'absolute', right: -8, bottom: -6, width: 168, height: 168 }}
          />
          <View style={{ padding: 18, minHeight: 168, justifyContent: 'space-between' }}>
            <Icon bag={homeSvg} name="arr" />
            <View style={{ maxWidth: '58%' }}>
              <Text style={{ color: '#fff', fontSize: 20, lineHeight: 24, fontWeight: '700' }}>{t(lang, 'taxi')}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 17, marginTop: 6 }}>{t(lang, 'taxiSub')}</Text>
            </View>
          </View>
        </Pressable>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <ServiceCard icon="peregon" title={t(lang, 'peregon')} text={t(lang, 'peregonSub')} onPress={() => navigation.navigate('p1')} />
          <ServiceCard icon="city" title={t(lang, 'city')} text={t(lang, 'citySub')} onPress={() => navigation.navigate('i1')} />
        </View>

        <Pressable onPress={() => navigation.navigate('y1')} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', minHeight: 64 }}>
          <Icon bag={homeSvg} name="cargo" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: p.ink, fontSize: 15, lineHeight: 18, fontWeight: '700' }}>{t(lang, 'cargo')}</Text>
            <Text style={{ color: p.muted, fontSize: 12, lineHeight: 15, marginTop: 3 }}>{t(lang, 'cargoSub')}</Text>
          </View>
          <Icon bag={homeSvg} name="cargoChev" />
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
          {PLACES.map((place) => (
            <Pressable
              key={place.key}
              onPress={() => openTaxi(place.label || t(lang, place.key))}
              style={{ height: 44, paddingHorizontal: 14, borderRadius: 16, backgroundColor: p.card, flexDirection: 'row', alignItems: 'center', gap: 6 }}
            >
              <Icon bag={homeSvg} name={place.icon} />
              <Text style={{ color: p.ink, fontSize: 13, lineHeight: 16 }}>{place.label || t(lang, place.key)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </ScrollView>

      {inDash ? null : <ClientTabs active="c1" />}
    </View>
  )
}

function ServiceCard({ icon, title, text, onPress }: { icon: string; title: string; text: string; onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ flex: 1, backgroundColor: p.card, borderRadius: 16, padding: 14, minHeight: 137 }}>
      <Icon bag={homeSvg} name={icon} />
      <Text style={{ color: p.ink, fontSize: 15, lineHeight: 18, fontWeight: '700', marginTop: 14 }}>{title}</Text>
      <Text style={{ color: p.muted, fontSize: 12, lineHeight: 15, marginTop: 5 }}>{text}</Text>
    </Pressable>
  )
}
