import { ReactNode, useState } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { loginSvg } from '../../ui/loginSvg'
import { Lang, usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { LiveMap } from '../../ui/LiveMap'
import { MapChrome } from '../../ui/mapChrome'
import { ClientTabs } from './Client'
import { openTab } from '../../store/dashStore'

type VehicleId = 'damas' | 'labo' | 'isuzu' | 'kamaz'
type CargoParams = {
  from?: string
  to?: string
  vehicle?: VehicleId
  helper?: boolean
  cargo?: string
  when?: string
  offerId?: string
  price?: number
  driver?: string
  plate?: string
  eta?: number
}

const say = {
  UZ: {
    title: 'Yuk tashish', load: 'Yuklash', drop: 'Tushirish', kind: 'Transport turi',
    upTo: 'gacha', from: 'dan', note: 'Nima yuklanadi', helper: 'Yuk ko‘taruvchi kerak',
    get: 'Takliflarni olish', need: 'Ikkala manzilni ham yozing',
    offers: 'Takliflar', arrived: 'ta taklif keldi', withHelp: 'narxlar yuk ko‘taruvchi bilan', noHelp: 'narxlar yuk ko‘taruvchisiz',
    best: 'Eng yaxshi taklif', pick: 'Tanlash', min: 'daq da keladi',
    onWay: 'Yuk yo‘lda', left: 'daqiqa', km: 'km',
    steps: 'Yuklandi,Yo‘lda,Tushirish,Tugadi', call: 'Qo‘ng‘iroq', done: 'Yetkazildi',
    slots: 'Bugun 14:00,Bugun 16:00,Ertaga 09:00',
    sum: 'so‘m',
  },
  CY: {
    title: 'Юк ташиш', load: 'Юклаш', drop: 'Тушириш', kind: 'Транспорт тури',
    upTo: 'гача', from: 'дан', note: 'Нима юкланади', helper: 'Юк кўтарувчи керак',
    get: 'Таклифларни олиш', need: 'Иккала манзилни ҳам ёзинг',
    offers: 'Таклифлар', arrived: 'та таклиф келди', withHelp: 'нархлар юк кўтарувчи билан', noHelp: 'нархлар юк кўтарувчисиз',
    best: 'Энг яхши таклиф', pick: 'Танлаш', min: 'дақ да келади',
    onWay: 'Юк йўлда', left: 'дақиқа', km: 'км',
    steps: 'Юкланди,Йўлда,Тушириш,Тугади', call: 'Қўнғироқ', done: 'Етказилди',
    slots: 'Бугун 14:00,Бугун 16:00,Эртага 09:00',
    sum: 'сўм',
  },
  RU: {
    title: 'Груз', load: 'Погрузка', drop: 'Выгрузка', kind: 'Тип транспорта',
    upTo: 'до', from: 'от', note: 'Что везём', helper: 'Нужен грузчик',
    get: 'Получить предложения', need: 'Укажите оба адреса',
    offers: 'Предложения', arrived: 'предложений', withHelp: 'цены с грузчиком', noHelp: 'цены без грузчика',
    best: 'Лучшее предложение', pick: 'Выбрать', min: 'мин до приезда',
    onWay: 'Груз в пути', left: 'минут', km: 'км',
    steps: 'Погружено,В пути,Выгрузка,Готово', call: 'Позвонить', done: 'Доставлено',
    slots: 'Сегодня 14:00,Сегодня 16:00,Завтра 09:00',
    sum: 'сум',
  },
  EN: {
    title: 'Cargo', load: 'Pickup', drop: 'Drop-off', kind: 'Vehicle',
    upTo: 'up to', from: 'from', note: 'What are you moving', helper: 'Need a loader',
    get: 'Get offers', need: 'Enter both addresses',
    offers: 'Offers', arrived: 'offers arrived', withHelp: 'prices include a loader', noHelp: 'prices without a loader',
    best: 'Best offer', pick: 'Choose', min: 'min away',
    onWay: 'Cargo is on the way', left: 'min', km: 'km',
    steps: 'Loaded,On the way,Unloading,Done', call: 'Call', done: 'Delivered',
    slots: 'Today 14:00,Today 16:00,Tomorrow 09:00',
    sum: 'so‘m',
  },
} as const

type Key = keyof (typeof say)['UZ']
function s(lang: Lang, key: Key): string {
  return say[lang][key]
}
function money(value: number) {
  return Math.max(0, value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

const VEHICLES: { id: VehicleId; cap: string; from: number }[] = [
  { id: 'damas', cap: '500 kg', from: 85000 },
  { id: 'labo', cap: '1 t', from: 110000 },
  { id: 'isuzu', cap: '3 t', from: 260000 },
  { id: 'kamaz', cap: '10 t', from: 520000 },
]
const HELP = 15000

const CREW = [
  { id: 'rx', name: 'Rustam X.', initials: 'RX', rating: '4.9', plate: '01 L 223 AA', shift: -5000, eta: 12, best: true, bg: '#E7F0FE', bgDark: '#1E2A44', fg: '#2563EB' },
  { id: 'sm', name: 'Sherzod M.', initials: 'SM', rating: '4.8', plate: '01 P 441 CA', shift: 10000, eta: 8, best: false, bg: '#F3E8FF', bgDark: '#2A2144', fg: '#7C3AED' },
  { id: 'dk', name: 'Dilshod K.', initials: 'DK', rating: '4.7', plate: '01 L 908 BA', shift: -15000, eta: 25, best: false, bg: '#E5F6EF', bgDark: '#4A2217', fg: '#E6401C' },
]

function useCargo() {
  return (useRoute().params ?? {}) as CargoParams
}
function vehicleOf(id?: VehicleId) {
  return VEHICLES.find((item) => item.id === id) ?? VEHICLES[1]
}

function Shell({ children, map = false }: { children: ReactNode; map?: boolean }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      {map ? <View style={{ flex: 1 }}>{children}</View> : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 130 }}>
          {children}
        </ScrollView>
      )}
      <ClientTabs active="c1" />
    </View>
  )
}

