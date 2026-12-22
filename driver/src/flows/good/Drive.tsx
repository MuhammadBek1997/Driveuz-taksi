import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Linking, Pressable, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import * as Location from 'expo-location'
import { Text } from '../../ui/fonts'
import { SvgXml, Svg, Circle } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useNavigation } from '@react-navigation/native'
import { Button, Card, Field, Header, Screen } from '../../ui/components'
import { LiveMap } from '../../ui/LiveMap'
import { MapChrome } from '../../ui/mapChrome'
import { DriverTabs } from '../../ui/DriverTabs'
import { StateCard } from '../../ui/states'
import { useTheme } from '../../ui/theme'
import { useAuthStore } from '../../store/authStore'
import { useTripStore } from '../../store/tripStore'
import { toApiMessage } from '../../services/auth'
import {
  acceptOffer,
  arriveDropoffOrder,
  arriveOrder,
  cashReceivedOrder,
  completeDeliveryOrder,
  completeOrder,
  declineOffer,
  formatSom,
  getBalance,
  getCurrentOffer,
  getCurrentOrder,
  ensureExecutorProfile,
  getShift,
  goOffline,
  goOnline,
  isDeliveryOrder,
  listIntercityRequests,
  listVehicles,
  pickupOrder,
  postLocations,
  shiftModeFor,
  startOrder,
  type IntercityFeedItem,
} from '../../services/executor'
import { captureProofPhoto, uploadDeliveryPhoto } from '../../services/photos'
import { getSupportContact, type SupportChannel } from '../../services/support'

function Muted({ children }: { children: string }) {
  const { colors } = useTheme()
  return <Text style={{ color: colors.secondary, fontSize: 13 }}>{children}</Text>
}

function Row({ title, sub, onPress }: { title: string; sub?: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <Card>
        <Text style={{ fontWeight: '700' }}>{title}</Text>
        {sub ? <Muted>{sub}</Muted> : null}
      </Card>
    </Pressable>
  )
}

const SERVICES = [
  { id: 'taxi', title: 'Taksi', sub: "Shahar ichida yo'lovchi tashish" },
  { id: 'peregon', title: 'Peregon', sub: 'Mijoz mashinasini haydash' },
  { id: 'intercity', title: 'Shaharlararo', sub: "Reys e'lon qilish, narx kelishish" },
]

export function DriveJoinScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [on, setOn] = useState<Record<string, boolean>>({ taxi: true, peregon: false, intercity: false })
  return (
    <Screen scroll footer={<Button title="Davom etish" onPress={() => navigation.navigate('Review')} />}>
      <Header title="Haydovchi bo'lish" />
      <Muted>2-qadam · 4 dan</Muted>
      <Text style={{ fontSize: 22, fontWeight: '800', marginTop: 8 }}>Qaysi xizmatda ishlaysiz?</Text>
      <View style={{ gap: 8, marginTop: 12 }}>
        {SERVICES.map((item) => (
          <Pressable key={item.id} onPress={() => setOn((s) => ({ ...s, [item.id]: !s[item.id] }))}>
            <Card style={{ borderColor: on[item.id] ? colors.accent : colors.border }}>
              <Text style={{ fontWeight: '800' }}>{item.title}</Text>
              <Muted>{item.sub}</Muted>
            </Card>
          </Pressable>
        ))}
      </View>
      <Text style={{ marginTop: 16, fontWeight: '700', color: colors.secondary }}>HUJJATLAR</Text>
      <Card><Muted>Yana 1 ta hujjat yuklang. Fayl tarmoqqa ketmaydi.</Muted></Card>
      <View style={{ marginTop: 12 }}>
        <Button title="Kuryer bo'lish" variant="secondary" onPress={() => navigation.navigate('CourierJoin')} />
      </View>
    </Screen>
  )
}

export function CourierJoinScreen() {
  const navigation = useNavigation<any>()
  const [kind, setKind] = useState('Moto')
  const { colors } = useTheme()
  return (
    <Screen scroll footer={<Button title="Davom etish" onPress={() => navigation.navigate('Review')} />}>
      <Header title="Kuryer bo'lish" onBack={() => navigation.goBack()} />
      <Text style={{ fontWeight: '800', fontSize: 20 }}>Qanday yetkazasiz?</Text>
      <View style={{ gap: 8, marginTop: 12 }}>
        {['Piyoda', 'Velosiped', 'Moto', 'Avto'].map((item) => (
          <Pressable key={item} onPress={() => setKind(item)}>
            <Card style={{ borderColor: kind === item ? colors.accent : colors.border }}><Text>{item}</Text></Card>
          </Pressable>
        ))}
      </View>
      <Text style={{ marginTop: 12, fontWeight: '700', color: colors.secondary }}>TRANSPORT MA'LUMOTI</Text>
      <Card><Muted>{`${kind} · raqam keyinroq kiritiladi`}</Muted></Card>
    </Screen>
  )
}

