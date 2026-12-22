import { Pressable, View } from 'react-native'
import { Text } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { Button, Card, CityMap, Header, Mark, Muted, Screen } from '../../ui/components'
import { useTheme } from '../../ui/theme'
import { useAuthStore } from '../../store/authStore'
import { usePrefs } from '../../store/prefsStore'

function Link({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable onPress={onPress}>
      <Card>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{title}</Text>
        {sub ? <Muted>{sub}</Muted> : null}
      </Card>
    </Pressable>
  )
}

export function TaxiHomeScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const user = useAuthStore((s) => s.user)
  const first = (user?.name || 'Eldor').split(' ')[0]
  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Mark size={36} />
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: colors.text, fontSize: 19, fontWeight: '700' }}>Good</Text>
          <View style={{ width: 10, height: 3, borderRadius: 2, backgroundColor: colors.yellow, marginHorizontal: 4 }} />
          <Text style={{ color: colors.text, fontSize: 19, fontWeight: '700' }}>drive</Text>
        </View>
        <Pressable onPress={() => navigation.navigate('Notices')} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 16 }}>🔔</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Profil')} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>EK</Text>
        </Pressable>
      </View>
      <Text style={{ color: colors.secondary, marginTop: 16, fontSize: 13 }}>{`Xayrli kech, ${first}`}</Text>
      <Text style={{ color: colors.text, fontSize: 27, fontWeight: '700', marginTop: 2 }}>Qayerga boramiz?</Text>
      <Pressable onPress={() => navigation.navigate('Address')} style={{ marginTop: 16, backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.secondary, fontSize: 11 }}>Qayerdan</Text>
            <Text style={{ color: colors.text, fontSize: 15, marginTop: 2 }}>Mustaqillik ko'chasi, 15</Text>
          </View>
          <Text style={{ color: colors.inkSoft, fontSize: 18 }}>›</Text>
        </View>
        <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 32 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.text }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.secondary, fontSize: 11 }}>Qayerga</Text>
            <Text style={{ color: colors.inkSoft, fontSize: 15, marginTop: 2 }}>Manzilni kiriting</Text>
          </View>
          <Text style={{ color: colors.accent, fontSize: 20, fontWeight: '700' }}>+</Text>
        </View>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('Address')} style={{ marginTop: 14, borderRadius: 22, overflow: 'hidden', backgroundColor: '#E6401C', padding: 16, minHeight: 150 }}>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 90, backgroundColor: '#FF8566' }} />
        <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 18 }}>🚕</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 28 }}>Taksi chaqirish</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Text style={{ color: '#E6401C', fontWeight: '700', fontSize: 12 }}>Ekonom · 3 daq</Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Text style={{ color: '#fff', fontSize: 12 }}>Komfort</Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
            <Text style={{ color: '#fff', fontSize: 12 }}>Biznes</Text>
          </View>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Pressable onPress={() => navigation.navigate('Peregon')} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 18, padding: 14, minHeight: 132 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.accent, fontWeight: '700' }}>◎</Text>
          </View>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, marginTop: 16 }}>Peregon</Text>
          <Text style={{ color: colors.secondary, fontSize: 12, marginTop: 4 }}>Mashinangizni haydovchi olib boradi</Text>
        </Pressable>
        <Pressable onPress={() => navigation.navigate('Intercity')} style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 18, padding: 14, minHeight: 132 }}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: colors.accent, fontWeight: '700' }}>⇄</Text>
          </View>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, marginTop: 16 }}>Shaharlararo</Text>
          <Text style={{ color: colors.secondary, fontSize: 12, marginTop: 4 }}>Narxni o'zingiz taklif qiling</Text>
        </Pressable>
      </View>
      <Pressable onPress={() => navigation.navigate('Cargo')} style={{ marginTop: 10, backgroundColor: colors.surface, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.accent, fontWeight: '700' }}>▣</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>Yuk tashish</Text>
          <Text style={{ color: colors.secondary, fontSize: 12, marginTop: 2 }}>Damas, Labo, Isuzu, KamAZ</Text>
        </View>
        <Text style={{ color: colors.inkSoft, fontSize: 18 }}>›</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {['Uy', 'Ish', 'Bozor'].map((place) => (
          <Pressable key={place} onPress={() => navigation.navigate('Address')} style={{ backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 }}>
            <Text style={{ color: colors.text, fontSize: 13 }}>{place}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

const TRIPS = [
  { id: '1', when: 'BUGUN', title: 'Komfort · Toshkent City Mall', price: '19 000 so\'m', detail: 'Mustaqillik 15 → Toshkent City Mall' },
  { id: '2', when: 'KECHA', title: 'Peregon · Malibu', price: '85 000 so\'m', detail: 'Chilonzor 9-kvartal' },
]

export function HistoryScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  return (
    <Screen scroll>
      <Header title="Tarix" />
      {TRIPS.map((trip) => (
        <View key={trip.id} style={{ marginTop: 12 }}>
          <Text style={{ color: colors.secondary, fontSize: 12, fontWeight: '700' }}>{trip.when}</Text>
          <View style={{ marginTop: 6 }}>
            <Link title={trip.title} sub={`${trip.detail} · ${trip.price}`} onPress={() => navigation.navigate('Receipt', trip)} />
          </View>
        </View>
      ))}
    </Screen>
  )
}

export function ReceiptScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  return (
    <Screen scroll>
      <Header title="Safar tafsiloti" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontWeight: '700', color: colors.text }}>Komfort</Text>
        <Muted>Mustaqillik ko'chasi, 15 → Toshkent City Mall</Muted>
        <Text style={{ marginTop: 10, fontWeight: '700', fontSize: 20 }}>19 000 so'm</Text>
        <Muted>Sardor · Chevrolet Cobalt · 01 A 777 BA</Muted>
        <Muted>Karta · GOOD20 qo'llandi</Muted>
      </Card>
    </Screen>
  )
}