function BackBtn() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const back = loginSvg.back
  const width = Number(back.match(/width="([\d.]+)"/)?.[1] ?? 36)
  const height = Number(back.match(/height="([\d.]+)"/)?.[1] ?? 36)
  return (
    <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
      <SvgXml xml={toneIcon(back, p.dark)} width={width} height={height} />
    </Pressable>
  )
}

function Head({ title, right }: { title: string; right?: ReactNode }) {
  const p = usePaint()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <BackBtn />
      <Text style={{ flex: 1, textAlign: 'center', color: p.ink, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>{title}</Text>
      <View style={{ width: 36, alignItems: 'flex-end' }}>{right}</View>
    </View>
  )
}

function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ marginTop: 16, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function CargoScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [from, setFrom] = useState('Chilonzor, Bunyodkor 12')
  const [to, setTo] = useState('Sergeli, Yangi Sergeli 4')
  const [vehicle, setVehicle] = useState<VehicleId>('labo')
  const [cargo, setCargo] = useState('Mebel')
  const [helper, setHelper] = useState(true)
  const [slot, setSlot] = useState(0)
  const slots = s(lang, 'slots').split(',')
  const picked = vehicleOf(vehicle)
  const floor = picked.from + (helper ? HELP : 0)
  const ready = from.trim().length > 1 && to.trim().length > 1 && cargo.trim().length > 0
  return (
    <Shell>
      <Head title={s(lang, 'title')} />
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16 }}>
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10, marginLeft: 14 }}>{s(lang, 'load')}</Text>
        <TextInput value={from} onChangeText={setFrom} placeholder={s(lang, 'load')} placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36, paddingHorizontal: 14 }} />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10, marginLeft: 14 }}>{s(lang, 'drop')}</Text>
        <TextInput value={to} onChangeText={setTo} placeholder={s(lang, 'drop')} placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36, paddingHorizontal: 14, marginBottom: 6 }} />
      </View>
      <Text style={{ color: p.ink, fontWeight: '700', marginTop: 16 }}>{s(lang, 'kind')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 8 }}>
        {VEHICLES.map((item) => {
          const on = vehicle === item.id
          return (
            <Pressable key={item.id} onPress={() => setVehicle(item.id)} style={{ width: '48%', marginBottom: 10, borderRadius: 16, padding: 14, backgroundColor: on ? p.soft : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal }}>
              <Text style={{ color: on ? p.tint : p.muted, fontSize: 16 }}>▣</Text>
              <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700', marginTop: 8 }}>{item.id === 'damas' ? 'Damas' : item.id === 'labo' ? 'Labo' : item.id === 'isuzu' ? 'Isuzu' : 'KamAZ'}</Text>
              <Text style={{ color: p.muted, marginTop: 2 }}>{item.cap} {s(lang, 'upTo')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>{s(lang, 'from')} {money(item.from)}</Text>
            </Pressable>
          )
        })}
      </View>
      <TextInput value={cargo} onChangeText={setCargo} placeholder={s(lang, 'note')} placeholderTextColor={p.faint} style={{ height: 48, borderRadius: 14, backgroundColor: p.card, color: p.ink, paddingHorizontal: 14 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Pressable onPress={() => setHelper((value) => !value)} style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: helper ? p.soft : p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: helper ? p.tealDeep : p.ink, fontWeight: '700' }}>{helper ? '✓ ' : ''}{s(lang, 'helper')}</Text>
        </Pressable>
        <Pressable onPress={() => setSlot((value) => (value + 1) % slots.length)} style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{slots[slot]}</Text>
        </Pressable>
      </View>
      {!ready ? <Text style={{ color: p.danger, marginTop: 10 }}>{s(lang, 'need')}</Text> : null}
      <Primary
        label={`${s(lang, 'get')} · ${s(lang, 'from')} ${money(floor)} ${s(lang, 'sum')}`}
        disabled={!ready}
        onPress={() => navigation.navigate('y2', { from: from.trim(), to: to.trim(), vehicle, helper, cargo: cargo.trim(), when: slots[slot] })}
      />
    </Shell>
  )
}