export function ReviewScreen() {
  return (
    <Screen>
      <Header title="Tekshiruv" />
      <Text style={{ fontSize: 22, fontWeight: '800' }}>Hujjatlar tekshirilmoqda</Text>
      <Muted>Holat operator tekshiruvidan keyin yangilanadi.</Muted>
      <View style={{ marginTop: 16 }}>
        <Card><Text>Hujjatlar yuborilgach, tekshiruv natijasi shu yerda ko‘rinadi.</Text></Card>
      </View>
    </Screen>
  )
}

// Stat karta ikonkalari (24x24, stroke 1.8, to'q sariq)
const STAT_ICON: Record<string, string> = {
  today: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="5" width="17" height="16" rx="2.5" stroke="#FF5A36" stroke-width="1.8"/><path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="#FF5A36" stroke-width="1.8" stroke-linecap="round"/></svg>',
  trips: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 19V7a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v10a3 3 0 0 0 3 3h0a3 3 0 0 0 3-3V5" stroke="#FF5A36" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="19" r="2" fill="#FF5A36"/><circle cx="18" cy="5" r="2" fill="#FF5A36"/></svg>',
  rating: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 3.5l2.6 5.3 5.9.85-4.25 4.15 1 5.85L12 16.9l-5.25 2.75 1-5.85L3.5 9.65l5.9-.85L12 3.5z" stroke="#FF5A36" stroke-width="1.8" stroke-linejoin="round"/></svg>',
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, elevation: 2, shadowColor: '#0F1729', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <SvgXml xml={STAT_ICON[icon]} width={18} height={18} />
        <Text style={{ fontSize: 11, color: colors.secondary }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 4 }}>{value}</Text>
    </View>
  )
}

