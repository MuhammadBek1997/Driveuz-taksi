import { ReactNode, useState } from 'react'
import { Alert, Linking, Pressable, ScrollView, Share, View } from 'react-native'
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
import { create } from 'zustand'

type Gear = 'auto' | 'manual'
type Car = { brand: string; color: string; plate: string; gear: Gear; passport: boolean; letter: boolean }
type PeregonParams = { from?: string; to?: string; gear?: Gear; total?: number }

const say = {
  UZ: {
    title: 'Peregon', info: 'Qanday ishlaydi',
    hero: 'Mashinangizni olib boramiz',
    heroSub: 'Charchadingizmi yoki mazangiz yo‘qmi? Haydovchi keladi va sizni o‘z mashinangizda uyga olib boradi.',
    parked: 'Mashina turgan joy', dest: 'Qayerga', mine: 'Mening mashinam', change: 'O‘zgartirish',
    auto: 'Avtomat', manual: 'Mexanika',
    checked: 'Barcha haydovchilar tekshiruvdan o‘tgan, safar sug‘urtalangan.',
    estimate: 'Taxminiy narx', eta: '~25 daq', call: 'Haydovchi chaqirish', need: 'Ikkala manzilni ham yozing',
    brand: 'Marka va model', color: 'Rangi', plate: 'Davlat raqami', box: 'Uzatmalar qutisi',
    docs: 'Hujjatlar', passport: 'Texpasport', uploaded: 'Yuklandi', letter: 'Ishonchnoma', shoot: 'Rasmga oling',
    save: 'Saqlash', colors: 'Qora,Oq,Kumush,Ko‘k',
    soon: 'Haydovchi 5 daqiqada', walk: 'Mashinangiz yoniga piyoda keladi',
    years: '12 yil tajriba · 480 ta peregon', insured: 'Safar sug‘urtalangan · haydovchi tekshiruvdan o‘tgan',
    phone: 'Qo‘ng‘iroq', message: 'Xabar', write: 'Xabar yozing', send: 'Yuborish', sent: 'Yuborildi',
    arrived: 'Haydovchi keldi', homeIn: 'Uyga 15 daqiqada yetasiz',
    steps: 'Haydovchi keldi,Yo‘lda,Yetib keldi', driving: 'Jasur haydayapti',
    speed: 'Tezlik 62 km/s', share: 'Ulashish', sosAsk: '112 ga qo‘ng‘iroq qilinsinmi?', no: 'Yo‘q',
    done: 'Yetib keldik', keys: 'Kalitlaringiz sizda',
    keysSub: 'Mashina uyingiz oldida qoldirildi. Jasur endi o‘z yo‘lida.',
    trip: 'Peregon (7.2 km)', backFee: 'Haydovchi qaytishi', total: 'Jami',
    rate: 'Jasurni baholang', ready: 'Tayyor', sum: 'so‘m',
  },
  CY: {
    title: 'Перегон', info: 'Қандай ишлайди',
    hero: 'Машинагингизни олиб борамиз',
    heroSub: 'Чарчадингизми ёки мазангиз йўқми? Ҳайдовчи келади ва сизни ўз машинагизда уйга олиб боради.',
    parked: 'Машина турган жой', dest: 'Қаерга', mine: 'Менинг машинам', change: 'Ўзгартириш',
    auto: 'Автомат', manual: 'Механика',
    checked: 'Барча ҳайдовчилар текширувдан ўтган, сафар суғурталанган.',
    estimate: 'Тахминий нарх', eta: '~25 дақ', call: 'Ҳайдовчи чақириш', need: 'Иккала манзилни ҳам ёзинг',
    brand: 'Марка ва модел', color: 'Ранги', plate: 'Давлат рақами', box: 'Узатмалар қутиси',
    docs: 'Ҳужжатлар', passport: 'Техпаспорт', uploaded: 'Юкланди', letter: 'Ишончнома', shoot: 'Расмга олинг',
    save: 'Сақлаш', colors: 'Қора,Оқ,Кумуш,Кўк',
    soon: 'Ҳайдовчи 5 дақиқада', walk: 'Машинагиз ёнига пиёда келади',
    years: '12 йил тажриба · 480 та перегон', insured: 'Сафар суғурталанган · ҳайдовчи текширувдан ўтган',
    phone: 'Қўнғироқ', message: 'Хабар', write: 'Хабар ёзинг', send: 'Юбориш', sent: 'Юборилди',
    arrived: 'Ҳайдовчи келди', homeIn: 'Уйга 15 дақиқада етасиз',
    steps: 'Ҳайдовчи келди,Йўлда,Етиб келди', driving: 'Жасур ҳайдаяпти',
    speed: 'Тезлик 62 км/с', share: 'Улашиш', sosAsk: '112 га қўнғироқ қилинсинми?', no: 'Йўқ',
    done: 'Етиб келдик', keys: 'Калитларингиз сизда',
    keysSub: 'Машина уйингиз олдида қолдирилди. Жасур энди ўз йўлида.',
    trip: 'Перегон (7.2 км)', backFee: 'Ҳайдовчи қайтиши', total: 'Жами',
    rate: 'Жасурни баҳоланг', ready: 'Тайёр', sum: 'сўм',
  },
  RU: {
    title: 'Перегон', info: 'Как это работает',
    hero: 'Отвезём на вашей машине',
    heroSub: 'Устали или не можете сесть за руль? Водитель приедет и отвезёт вас домой на вашей машине.',
    parked: 'Где стоит машина', dest: 'Куда', mine: 'Моя машина', change: 'Изменить',
    auto: 'Автомат', manual: 'Механика',
    checked: 'Все водители проверены, поездка застрахована.',
    estimate: 'Примерная цена', eta: '~25 мин', call: 'Вызвать водителя', need: 'Укажите оба адреса',
    brand: 'Марка и модель', color: 'Цвет', plate: 'Госномер', box: 'Коробка передач',
    docs: 'Документы', passport: 'Техпаспорт', uploaded: 'Загружен', letter: 'Доверенность', shoot: 'Сфотографировать',
    save: 'Сохранить', colors: 'Чёрный,Белый,Серебро,Синий',
    soon: 'Водитель через 5 минут', walk: 'Он подойдёт к вашей машине пешком',
    years: '12 лет опыта · 480 перегонов', insured: 'Поездка застрахована · водитель проверен',
    phone: 'Позвонить', message: 'Сообщение', write: 'Напишите сообщение', send: 'Отправить', sent: 'Отправлено',
    arrived: 'Водитель пришёл', homeIn: 'Дома будете через 15 минут',
    steps: 'Водитель пришёл,В пути,Приехали', driving: 'Жасур за рулём',
    speed: 'Скорость 62 км/ч', share: 'Поделиться', sosAsk: 'Позвонить 112?', no: 'Нет',
    done: 'Мы приехали', keys: 'Ключи у вас',
    keysSub: 'Машина оставлена у вашего дома. Жасур уходит своим ходом.',
    trip: 'Перегон (7.2 км)', backFee: 'Возврат водителя', total: 'Итого',
    rate: 'Оцените Жасура', ready: 'Готово', sum: 'сум',
  },
  EN: {
    title: 'Transfer', info: 'How it works',
    hero: 'We drive your car',
    heroSub: 'Tired or unable to drive? A driver comes and takes you home in your own car.',
    parked: 'Where the car is', dest: 'Where to', mine: 'My car', change: 'Edit',
    auto: 'Automatic', manual: 'Manual',
    checked: 'Every driver is checked, and the trip is insured.',
    estimate: 'Estimated price', eta: '~25 min', call: 'Call a driver', need: 'Enter both addresses',
    brand: 'Make and model', color: 'Color', plate: 'Plate', box: 'Gearbox',
    docs: 'Documents', passport: 'Registration', uploaded: 'Uploaded', letter: 'Authorization', shoot: 'Take a photo',
    save: 'Save', colors: 'Black,White,Silver,Blue',
    soon: 'Driver in 5 minutes', walk: 'He walks up to your car',
    years: '12 years · 480 transfers', insured: 'Trip insured · driver verified',
    phone: 'Call', message: 'Message', write: 'Write a message', send: 'Send', sent: 'Sent',
    arrived: 'Driver has arrived', homeIn: 'Home in 15 minutes',
    steps: 'Driver arrived,On the way,Arrived', driving: 'Jasur is driving',
    speed: 'Speed 62 km/h', share: 'Share', sosAsk: 'Call 112?', no: 'No',
    done: 'We have arrived', keys: 'The keys are yours',
    keysSub: 'The car was left outside your home. Jasur is on his way.',
    trip: 'Transfer (7.2 km)', backFee: 'Driver return', total: 'Total',
    rate: 'Rate Jasur', ready: 'Done', sum: 'so‘m',
  },
} as const