export function CargoOffersScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = useCargo()
  const truck = vehicleOf(params.vehicle)
  const name = truck.id === 'damas' ? 'Damas' : truck.id === 'labo' ? 'Labo' : truck.id === 'isuzu' ? 'Isuzu' : 'KamAZ'
  const [cheap, setCheap] = useState(false)
  const extra = params.helper ? HELP : 0
  const rows = [...CREW]
    .map((item) => ({ ...item, price: truck.from + extra + item.shift, car: item.id === 'sm' && truck.id === 'labo' ? 'Porter' : name }))
    .sort((a, b) => (cheap ? a.price - b.price : Number(b.best) - Number(a.best) || a.eta - b.eta))
  return (
    <Shell>
      <Head
        title={s(lang, 'offers')}
        right={(
          <Pressable onPress={() => setCheap((value) => !value)} hitSlop={8}>
            <Text style={{ color: cheap ? p.tint : p.ink, fontWeight: '700' }}>≡</Text>
          </Pressable>
        )}
      />
      <Text style={{ color: p.muted, textAlign: 'center', marginTop: 6 }}>{name} · {truck.cap} · 18 {s(lang, 'km')}</Text>
      <View style={{ marginTop: 12, backgroundColor: p.soft, borderRadius: 14, padding: 12 }}>
        <Text style={{ color: p.tealDeep }}>{rows.length} {s(lang, 'arrived')} · {params.helper ? s(lang, 'withHelp') : s(lang, 'noHelp')}</Text>
      </View>
      {rows.map((item) => (
        <View key={item.id} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14, borderWidth: item.best && !cheap ? 1.5 : 0, borderColor: p.teal }}>
          {item.best && !cheap ? <Text style={{ color: p.tint, fontWeight: '700', marginBottom: 8 }}>★ {s(lang, 'best')}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.dark ? item.bgDark : item.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: item.fg, fontWeight: '700' }}>{item.initials}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{item.name}  ★ {item.rating}</Text>
              <Text style={{ color: p.muted, marginTop: 2 }}>{item.car} · {item.plate}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{money(item.price)}</Text>
              <Text style={{ color: p.faint, fontSize: 12 }}>{item.eta} {s(lang, 'min')}</Text>
            </View>
          </View>
          <Pressable
            onPress={() => navigation.navigate('y3', { ...params, offerId: item.id, price: item.price, driver: item.name, plate: `${item.car} · ${item.plate}`, eta: item.eta })}
            style={{ marginTop: 12, height: 46, borderRadius: 12, backgroundColor: item.best && !cheap ? p.tint : p.soft, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: item.best && !cheap ? '#fff' : p.tealDeep, fontWeight: '700' }}>{s(lang, 'pick')}</Text>
          </Pressable>
        </View>
      ))}
    </Shell>
  )
}

export function CargoTrackScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const insets = useSafeAreaInsets()
  const params = useCargo()
  const truck = vehicleOf(params.vehicle)
  const name = truck.id === 'damas' ? 'Damas' : truck.id === 'labo' ? 'Labo' : truck.id === 'isuzu' ? 'Isuzu' : 'KamAZ'
  const steps = s(lang, 'steps').split(',')
  const [step, setStep] = useState(1)
  const [sheetH, setSheetH] = useState(0)
  return (
    <Shell map>
      <LiveMap bottomInset={84 + sheetH} />
      <MapChrome style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
        <BackBtn />
      </MapChrome>
      <MapChrome onHeight={setSheetH} style={{ position: 'absolute', left: 16, right: 16, bottom: 84, backgroundColor: p.card, borderRadius: 18, padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: p.ink, fontSize: 20, fontWeight: '700' }}>{s(lang, 'onWay')}</Text>
            <Text style={{ color: p.muted, marginTop: 4 }}>{params.to || 'Sergeli'} · 19 {s(lang, 'left')} · 8.6 {s(lang, 'km')}</Text>
          </View>
          <Text style={{ color: p.tealDeep, backgroundColor: p.soft, overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontWeight: '700' }}>{name}</Text>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 14 }}>
          {steps.map((label, index) => (
            <Pressable key={label} onPress={() => setStep(index)} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ height: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: index <= step ? p.tint : p.line, marginBottom: 6 }} />
              <Text style={{ color: index <= step ? p.ink : p.muted, fontSize: 11, textAlign: 'center' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.dark ? '#1E2A44' : '#E7F0FE', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#2563EB', fontWeight: '700' }}>RX</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{params.driver || 'Rustam X.'}</Text>
            <Text style={{ color: p.muted, marginTop: 2 }}>{params.plate || `Labo · 01 L 223 AA`}</Text>
          </View>
          <Pressable onPress={() => Linking.openURL('tel:+998901112233')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.onTeal, fontWeight: '700' }}>☎</Text>
          </Pressable>
        </View>
        <Primary label={step >= 3 ? s(lang, 'done') : steps[Math.min(step + 1, 3)]} onPress={() => (step >= 3 ? openTab(navigation, 'c1') : setStep((value) => value + 1))} />
      </MapChrome>
    </Shell>
  )
}