export function DriveHomeScreen() {
  const navigation = useNavigation<any>()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const driver = useAuthStore((s) => s.driver)
  const setOffer = useTripStore((s) => s.setOffer)
  const setOrder = useTripStore((s) => s.setOrder)
  const [online, setOnline] = useState(false)
  const [busy, setBusy] = useState(false)
  const [statusLine, setStatusLine] = useState('Ishni boshlash uchun yoqing')
  const offerShown = useRef<string | null>(null)
  const name = driver?.name || 'Haydovchi'
  const initials = name.split(' ').slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')

  const syncShift = useCallback(async () => {
    try {
      const shift = await getShift()
      const isOnline = shift.status === 'online'
      setOnline(isOnline)
      setStatusLine(isOnline ? 'Buyurtmalar kutilmoqda…' : 'Ishni boshlash uchun yoqing')
    } catch {
      // shift 404 — offline deb qabul
      setOnline(false)
    }
  }, [])

  useEffect(() => {
    void syncShift()
  }, [syncShift])

  // Faol buyurtma / taklif poll (WS kelguncha).
  useEffect(() => {
    if (!online) return undefined
    let cancelled = false
    const tick = async () => {
      try {
        const order = await getCurrentOrder()
        if (cancelled) return
        if (order) {
          setOrder(order)
          const delivery = isDeliveryOrder(order)
          if (order.state === 'assigned' || order.state === 'arrived') navigation.navigate(delivery ? 'StorePickup' : 'Pickup')
          else if (order.state === 'in_progress') navigation.navigate(delivery ? 'Drop' : 'Trip')
          else if (order.state === 'at_dropoff') navigation.navigate('Code')
          return
        }
        const offer = await getCurrentOffer()
        if (cancelled || !offer) return
        if (offerShown.current === offer.id) return
        offerShown.current = offer.id
        setOffer(offer)
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        navigation.navigate('Offer')
      } catch {
        // ignore transient poll errors
      }
    }
    void tick()
    const timer = setInterval(() => { void tick() }, 4000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [online, navigation, setOffer, setOrder])

  useEffect(() => {
    if (!online) return undefined
    let cancelled = false
    const tick = async () => {
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        if (cancelled) return
        await postLocations([{
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          at: new Date().toISOString(),
          speed: pos.coords.speed != null && pos.coords.speed >= 0 && pos.coords.speed <= 100 ? pos.coords.speed : null,
          heading: pos.coords.heading != null && pos.coords.heading >= 0 && pos.coords.heading < 360 ? pos.coords.heading : null,
        }])
      } catch {
        // joylashuv yuborilmasa keyingi urinish
      }
    }
    void tick()
    const timer = setInterval(() => { void tick() }, 4000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [online])

  const toggleOnline = async () => {
    if (busy) return
    Haptics.selectionAsync()
    setBusy(true)
    try {
      if (online) {
        await goOffline()
        setOnline(false)
        setStatusLine('Ishni boshlash uchun yoqing')
        offerShown.current = null
      } else {
        await ensureExecutorProfile(driver?.name ?? 'Haydovchi')
        const vehicles = await listVehicles()
        const vehicle = vehicles.find((item) => item.status === 'active') ?? vehicles[0]
        if (!vehicle) {
          Alert.alert('Mashina yo‘q', 'Liniyaga chiqish uchun transport qo‘shilishi va skill tasdiqlanishi kerak. Profil → Mashina va hujjatlar.')
          return
        }
        const perm = await Location.requestForegroundPermissionsAsync()
        if (perm.status !== 'granted') {
          Alert.alert('GPS', 'Liniyaga chiqish uchun joylashuv ruxsati kerak.')
          return
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
        await goOnline({
          mode: shiftModeFor(vehicle.vehicleClass),
          vehicleId: vehicle.id,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        })
        setOnline(true)
        setStatusLine('Buyurtmalar kutilmoqda…')
      }
    } catch (err) {
      Alert.alert('Liniya', toApiMessage(err))
      await syncShift()
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <LiveMap bottomInset={150} />

      <MapChrome style={{ position: 'absolute', top: insets.top + 8, left: 14, right: 14, backgroundColor: colors.surface, borderRadius: 16, padding: 10, flexDirection: 'row', alignItems: 'center', elevation: 4, shadowColor: '#0F1729', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E6F0FC', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#2F7FE0' }}>{initials}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.text }}>{online ? 'Liniyadasiz' : 'Liniyada emassiz'}</Text>
          <Text style={{ fontSize: 11.5, color: online ? colors.success : colors.secondary, marginTop: 1 }}>
            {busy ? 'Kuting…' : statusLine}
          </Text>
        </View>
        <Pressable
          onPress={() => { void toggleOnline() }}
          accessibilityRole="switch"
          accessibilityState={{ checked: online }}
          accessibilityLabel={online ? 'Liniyadan chiqish' : 'Liniyaga chiqish'}
          style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: online ? colors.success : colors.border, justifyContent: 'center', padding: 3 }}
        >
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', alignSelf: online ? 'flex-end' : 'flex-start' }} />
        </Pressable>
      </MapChrome>

      <MapChrome style={{ position: 'absolute', left: 14, right: 14, bottom: insets.bottom + 72, flexDirection: 'row', gap: 8 }}>
        <StatCard icon="today" label="Bugun" value="—" />
        <StatCard icon="trips" label="Safarlar" value="—" />
        <StatCard icon="rating" label="Reyting" value="—" />
      </MapChrome>

      <DriverTabs active="home" />
    </View>
  )
}

function TimerRing({ seconds, total }: { seconds: number; total: number }) {
  const { colors } = useTheme()
  const r = 26
  const c = 2 * Math.PI * r
  const offset = c * (1 - seconds / total)
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={56} height={56} style={{ position: 'absolute' }}>
        <Circle cx={28} cy={28} r={r} stroke={colors.border} strokeWidth={4} fill="none" />
        <Circle cx={28} cy={28} r={r} stroke="#FF5A36" strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset} transform="rotate(-90 28 28)" />
      </Svg>
      <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>{seconds}</Text>
    </View>
  )
}

function RoutePoint({ color, label, place, eta }: { color: string; label: string; place: string; eta: string }) {
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginTop: 5, marginRight: 10 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, color: colors.secondary }}>{label}</Text>
        <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.text, marginTop: 1 }}>{place}</Text>
      </View>
      <Text style={{ fontSize: 11.5, color: colors.secondary }}>{eta}</Text>
    </View>
  )
}