type Key = keyof (typeof say)['UZ']
function s(lang: Lang, key: Key): string {
  return say[lang][key]
}
function money(value: number) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}
function quote(gear: Gear) {
  const trip = gear === 'auto' ? 78000 : 73000
  return { trip, back: 7000, total: trip + 7000 }
}

const COLOR_IDS = ['black', 'white', 'silver', 'blue'] as const

// Tanlangan mashina ekranlar orasida bo‘lishiladi (backend profili kelguncha mahalliy).
const useCar = create<{ car: Car; setCar: (car: Car) => void }>((set) => ({
  car: {
    brand: 'Chevrolet Malibu',
    color: 'black',
    plate: '01 B 555 CA',
    gear: 'auto',
    passport: true,
    letter: false,
  },
  setCar: (car) => set({ car }),
}))

function usePeregon() {
  return (useRoute().params ?? {}) as PeregonParams
}

function Shell({ children, map = false }: { children: ReactNode; map?: boolean }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      {map ? (
        <View style={{ flex: 1 }}>{children}</View>
      ) : (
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

export function PeregonScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [from, setFrom] = useState('Yunusobod, Amir Temur 108')
  const [to, setTo] = useState('Uy · Chilonzor 9-kvartal')
  const mine = useCar((st) => st.car)
  const setCar = useCar((st) => st.setCar)
  const price = quote(mine.gear)
  const ready = from.trim().length > 1 && to.trim().length > 1
  function gear(next: Gear) {
    setCar({ ...mine, gear: next })
  }
  return (
    <Shell>
      <Head
        title={s(lang, 'title')}
        right={(
          <Pressable onPress={() => Alert.alert(s(lang, 'info'), s(lang, 'heroSub'))} hitSlop={8}>
            <Text style={{ color: p.tint, fontSize: 18, fontWeight: '700' }}>i</Text>
          </Pressable>
        )}
      />
      <View style={{ marginTop: 16, borderRadius: 18, padding: 16, backgroundColor: '#6D4AFF' }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>◎</Text>
          </View>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F5C400', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#3F3A1F', fontWeight: '700' }}>⌥</Text>
          </View>
        </View>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 12 }}>{s(lang, 'hero')}</Text>
        <Text style={{ color: 'rgba(255,255,255,0.9)', marginTop: 6, lineHeight: 20 }}>{s(lang, 'heroSub')}</Text>
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16 }}>
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10, marginLeft: 14 }}>{s(lang, 'parked')}</Text>
        <TextInput value={from} onChangeText={setFrom} placeholder={s(lang, 'parked')} placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36, paddingHorizontal: 14 }} />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10, marginLeft: 14 }}>{s(lang, 'dest')}</Text>
        <TextInput value={to} onChangeText={setTo} placeholder={s(lang, 'dest')} placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36, paddingHorizontal: 14, marginBottom: 6 }} />
      </View>
      <Pressable onPress={() => navigation.navigate('p2')} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.muted, fontSize: 12 }}>{s(lang, 'mine')}</Text>
          <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{mine.brand} · {mine.plate}</Text>
        </View>
        <Text style={{ color: p.tint, fontWeight: '700' }}>{s(lang, 'change')}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {(['auto', 'manual'] as Gear[]).map((item) => {
          const on = mine.gear === item
          return (
            <Pressable key={item} onPress={() => gear(item)} style={{ flex: 1, height: 46, borderRadius: 14, backgroundColor: on ? p.soft : p.card, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{s(lang, item)}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.soft, borderRadius: 14, padding: 12 }}>
        <Text style={{ color: p.tealDeep, lineHeight: 20 }}>{s(lang, 'checked')}</Text>
      </View>
      <Text style={{ color: p.faint, marginTop: 16 }}>{s(lang, 'estimate')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <Text style={{ flex: 1, color: p.ink, fontSize: 28, fontWeight: '700' }}>{money(price.total)} {s(lang, 'sum')}</Text>
        <Text style={{ color: p.muted }}>{s(lang, 'eta')}</Text>
      </View>
      {!ready ? <Text style={{ color: p.danger, marginTop: 8 }}>{s(lang, 'need')}</Text> : null}
      <Primary
        label={s(lang, 'call')}
        disabled={!ready}
        onPress={() => navigation.navigate('p3', { from: from.trim(), to: to.trim(), gear: mine.gear, total: price.total })}
      />
    </Shell>
  )
}

export function CarScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const car = useCar((st) => st.car)
  const setCar = useCar((st) => st.setCar)
  const [brand, setBrand] = useState(car.brand)
  const [color, setColor] = useState(car.color)
  const [plate, setPlate] = useState(car.plate)
  const [gear, setGear] = useState<Gear>(car.gear)
  const [passport, setPassport] = useState(car.passport)
  const [letter, setLetter] = useState(car.letter)
  const colors = s(lang, 'colors').split(',')
  const colorIds = COLOR_IDS
  const ready = brand.trim().length > 1 && plate.trim().length > 4
  return (
    <Shell>
      <Head title={s(lang, 'mine')} />
      <View style={{ marginTop: 16, height: 140, borderRadius: 18, backgroundColor: p.dark ? '#2A2144' : '#F3E8FF', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#6D4AFF', fontSize: 22 }}>▣</Text>
        </View>
        <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: p.ink }}>
          <Text style={{ color: p.ink, fontWeight: '700', letterSpacing: 1 }}>{plate || '—'}</Text>
        </View>
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, paddingHorizontal: 14 }}>
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10 }}>{s(lang, 'brand')}</Text>
        <TextInput value={brand} onChangeText={setBrand} placeholder={s(lang, 'brand')} placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36 }} />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10 }}>{s(lang, 'color')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
          {colorIds.map((id, index) => {
            const on = color === id
            return (
              <Pressable key={id} onPress={() => setColor(id)} style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: on ? p.soft : p.field, justifyContent: 'center' }}>
                <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{colors[index]}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10 }}>{s(lang, 'plate')}</Text>
        <TextInput value={plate} onChangeText={setPlate} autoCapitalize="characters" placeholder="01 A 000 AA" placeholderTextColor={p.faint} style={{ color: p.ink, fontWeight: '700', height: 36 }} />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Text style={{ color: p.faint, fontSize: 12, marginTop: 10 }}>{s(lang, 'box')}</Text>
        <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 10 }}>
          {(['auto', 'manual'] as Gear[]).map((item) => {
            const on = gear === item
            return (
              <Pressable key={item} onPress={() => setGear(item)} style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: on ? p.soft : p.field, justifyContent: 'center' }}>
                <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{s(lang, item)}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16 }}>{s(lang, 'docs').toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        <Pressable onPress={() => setPassport((value) => !value)} style={{ flex: 1, backgroundColor: p.card, borderRadius: 16, padding: 14, minHeight: 96 }}>
          <Text style={{ color: passport ? p.ok : p.muted, fontWeight: '700' }}>{passport ? '✓' : '○'}</Text>
          <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>{s(lang, 'passport')}</Text>
          <Text style={{ color: passport ? p.ok : p.muted, marginTop: 2 }}>{passport ? s(lang, 'uploaded') : s(lang, 'shoot')}</Text>
        </Pressable>
        <Pressable onPress={() => setLetter((value) => !value)} style={{ flex: 1, backgroundColor: p.card, borderRadius: 16, padding: 14, minHeight: 96 }}>
          <Text style={{ color: letter ? p.ok : p.muted, fontWeight: '700' }}>{letter ? '✓' : '▣'}</Text>
          <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>{s(lang, 'letter')}</Text>
          <Text style={{ color: letter ? p.ok : p.muted, marginTop: 2 }}>{letter ? s(lang, 'uploaded') : s(lang, 'shoot')}</Text>
        </Pressable>
      </View>
      <Primary
        label={s(lang, 'save')}
        disabled={!ready}
        onPress={() => {
          setCar({ brand: brand.trim(), color, plate: plate.trim().toUpperCase(), gear, passport, letter })
          navigation.goBack()
        }}
      />
    </Shell>
  )
}