const PLACES = [
  { group: 'Magazinlar', names: ['Makro', 'Havas', 'Korzinka'] },
  { group: 'Choyxonalar', names: ['Rayhon choyxona', 'Beshqozon'] },
  { group: 'Dorixonalar', names: ['Oxy Pharm', 'Grand Pharm'] },
]

export function PlacesScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  return (
    <Screen scroll>
      <Header title="Hamkorlar" />
      <View style={{ height: 180, borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
        <CityMap />
      </View>
      <Muted>Xarita o'rnida rasm. Do'konlar ro'yxati pastda.</Muted>
      {PLACES.map((group) => (
        <View key={group.group} style={{ marginTop: 16, gap: 8 }}>
          <Text style={{ color: colors.secondary, fontWeight: '700' }}>{group.group}</Text>
          {group.names.map((name) => (
            <Link key={name} title={name} sub="Chilonzor · ro'yxatdan ochiladi" onPress={() => navigation.navigate('Market')} />
          ))}
        </View>
      ))}
    </Screen>
  )
}

export function ProfileScreen() {
  const navigation = useNavigation<any>()
  const logout = useAuthStore((s) => s.logout)
  const user = useAuthStore((s) => s.user)
  return (
    <Screen scroll>
      <Header title="Profil" />
      <Card>
        <Text style={{ fontWeight: '700', fontSize: 18 }}>{user?.name || 'Eldor Komilov'}</Text>
        <Muted>{user?.phone || '+998 90 123 45 67'}</Muted>
      </Card>
      <View style={{ gap: 8, marginTop: 12 }}>
        <Link title="Bildirishnomalar" onPress={() => navigation.navigate('Notices')} />
        <Link title="Sozlamalar" onPress={() => navigation.navigate('Settings')} />
        <Link title="To'lov usullari" onPress={() => navigation.navigate('Payments')} />
        <Link title="Chiqish" sub="Hisob shu telefonda yopiladi" onPress={logout} />
      </View>
    </Screen>
  )
}

export function NoticesScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const items = [
    { when: 'BUGUN', text: 'Sardor 3 daqiqada yetib keladi' },
    { when: 'KECHA', text: 'Buyurtma #GD-48213 yetkazildi' },
  ]
  return (
    <Screen scroll>
      <Header title="Bildirishnomalar" onBack={() => navigation.goBack()} />
      {items.map((item) => (
        <View key={item.text} style={{ marginTop: 12 }}>
          <Text style={{ color: colors.secondary, fontSize: 12, fontWeight: '700' }}>{item.when}</Text>
          <Card><Text>{item.text}</Text></Card>
        </View>
      ))}
    </Screen>
  )
}

export function SettingsScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const dark = usePrefs((s) => s.dark)
  const toggleDark = usePrefs((s) => s.toggleDark)
  const lang = usePrefs((s) => s.lang)
  const setLang = usePrefs((s) => s.setLang)
  return (
    <Screen scroll>
      <Header title="Sozlamalar" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.secondary, fontWeight: '700', marginTop: 8 }}>BILDIRISHNOMALAR</Text>
      <Card><Text>Buyurtma holati yoqilgan</Text></Card>
      <Text style={{ color: colors.secondary, fontWeight: '700', marginTop: 16 }}>KO'RINISH</Text>
      <View style={{ marginTop: 8 }}>
        <Button title={dark ? "Yorug' rejim" : "Qorong'i rejim"} variant="secondary" onPress={toggleDark} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {(['UZ', 'RU'] as const).map((item) => (
          <Pressable key={item} onPress={() => setLang(item)} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: lang === item ? colors.accent : colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: lang === item ? '#fff' : colors.text, fontWeight: '700' }}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: colors.secondary, fontWeight: '700', marginTop: 16 }}>XAVFSIZLIK</Text>
      <Card><Muted>Sessiya shu qurilmada. Tashqi akkaunt ulanmagan.</Muted></Card>
    </Screen>
  )
}

export function PaymentsScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="To'lov usullari" onBack={() => navigation.goBack()} />
      <View style={{ gap: 8, marginTop: 8 }}>
        <Card><Text style={{ fontWeight: '700' }}>Karta · 4417</Text><Muted>Asosiy</Muted></Card>
        <Card><Text style={{ fontWeight: '700' }}>Naqd</Text><Muted>Haydovchiga</Muted></Card>
        <Card><Text style={{ fontWeight: '700' }}>Click</Text><Muted>Ulanish keyinroq</Muted></Card>
        <Card><Text style={{ fontWeight: '700' }}>Payme</Text><Muted>Ulanish keyinroq</Muted></Card>
      </View>
    </Screen>
  )
}