export function OfferScreen() {
  const navigation = useNavigation<any>()
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const offer = useTripStore((s) => s.offer)
  const setOffer = useTripStore((s) => s.setOffer)
  const setOrder = useTripStore((s) => s.setOrder)
  const [left, setLeft] = useState(15)
  const [busy, setBusy] = useState(false)

  const totalSec = offer?.expiresAt
    ? Math.max(5, Math.round((Date.parse(offer.expiresAt) - Date.now()) / 1000))
    : 15

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setLeft(totalSec)
  }, [totalSec])

  useEffect(() => {
    if (left <= 0) {
      navigation.goBack()
      return
    }
    const t = setTimeout(() => setLeft((v) => v - 1), 1000)
    return () => clearTimeout(t)
  }, [left, navigation])

  const priceText = offer?.price ? formatSom(offer.price.amount) : '—'
  const fromText = offer?.from
    ? `${offer.from.lat.toFixed(4)}, ${offer.from.lon.toFixed(4)}`
    : '—'
  const toText = offer?.to
    ? `${offer.to.lat.toFixed(4)}, ${offer.to.lon.toFixed(4)}`
    : '—'
  const kind = offer?.delivery ? 'Yetkazib berish' : 'Taksi'

  if (!offer) {
    return (
      <Screen>
        <Header title="Taklif" onBack={() => navigation.goBack()} />
        <StateCard icon="📋" title="Taklif yo‘q" body="Yangi taklif serverdan kelganda shu yerda ochiladi." actionLabel="Asosiy" onAction={() => navigation.navigate('Home')} />
      </Screen>
    )
  }

  const onDecline = async () => {
    if (busy || !offer) return
    setBusy(true)
    try {
      await declineOffer(offer.id)
      setOffer(null)
      navigation.goBack()
    } catch (err) {
      Alert.alert('Rad etish', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const onAccept = async () => {
    if (busy || !offer) return
    setBusy(true)
    try {
      await acceptOffer(offer.id)
      const order = await getCurrentOrder()
      setOrder(order)
      setOffer(null)
      navigation.navigate(isDeliveryOrder(order) || offer.delivery ? 'StorePickup' : 'Pickup')
    } catch (err) {
      Alert.alert('Qabul', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <LiveMap bottomInset={380} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16), shadowColor: '#0F1729', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: -8 }, elevation: 20 }}>
        <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: 14 }} />

        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <View style={{ alignSelf: 'flex-start', backgroundColor: colors.accentSoft, borderRadius: 11, paddingHorizontal: 9, paddingVertical: 4 }}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#E6401C' }}>{kind}</Text>
            </View>
            <Text style={{ fontSize: 30, lineHeight: 36, fontWeight: '700', color: colors.text, marginTop: 8 }}>{priceText}</Text>
          </View>
          <TimerRing seconds={left} total={totalSec} />
        </View>

        <View style={{ backgroundColor: colors.canvas, borderRadius: 16, padding: 14, gap: 12, marginTop: 14 }}>
          <RoutePoint color="#FF5A36" label="Olib ketish" place={fromText} eta="" />
          <RoutePoint color={colors.navy} label="Manzil" place={toText} eta="" />
        </View>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
          <Pressable onPress={() => { void onDecline() }} style={{ flex: 1, height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{busy ? '…' : 'Rad etish'}</Text>
          </Pressable>
          <Pressable onPress={() => { void onAccept() }} style={{ flex: 1.3, height: 54, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#FFFFFF' }}>{busy ? '…' : 'Qabul qilish'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

export function PickupScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const setOrder = useTripStore((s) => s.setOrder)
  const [busy, setBusy] = useState(false)
  const pickup = order?.from
    ? `${order.from.lat.toFixed(4)}, ${order.from.lon.toFixed(4)}`
    : '—'

  const onArrive = async () => {
    if (busy || !order) return
    setBusy(true)
    try {
      if (order.state === 'assigned') {
        const next = await arriveOrder(order.id, order.version)
        if (next) setOrder(next)
      }
      const current = await getCurrentOrder()
      if (current?.state === 'arrived') {
        const started = await startOrder(current.id, current.version)
        if (started) setOrder(started)
      }
      const latest = await getCurrentOrder()
      if (latest) setOrder(latest)
      if (latest?.state === 'in_progress') navigation.navigate('Trip')
    } catch (err) {
      Alert.alert('Yetib keldim', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!order) {
    return (
      <Screen>
        <Header title="Mijozga yo'l" onBack={() => navigation.goBack()} />
        <StateCard icon="📋" title="Faol buyurtma yo‘q" body="Buyurtma serverdan kelganda shu yerda ochiladi." actionLabel="Asosiy" onAction={() => navigation.navigate('Home')} />
      </Screen>
    )
  }

  return (
    <Screen footer={<Button title={busy ? '…' : 'Yetib keldim'} onPress={() => { void onArrive() }} />}>
      <Header title="Mijozga yo'l" onBack={() => navigation.goBack()} />
      <View style={{ height: 180, borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
        <LiveMap bottomInset={0} />
      </View>
      <Text style={{ fontSize: 22, fontWeight: '800' }}>{order.state}</Text>
      <Muted>{pickup}</Muted>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '800' }}>{order.price ? formatSom(order.price.amount) : '—'}</Text>
          <Muted>{`Buyurtma: ${order.id.slice(0, 8)}`}</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function TripScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const dropoff = order?.to
    ? `${order.to.lat.toFixed(4)}, ${order.to.lon.toFixed(4)}`
    : 'Manzil'
  return (
    <Screen footer={<Button title="Yakunlash" onPress={() => navigation.navigate('Cash')} />}>
      <Header title="Safarda" />
      <Text style={{ fontSize: 22, fontWeight: '800' }}>{dropoff}</Text>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>{order?.price ? formatSom(order.price.amount) : '—'}</Text>
      <Muted>{order?.state || 'in_progress'}</Muted>
    </Screen>
  )
}

export function CashScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const setOrder = useTripStore((s) => s.setOrder)
  const clear = useTripStore((s) => s.clear)
  const [busy, setBusy] = useState(false)
  const [stars, setStars] = useState(5)
  const priceText = order?.price ? formatSom(order.price.amount) : '—'

  const onDone = async () => {
    if (busy || !order) return
    setBusy(true)
    try {
      let current = order
      if (current.state === 'in_progress') {
        const paid = await cashReceivedOrder(current.id, current.version)
        if (paid) current = paid
        const done = await completeOrder(current.id, current.version)
        if (done) setOrder(done)
      }
      clear()
      navigation.navigate('Home')
    } catch (err) {
      Alert.alert('Yakunlash', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen footer={<Button title={busy ? '…' : 'Naqd pul olindi'} onPress={() => { void onDone() }} />}>
      <Header title="Safar yakunlandi" />
      <Text style={{ fontSize: 22, fontWeight: '800' }}>Mijozdan naqd oling</Text>
      <Text style={{ fontSize: 28, fontWeight: '800' }}>{priceText}</Text>
      <Muted>Mijozni baholang</Muted>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)}><Text style={{ fontSize: 28 }}>{n <= stars ? '★' : '☆'}</Text></Pressable>
        ))}
      </View>
    </Screen>
  )
}

export function EarnScreen() {
  const { colors } = useTheme()
  const [debt, setDebt] = useState('—')
  const [cash, setCash] = useState('—')
  const [error, setError] = useState('')
  useEffect(() => {
    getBalance()
      .then((row) => {
        setDebt(formatSom(row.debt))
        setCash(formatSom(row.cashInTransit))
        setError('')
      })
      .catch((err) => setError(toApiMessage(err)))
  }, [])
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen scroll>
        <Header title="Daromad" />
        {error ? <Muted>{error}</Muted> : null}
        <Card><Muted>Komissiya qarzi</Muted><Text style={{ fontSize: 28, fontWeight: '700' }}>{debt}</Text></Card>
        <View style={{ marginTop: 8 }}><Card><Muted>Qo‘ldagi naqd</Muted><Text style={{ fontSize: 22, fontWeight: '700' }}>{cash}</Text></Card></View>
        <View style={{ height: 90 }} />
      </Screen>
      <DriverTabs active="earn" />
    </View>
  )
}

export function NewRideScreen() {
  const navigation = useNavigation<any>()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [price, setPrice] = useState('')
  return (
    <Screen
      scroll
      footer={(
        <Button
          title="Reysni e'lon qilish"
          disabled={!from.trim() || !to.trim() || !price.trim()}
          onPress={() => Alert.alert('Reys', 'Reys e’lon qilish uchun manzil koordinatalari va jo‘nash vaqti kerak.')}
        />
      )}
    >
      <Header title="Yangi reys" onBack={() => navigation.goBack()} />
      <View style={{ gap: 10 }}>
        <Field label="Qayerdan" value={from} onChangeText={setFrom} />
        <Field label="Qayerga" value={to} onChangeText={setTo} />
        <Field label="Narx" value={price} onChangeText={setPrice} keyboard="number-pad" />
      </View>
    </Screen>
  )
}

export function BidsScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const setOffer = useTripStore((s) => s.setOffer)
  const setOrder = useTripStore((s) => s.setOrder)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [offerTitle, setOfferTitle] = useState<string | null>(null)
  const [orderTitle, setOrderTitle] = useState<string | null>(null)
  const [bids, setBids] = useState<IntercityFeedItem[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [order, offer, feed] = await Promise.all([
        getCurrentOrder().catch(() => null),
        getCurrentOffer().catch(() => null),
        listIntercityRequests().catch((err: unknown) => {
          setError(toApiMessage(err))
          return [] as IntercityFeedItem[]
        }),
      ])
      setOrder(order)
      setOffer(offer)
      setOrderTitle(order ? `${order.type} · ${order.state}` : null)
      setOfferTitle(offer?.price ? formatSom(offer.price.amount) : offer ? 'Yangi taklif' : null)
      setBids(feed)
    } catch (err) {
      setError(toApiMessage(err))
    } finally {
      setLoading(false)
    }
  }, [setOffer, setOrder])

  useEffect(() => {
    void load()
  }, [load])

  const empty = !offerTitle && !orderTitle && bids.length === 0

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen scroll>
        <Header title="Buyurtmalar" />
        {loading ? <Muted>Yuklanmoqda…</Muted> : null}
        {error ? (
          <StateCard tone="error" title="Yuklab bo‘lmadi" body={error} actionLabel="Qayta urinish" onAction={() => { void load() }} />
        ) : null}
        {!loading && empty && !error ? (
          <StateCard icon="📋" title="Hozircha buyurtma yo'q" body="Liniyaga chiqing — yangi buyurtmalar shu yerda ko'rinadi." />
        ) : null}
        <View style={{ gap: 8 }}>
          {orderTitle ? (
            <Row
              title="Faol buyurtma"
              sub={orderTitle}
              onPress={() => navigation.navigate('Home')}
            />
          ) : null}
          {offerTitle ? (
            <Row title="Joriy taklif" sub={offerTitle} onPress={() => navigation.navigate('Offer')} />
          ) : null}
          {bids.map((b) => (
            <Row key={b.id} title={b.title} sub={b.sub} />
          ))}
        </View>
        <View style={{ height: 90 }} />
      </Screen>
      <DriverTabs active="orders" />
    </View>
  )
}