export function WalkScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const insets = useSafeAreaInsets()
  const params = usePeregon()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const [sheetH, setSheetH] = useState(0)
  return (
    <Shell map>
      <LiveMap bottomInset={84 + sheetH} />
      <MapChrome style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
        <BackBtn />
      </MapChrome>
      <MapChrome onHeight={setSheetH} style={{ position: 'absolute', left: 16, right: 16, bottom: 84, backgroundColor: p.card, borderRadius: 18, padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: p.ink, fontSize: 18, fontWeight: '700' }}>{s(lang, 'soon')}</Text>
          <Text style={{ color: '#6D4AFF', backgroundColor: p.dark ? '#2A2144' : '#F3E8FF', overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, fontWeight: '700' }}>{s(lang, 'title')}</Text>
        </View>
        <Text style={{ color: p.muted, marginTop: 4 }}>{s(lang, 'walk')}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 10 }}>Jasur T.  ★ 5.0</Text>
        <Text style={{ color: p.muted, marginTop: 2 }}>{s(lang, 'years')}</Text>
        <View style={{ marginTop: 10, backgroundColor: p.soft, borderRadius: 12, padding: 10 }}>
          <Text style={{ color: p.tealDeep }}>{s(lang, 'insured')}</Text>
        </View>
        {open ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <TextInput value={text} onChangeText={setText} placeholder={s(lang, 'write')} placeholderTextColor={p.faint} style={{ flex: 1, height: 42, borderRadius: 12, backgroundColor: p.field, color: p.ink, paddingHorizontal: 12 }} />
            <Pressable
              onPress={() => { if (text.trim()) { setSent(true); setText(''); setOpen(false) } }}
              style={{ height: 42, paddingHorizontal: 12, borderRadius: 12, backgroundColor: p.teal, justifyContent: 'center' }}
            >
              <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'send')}</Text>
            </Pressable>
          </View>
        ) : null}
        {sent ? <Text style={{ color: p.ok, marginTop: 8 }}>{s(lang, 'sent')}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Pressable onPress={() => Linking.openURL('tel:+998901112233')} style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: p.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.tealDeep, fontWeight: '700' }}>{s(lang, 'phone')}</Text>
          </Pressable>
          <Pressable onPress={() => setOpen(true)} style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'message')}</Text>
          </Pressable>
        </View>
        <Primary label={s(lang, 'arrived')} onPress={() => navigation.navigate('p4', params)} />
      </MapChrome>
    </Shell>
  )
}