export function CourierHomeScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="Kuryer" onBack={() => navigation.goBack()} />
      <Muted>Liniyaga chiqing — takliflar asosiy xaritada keladi.</Muted>
      <View style={{ marginTop: 12, gap: 8 }}>
        <Row title="Bosh sahifa" onPress={() => navigation.navigate('Home')} />
        <Row title="Daromad" onPress={() => navigation.navigate('CourierEarn')} />
      </View>
    </Screen>
  )
}

export function CourierOfferScreen() {
  const navigation = useNavigation<any>()
  return <OfferScreen />
}

export function StorePickupScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const setOrder = useTripStore((s) => s.setOrder)
  const [busy, setBusy] = useState(false)
  const pickup = order?.from ? `${order.from.lat.toFixed(4)}, ${order.from.lon.toFixed(4)}` : '—'

  const onPickup = async () => {
    if (busy || !order) return
    setBusy(true)
    try {
      let current = order
      if (current.state === 'assigned') {
        const arrived = await arriveOrder(current.id, current.version)
        if (arrived) current = arrived
      }
      const photo = await captureProofPhoto()
      const photoKey = await uploadDeliveryPhoto(current.id, 'pickup', photo)
      const cashDue = current.delivery && typeof current.delivery.cashDue === 'object' && current.delivery.cashDue !== null
        ? Number((current.delivery.cashDue as { amount?: unknown }).amount ?? 0)
        : 0
      const next = await pickupOrder(current.id, current.version, photoKey, cashDue > 0)
      if (next) setOrder(next)
      navigation.navigate('Drop')
    } catch (err) {
      Alert.alert('Olib ketish', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen footer={<Button title={busy ? '…' : 'Olib ketdim'} onPress={() => { void onPickup() }} />}>
      <Header title="Do‘kondan olish" onBack={() => navigation.goBack()} />
      <Muted>{order?.state || 'assigned'}</Muted>
      <Text style={{ fontSize: 22, fontWeight: '800' }}>{pickup}</Text>
      <Muted>{order?.comment || 'Buyurtmani tekshirib, rasm oling'}</Muted>
    </Screen>
  )
}

export function DropScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const setOrder = useTripStore((s) => s.setOrder)
  const [busy, setBusy] = useState(false)
  const dropoff = order?.to ? `${order.to.lat.toFixed(4)}, ${order.to.lon.toFixed(4)}` : '—'

  const onArrive = async () => {
    if (busy || !order) return
    setBusy(true)
    try {
      if (order.state === 'in_progress') {
        const next = await arriveDropoffOrder(order.id, order.version)
        if (next) setOrder(next)
      }
      navigation.navigate('Code')
    } catch (err) {
      Alert.alert('Yetib keldim', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen footer={<Button title={busy ? '…' : 'Yetib keldim'} onPress={() => { void onArrive() }} />}>
      <Header title="Mijozga yetkazish" />
      <Text style={{ fontWeight: '800' }}>{dropoff}</Text>
      <Muted>{order?.comment || 'Manzilga yetib keling'}</Muted>
    </Screen>
  )
}

export function CodeScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const clear = useTripStore((s) => s.clear)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const onComplete = async () => {
    if (busy || !order || code.trim().length < 4) return
    setBusy(true)
    try {
      const photo = await captureProofPhoto()
      const photoKey = await uploadDeliveryPhoto(order.id, 'dropoff', photo)
      await completeDeliveryOrder(order.id, order.version, photoKey, code.trim(), true)
      clear()
      navigation.navigate('Home')
    } catch (err) {
      Alert.alert('Topshirish', toApiMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen footer={<Button title={busy ? '…' : 'Topshirish'} disabled={code.trim().length < 4 || busy} onPress={() => { void onComplete() }} />}>
      <Header title="Topshirish" onBack={() => navigation.goBack()} />
      <Text style={{ fontWeight: '800' }}>Mijozdan kodni so'rang</Text>
      <Muted>4 xonali kod mijoz ilovasida ko'rsatilgan</Muted>
      <Field label="Kod" value={code} onChangeText={setCode} keyboard="number-pad" />
    </Screen>
  )
}

export function CourierEarnScreen() {
  return <EarnScreen />
}

export function CargoAskScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const cargo = order && (order.type.includes('cargo') || order.type === 'van' || order.type === 'truck')
  if (!cargo || !order) {
    return (
      <Screen>
        <Header title="Yuk so'rovi" onBack={() => navigation.goBack()} />
        <StateCard icon="📦" title="Yuk so‘rovi yo‘q" body="Yangi yuk buyurtmasi serverdan kelganda shu yerda ochiladi." actionLabel="Asosiy" onAction={() => navigation.navigate('Home')} />
      </Screen>
    )
  }
  return (
    <Screen footer={<Button title="Davom etish" onPress={() => navigation.navigate('CargoCheck')} />}>
      <Header title="Yuk so'rovi" onBack={() => navigation.goBack()} />
      <Text style={{ fontWeight: '800' }}>{order.type}</Text>
      <Text style={{ fontSize: 26, fontWeight: '800' }}>{order.price ? formatSom(order.price.amount) : '—'}</Text>
      <View style={{ marginTop: 12, gap: 8 }}>
        <Card><Muted>Yuklash</Muted><Text>{order.from ? `${order.from.lat.toFixed(4)}, ${order.from.lon.toFixed(4)}` : '—'}</Text></Card>
        <Card><Muted>Tushirish</Muted><Text>{order.to ? `${order.to.lat.toFixed(4)}, ${order.to.lon.toFixed(4)}` : '—'}</Text></Card>
      </View>
    </Screen>
  )
}

export function CargoCheckScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  const pickup = order?.from ? `${order.from.lat.toFixed(4)}, ${order.from.lon.toFixed(4)}` : '—'
  return (
    <Screen scroll footer={<Button title="Yo'lga chiqish" disabled={!order} onPress={() => navigation.navigate(isDeliveryOrder(order) ? 'Drop' : 'Trip')} />}>
      <Header title="Yuklash" onBack={() => navigation.goBack()} />
      <Muted>{pickup}</Muted>
      {order?.comment ? <Muted>{order.comment}</Muted> : <Muted>Buyurtma ma’lumoti serverdan olinadi.</Muted>}
    </Screen>
  )
}

export function CargoDoneScreen() {
  const navigation = useNavigation<any>()
  const order = useTripStore((s) => s.order)
  return (
    <Screen footer={<Button title="Yangi buyurtmalarga" onPress={() => navigation.navigate('Home')} />}>
      <Header title="Yuk topshirildi" />
      <Muted>{order?.state ? `Holat: ${order.state}` : 'Faol yuk buyurtmasi yo‘q'}</Muted>
    </Screen>
  )
}

export function VehicleDocsScreen() {
  const navigation = useNavigation<any>()
  const driver = useAuthStore((s) => s.driver)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [vehicles, setVehicles] = useState<Awaited<ReturnType<typeof listVehicles>>>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await ensureExecutorProfile(driver?.name ?? 'Haydovchi')
      setVehicles(await listVehicles())
    } catch (err) {
      setVehicles([])
      if (httpStatus(err) === 404) {
        setError('')
      } else {
        setError(toApiMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }, [driver?.name])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <Screen scroll>
      <Header title="Mashina va hujjatlar" onBack={() => navigation.goBack()} />
      <Muted>{`Holat: ${driver?.status === 'APPROVED' ? 'Tasdiqlangan' : driver?.status === 'BLOCKED' ? 'Bloklangan' : 'Tekshiruvda'}`}</Muted>
      {loading ? <Muted>Yuklanmoqda…</Muted> : null}
      {error ? (
        <StateCard tone="error" title="Yuklab bo‘lmadi" body={error} actionLabel="Qayta urinish" onAction={() => { void load() }} />
      ) : null}
      {!loading && !error && vehicles.length === 0 ? (
        <StateCard icon="🚗" title="Mashina yo‘q" body="Haydovchi profili yoki transport hali biriktirilmagan. Admin tasdiqlagach shu yerda ko‘rinadi." />
      ) : null}
      <View style={{ gap: 8, marginTop: 12 }}>
        {vehicles.map((item) => (
          <Card key={item.id}>
            <Text style={{ fontWeight: '800' }}>{[item.make, item.model].filter(Boolean).join(' ') || 'Transport'}</Text>
            <Muted>{item.plate}</Muted>
            <Muted>{`${item.vehicleClass || '—'} · ${item.status || '—'}`}</Muted>
          </Card>
        ))}
      </View>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Hujjatlar</Text>
          <Muted>Hujjatlar operator tomonidan tekshiriladi. Holat profilingizda yangilanadi.</Muted>
        </Card>
      </View>
    </Screen>
  )
}

function httpStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const status = (error as { response?: { status?: number } }).response?.status
    return typeof status === 'number' ? status : undefined
  }
  return undefined
}

function channelHref(channel: SupportChannel): string | null {
  if (channel.kind === 'phone') return `tel:${channel.value.replace(/\s/g, '')}`
  if (channel.kind === 'telegram' || channel.value.startsWith('http')) return channel.value
  return null
}

export function HelpScreen() {
  const navigation = useNavigation<any>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [channels, setChannels] = useState<SupportChannel[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setChannels(await getSupportContact())
    } catch (err) {
      setChannels([])
      setError(httpStatus(err) === 404
        ? 'Yordam kontaktlari serverda hali yo‘q.'
        : toApiMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openChannel = async (channel: SupportChannel) => {
    const href = channelHref(channel)
    if (!href) return
    try {
      await Linking.openURL(href)
    } catch {
      Alert.alert('Yordam', 'Kanalni ochib bo‘lmadi.')
    }
  }

  return (
    <Screen scroll>
      <Header title="Yordam markazi" onBack={() => navigation.goBack()} />
      {loading ? <Muted>Yuklanmoqda…</Muted> : null}
      {error ? (
        <StateCard tone="error" title="Yuklab bo‘lmadi" body={error} actionLabel="Qayta urinish" onAction={() => { void load() }} />
      ) : null}
      {!loading && !error && channels.length === 0 ? (
        <StateCard icon="💬" title="Aloqa kanali yo‘q" body="Qo‘llab-quvvatlash ma’lumoti hozircha kelmadi." />
      ) : null}
      <View style={{ gap: 8, marginTop: 12 }}>
        {channels.map((channel) => (
          <Row
            key={`${channel.kind}:${channel.value}`}
            title={channel.label}
            sub={channel.hours ? `${channel.value} · ${channel.hours}` : channel.value}
            onPress={channelHref(channel) ? () => { void openChannel(channel) } : undefined}
          />
        ))}
      </View>
    </Screen>
  )
}

export function ProfileScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const driver = useAuthStore((s) => s.driver)
  const logout = useAuthStore((s) => s.logout)
  const name = driver?.name || 'Haydovchi'
  const phone = driver?.phone || '—'
  const initials = name.split(' ').slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <Screen scroll>
        <Header title="Profil" />
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>{initials}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>{name}</Text>
            <Text style={{ fontSize: 13, color: colors.secondary, marginTop: 2 }}>{phone}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <StatCard icon="trips" label="Safarlar" value="—" />
          <StatCard icon="rating" label="Reyting" value="—" />
        </View>
        <View style={{ marginTop: 12, gap: 8 }}>
          <Row title="Mashina va hujjatlar" onPress={() => navigation.navigate('VehicleDocs')} />
          <Row title="Daromad tarixi" onPress={() => navigation.navigate('Earn')} />
          <Row title="Yordam markazi" onPress={() => navigation.navigate('Help')} />
        </View>
        <View style={{ marginTop: 16 }}>
          <Button title="Chiqish" variant="secondary" onPress={logout} />
        </View>
      </Screen>
      <DriverTabs active="profile" />
    </View>
  )
}