export function DriveScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const insets = useSafeAreaInsets()
  const params = usePeregon()
  const car = useCar((st) => st.car)
  const steps = s(lang, 'steps').split(',')
  const [step, setStep] = useState(1)
  function sos() {
    Alert.alert('SOS', s(lang, 'sosAsk'), [
      { text: s(lang, 'no'), style: 'cancel' },
      { text: '112', onPress: () => Linking.openURL('tel:112') },
    ])
  }
  const [sheetH, setSheetH] = useState(0)
  return (
    <Shell map>
      <LiveMap bottomInset={84 + sheetH} />
      <MapChrome style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, backgroundColor: p.dark ? '#111827' : '#0F172A', borderRadius: 16, padding: 14 }}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>{s(lang, 'homeIn')}</Text>
        <Text style={{ color: '#D1D5DB', marginTop: 4 }}>{params.to || 'Chilonzor 9-kvartal'} · 5.7 km</Text>
      </MapChrome>
      <MapChrome onHeight={setSheetH} style={{ position: 'absolute', left: 16, right: 16, bottom: 84, backgroundColor: p.card, borderRadius: 18, padding: 14 }}>
        <View style={{ flexDirection: 'row' }}>
          {steps.map((label, index) => (
            <Pressable key={label} onPress={() => setStep(index)} style={{ flex: 1, alignItems: 'center' }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: index <= step ? '#6D4AFF' : p.field, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: index <= step ? '#fff' : p.muted, fontWeight: '700' }}>{index < step ? '✓' : index + 1}</Text>
              </View>
              <Text style={{ color: index <= step ? p.ink : p.muted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: 12, backgroundColor: p.dark ? '#2A2144' : '#F3E8FF', borderRadius: 12, padding: 12 }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'driving')}</Text>
          <Text style={{ color: p.muted, marginTop: 2 }}>{s(lang, 'speed')} · {car.brand} {car.plate}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Pressable onPress={() => Share.share({ message: `${params.from || ''} → ${params.to || ''}` })} style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'share')}</Text>
          </Pressable>
          <Pressable onPress={sos} style={{ flex: 1, height: 46, borderRadius: 12, backgroundColor: p.dark ? '#3A1717' : '#FDECEC', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.danger, fontWeight: '700' }}>SOS</Text>
          </Pressable>
        </View>
        <Primary label={s(lang, 'done')} onPress={() => navigation.navigate('p5', params)} />
      </MapChrome>
    </Shell>
  )
}

export function KeysScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = usePeregon()
  const car = useCar((st) => st.car)
  const price = quote(params.gear || car.gear)
  const [stars, setStars] = useState(0)
  const rows = [
    [s(lang, 'trip'), price.trip],
    [s(lang, 'backFee'), price.back],
  ] as const
  return (
    <Shell>
      <View style={{ alignItems: 'center', marginTop: 28 }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: p.dark ? '#2A2144' : '#F3E8FF', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#6D4AFF', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#F5C400', fontSize: 22, fontWeight: '700' }}>⌥</Text>
          </View>
        </View>
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 16, textAlign: 'center' }}>{s(lang, 'keys')}</Text>
        <Text style={{ color: p.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>{s(lang, 'keysSub')}</Text>
      </View>
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        {rows.map(([label, value]) => (
          <View key={label} style={{ flexDirection: 'row', marginBottom: 8 }}>
            <Text style={{ flex: 1, color: p.muted }}>{label}</Text>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{money(value)} {s(lang, 'sum')}</Text>
          </View>
        ))}
        <View style={{ height: 1, backgroundColor: p.line, marginVertical: 6 }} />
        <View style={{ flexDirection: 'row' }}>
          <Text style={{ flex: 1, color: p.ink, fontWeight: '700' }}>{s(lang, 'total')}</Text>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{money(params.total || price.total)} {s(lang, 'sum')}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)}>
            <Text style={{ fontSize: 32, color: n <= stars ? '#F5C400' : p.track }}>★</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: p.muted, textAlign: 'center', marginTop: 6 }}>{s(lang, 'rate')}</Text>
      <Primary label={s(lang, 'ready')} disabled={!stars} onPress={() => openTab(navigation, 'c1')} />
    </Shell>
  )
}
