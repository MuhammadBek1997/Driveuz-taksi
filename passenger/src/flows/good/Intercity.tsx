import { ReactNode, useEffect, useState } from 'react'
import { Alert, Linking, Pressable, ScrollView, Share, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { loginSvg } from '../../ui/loginSvg'
import { Lang, usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { ClientTabs } from './Client'
import { openTab } from '../../store/dashStore'
import { apiError } from '../../services/api'
import {
  bookIntercityTrip,
  cancelIntercityBooking,
  getIntercityBooking,
  listIntercityRoutes,
  matchRoute,
  searchIntercityTrips,
  type IntercityBooking,
  type IntercityTrip,
} from '../../services/intercity'

type Extra = 'ac' | 'trunk' | 'comfort'
type Slot = 'all' | 'morning' | 'day' | 'eve'

type Trip = {
  id: string
  depart: string
  arrive: string
  hours: number
  mins: number
  name: string
  initials: string
  rating: string
  car: string
  extra: Extra
  seats: number
  price: number
  plate: string
  bg: string
  bgDark: string
  fg: string
}

type CityParams = {
  from?: string
  to?: string
  date?: string
  dateLabel?: string
  seats?: number
  tripId?: string
  offer?: number
  agreed?: number
  routeId?: string
  bookingId?: string
  bookingVersion?: number
  departAt?: string
  price?: number
  seatsAvailable?: number
}

const say = {
  UZ: {
    title: 'Shaharlararo', ask: 'Qayerga yo‘l oldingiz?', from: 'Qayerdan', to: 'Qayerga',
    date: 'Sana', people: 'Yo‘lovchilar', person: 'kishi',
    hint: 'Reyslarda narxni o‘zingiz taklif qilasiz — haydovchi rozi bo‘lsa, joy band qilinadi.',
    find: 'Reyslarni qidirish', all: 'Hammasi', morning: 'Ertalab', day: 'Kunduzi', eve: 'Kechqurun',
    per: 'so‘m/kishi', hour: 's', min: 'daq', seat: 'o‘rin', ac: 'Konditsioner', trunk: 'Bagaj', comfort: 'Komfort',
    book: 'Joy band qilish', your: 'Sizning taklifingiz', each: 'so‘m',
    typical: 'Bu yo‘nalishda odatiy narx {a}–{b} ming so‘m',
    note: 'Haydovchiga izoh (bagaj, joy...)', send: 'Taklif yuborish',
    status: 'Taklif holati', youSent: 'Siz taklif qildingiz',
    counter: '{name} qarshi taklif yubordi', left: 'Hozirgina · {n} o‘rindan 1 tasi',
    quote: '“Bagajingiz katta bo‘lsa {n} ming. Sizni uyingizdan olib ketaman.”',
    reject: 'Rad etish', accept: 'Qabul qilish', rejected: 'Rad etildi', looking: 'Ko‘rib chiqmoqda...',
    others: 'Boshqa haydovchilar', otherTrip: 'Boshqa reys',
    taken: 'Haydovchi taklifingizni qabul qildi', open: 'Chiptani ochish',
    ticket: 'Chipta', booked: 'O‘rin band qilindi!',
    bookedSub: 'Haydovchi jo‘nashdan 1 soat oldin qo‘ng‘iroq qiladi',
    when: 'Sana', front: 'Oldi o‘rindiq', driver: 'Haydovchi', car: 'Mashina',
    price: 'Narx', pay: 'To‘lov', cash: 'Naqd · haydovchiga', call: 'Qo‘ng‘iroq', cancel: 'Bekor qilish',
    cancelAsk: 'Chipta bekor qilinsinmi?', no: 'Yo‘q', yes: 'Ha',
    today: 'Bugun', need: 'Ikkala shaharni ham yozing', fits: 'Joyi yetarli reyslar',
    week: 'Yak,Dush,Sesh,Chor,Pay,Jum,Shan',
    months: 'yanvar,fevral,mart,aprel,may,iyun,iyul,avgust,sentabr,oktabr,noyabr,dekabr',
  },
  CY: {
    title: 'Шаҳарлараро', ask: 'Қаерга йўл олдингиз?', from: 'Қаердан', to: 'Қаерга',
    date: 'Сана', people: 'Йўловчилар', person: 'киши',
    hint: 'Рейсларда нархни ўзингиз таклиф қиласиз — ҳайдовчи рози бўлса, жой банд қилинади.',
    find: 'Рейсларни қидириш', all: 'Ҳаммаси', morning: 'Эрталаб', day: 'Кундузи', eve: 'Кечқурун',
    per: 'сўм/киши', hour: 'с', min: 'дақ', seat: 'ўрин', ac: 'Кондиционер', trunk: 'Багаж', comfort: 'Комфорт',
    book: 'Жой банд қилиш', your: 'Сизнинг таклифингиз', each: 'сўм',
    typical: 'Бу йўналишда одатий нарх {a}–{b} минг сўм',
    note: 'Ҳайдовчига изоҳ (багаж, жой...)', send: 'Таклиф юбориш',
    status: 'Таклиф ҳолати', youSent: 'Сиз таклиф қилдингиз',
    counter: '{name} қарши таклиф юборди', left: 'Ҳозиргина · {n} ўриндан 1 таси',
    quote: '“Багажингиз катта бўлса {n} минг. Сизни уйингиздан олиб кетаман.”',
    reject: 'Рад этиш', accept: 'Қабул қилиш', rejected: 'Рад этилди', looking: 'Кўриб чиқмоқда...',
    others: 'Бошқа ҳайдовчилар', otherTrip: 'Бошқа рейс',
    taken: 'Ҳайдовчи таклифингизни қабул қилди', open: 'Чиптани очиш',
    ticket: 'Чипта', booked: 'Ўрин банд қилинди!',
    bookedSub: 'Ҳайдовчи жўнашдан 1 соат олдин қўнғироқ қилади',
    when: 'Сана', front: 'Олди ўриндиқ', driver: 'Ҳайдовчи', car: 'Машина',
    price: 'Нарх', pay: 'Тўлов', cash: 'Нақд · ҳайдовчига', call: 'Қўнғироқ', cancel: 'Бекор қилиш',
    cancelAsk: 'Чипта бекор қилинсинми?', no: 'Йўқ', yes: 'Ҳа',
    today: 'Бугун', need: 'Иккала шаҳарни ҳам ёзинг', fits: 'Жойи етарли рейслар',
    week: 'Як,Душ,Сеш,Чор,Пай,Жум,Шан',
    months: 'январ,феврал,март,апрел,май,июн,июл,август,сентабр,октябр,ноябр,декабр',
  },
  RU: {
    title: 'Межгород', ask: 'Куда едете?', from: 'Откуда', to: 'Куда',
    date: 'Дата', people: 'Пассажиры', person: 'чел.',
    hint: 'Цену предлагаете вы. Если водитель согласится, место бронируется.',
    find: 'Найти рейсы', all: 'Все', morning: 'Утро', day: 'День', eve: 'Вечер',
    per: 'сум/чел.', hour: 'ч', min: 'мин', seat: 'мест', ac: 'Кондиционер', trunk: 'Багажник', comfort: 'Комфорт',
    book: 'Забронировать', your: 'Ваше предложение', each: 'сум',
    typical: 'Обычная цена на этом направлении {a}–{b} тыс. сум',
    note: 'Комментарий водителю (багаж, место...)', send: 'Отправить предложение',
    status: 'Статус предложения', youSent: 'Вы предложили',
    counter: '{name} предложил другую цену', left: 'Только что · 1 из {n} мест',
    quote: '«Если багаж большой — {n} тысяч. Заберу вас из дома.»',
    reject: 'Отклонить', accept: 'Принять', rejected: 'Отклонено', looking: 'Смотрит...',
    others: 'Другие водители', otherTrip: 'Другой рейс',
    taken: 'Водитель принял вашу цену', open: 'Открыть билет',
    ticket: 'Билет', booked: 'Место забронировано!',
    bookedSub: 'Водитель позвонит за час до выезда',
    when: 'Дата', front: 'Переднее сиденье', driver: 'Водитель', car: 'Машина',
    price: 'Цена', pay: 'Оплата', cash: 'Наличные · водителю', call: 'Позвонить', cancel: 'Отменить',
    cancelAsk: 'Отменить билет?', no: 'Нет', yes: 'Да',
    today: 'Сегодня', need: 'Укажите оба города', fits: 'Хватает мест',
    week: 'Вс,Пн,Вт,Ср,Чт,Пт,Сб',
    months: 'января,февраля,марта,апреля,мая,июня,июля,августа,сентября,октября,ноября,декабря',
  },
  EN: {
    title: 'Intercity', ask: 'Where are you heading?', from: 'From', to: 'To',
    date: 'Date', people: 'Passengers', person: 'people',
    hint: 'You offer the price. If the driver agrees, the seat is booked.',
    find: 'Find rides', all: 'All', morning: 'Morning', day: 'Day', eve: 'Evening',
    per: 'so‘m/person', hour: 'h', min: 'min', seat: 'seats', ac: 'Air conditioning', trunk: 'Trunk', comfort: 'Comfort',
    book: 'Book a seat', your: 'Your offer', each: 'so‘m',
    typical: 'Typical price on this route is {a}–{b} thousand so‘m',
    note: 'Note for the driver (luggage, pickup...)', send: 'Send offer',
    status: 'Offer status', youSent: 'You offered',
    counter: '{name} sent a counter offer', left: 'Just now · 1 of {n} seats',
    quote: '“If the luggage is large, {n} thousand. I will pick you up from home.”',
    reject: 'Decline', accept: 'Accept', rejected: 'Declined', looking: 'Reviewing...',
    others: 'Other drivers', otherTrip: 'Another ride',
    taken: 'The driver accepted your price', open: 'Open ticket',
    ticket: 'Ticket', booked: 'Seat booked!',
    bookedSub: 'The driver will call one hour before departure',
    when: 'Date', front: 'Front seat', driver: 'Driver', car: 'Car',
    price: 'Price', pay: 'Payment', cash: 'Cash · to the driver', call: 'Call', cancel: 'Cancel',
    cancelAsk: 'Cancel this ticket?', no: 'No', yes: 'Yes',
    today: 'Today', need: 'Enter both cities', fits: 'Enough seats',
    week: 'Sun,Mon,Tue,Wed,Thu,Fri,Sat',
    months: 'January,February,March,April,May,June,July,August,September,October,November,December',
  },
} as const

type Key = keyof (typeof say)['UZ']
function s(lang: Lang, key: Key): string {
  return say[lang][key]
}
function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))
}
function money(value: number) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

const TRIPS: Trip[] = [
  { id: 'sa', depart: '07:00', arrive: '11:30', hours: 4, mins: 30, name: 'Sardor A.', initials: 'SA', rating: '4.9', car: 'Cobalt', extra: 'ac', seats: 3, price: 150000, plate: '01 A 777 AB', bg: '#E7F0FE', bgDark: '#1E2A44', fg: '#2563EB' },
  { id: 'ak', depart: '09:30', arrive: '14:00', hours: 4, mins: 30, name: 'Aziz K.', initials: 'AK', rating: '4.8', car: 'Gentra', extra: 'trunk', seats: 2, price: 140000, plate: '01 B 214 AA', bg: '#E5F6EF', bgDark: '#4A2217', fg: '#E6401C' },
  { id: 'bt', depart: '13:00', arrive: '17:20', hours: 4, mins: 20, name: 'Bobur T.', initials: 'BT', rating: '5.0', car: 'Malibu', extra: 'comfort', seats: 1, price: 180000, plate: '01 C 090 BA', bg: '#F3E8FF', bgDark: '#2A2144', fg: '#7C3AED' },
  { id: 'dr', depart: '18:30', arrive: '23:00', hours: 4, mins: 30, name: 'Dilshod R.', initials: 'DR', rating: '4.7', car: 'Nexia 3', extra: 'trunk', seats: 4, price: 130000, plate: '01 D 552 BB', bg: '#FFF4D6', bgDark: '#3A2C12', fg: '#B45309' },
]

const CODES: Record<string, string> = {
  toshkent: 'TSH', samarqand: 'SMQ', buxoro: 'BHK', andijon: 'AND', namangan: 'NMA',
  fargona: 'FEG', "farg‘ona": 'FEG', jizzax: 'JIZ', qarshi: 'KSQ', nukus: 'NCU',
  termiz: 'TMZ', urganch: 'UGC', guliston: 'GUL', yangiyer: 'YAN',
}

function useCity() {
  return (useRoute().params ?? {}) as CityParams
}
function slotOf(depart: string): Slot {
  const hour = Number(depart.slice(11, 13) || depart.slice(0, 2))
  if (hour < 12) return 'morning'
  if (hour < 17) return 'day'
  return 'eve'
}
function clockOf(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function codeOf(city: string) {
  const key = city.trim().toLowerCase()
  return CODES[key] || city.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || '---'
}
function days(lang: Lang) {
  const week = s(lang, 'week').split(',')
  const months = s(lang, 'months').split(',')
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date()
    date.setDate(date.getDate() + index)
    const label = index === 0 ? s(lang, 'today') : week[date.getDay()]
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return {
      key: `${date.getFullYear()}-${month}-${day}`,
      label,
      num: String(date.getDate()),
      long: `${date.getDate()}-${months[date.getMonth()]}, ${week[date.getDay()]}`,
    }
  })
}

function Shell({ children }: { children: ReactNode }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 130 }}>
        {children}
      </ScrollView>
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
    <Pressable onPress={onPress} disabled={disabled} style={{ marginTop: 20, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

function Avatar({ trip, dark }: { trip: Trip; dark: boolean }) {
  return (
    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: dark ? trip.bgDark : trip.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: trip.fg, fontWeight: '700' }}>{trip.initials}</Text>
    </View>
  )
}

function icon(path: string, color: string) {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="${path}" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

export function CityScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [from, setFrom] = useState('Yangiyer')
  const [to, setTo] = useState('Toshkent')
  const [day, setDay] = useState(1)
  const [seats, setSeats] = useState(2)
  const list = days(lang)
  const ready = from.trim().length > 1 && to.trim().length > 1
  return (
    <Shell>
      <Head title={s(lang, 'title')} />
      <Text style={{ color: p.ink, fontSize: 28, fontWeight: '700', marginTop: 18 }}>{s(lang, 'ask')}</Text>
      <View style={{ marginTop: 14, backgroundColor: p.card, borderRadius: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 52 }}>
          <Text style={{ width: 36, textAlign: 'center', color: p.tint, fontSize: 16 }}>◉</Text>
          <View style={{ flex: 1, paddingVertical: 8 }}>
            <Text style={{ color: p.faint, fontSize: 12 }}>{s(lang, 'from')}</Text>
            <TextInput value={from} onChangeText={setFrom} placeholder={s(lang, 'from')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 16, fontWeight: '700', height: 28, padding: 0 }} />
          </View>
        </View>
        <View style={{ height: 1, marginLeft: 36, backgroundColor: p.line }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 52 }}>
          <Text style={{ width: 36, textAlign: 'center', color: p.ink, fontSize: 16 }}>◉</Text>
          <View style={{ flex: 1, paddingVertical: 8 }}>
            <Text style={{ color: p.faint, fontSize: 12 }}>{s(lang, 'to')}</Text>
            <TextInput value={to} onChangeText={setTo} placeholder={s(lang, 'to')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 16, fontWeight: '700', height: 28, padding: 0 }} />
          </View>
        </View>
        <Pressable
          onPress={() => { setFrom(to); setTo(from) }}
          style={{ position: 'absolute', right: 12, top: '50%', marginTop: -16, width: 32, height: 32, borderRadius: 16, backgroundColor: p.canvas, alignItems: 'center', justifyContent: 'center' }}
        >
          <SvgXml xml={icon('M7 7h10M14 4l3 3-3 3M17 17H7M10 14l-3 3 3 3', p.muted)} width={18} height={18} />
        </Pressable>
      </View>
      <Text style={{ color: p.ink, fontWeight: '700', marginTop: 18 }}>{s(lang, 'date')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
        {list.map((item, index) => {
          const on = day === index
          return (
            <Pressable key={item.key} onPress={() => setDay(index)} style={{ width: 64, height: 68, borderRadius: 16, backgroundColor: on ? p.tint : p.card, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: on ? p.onTeal : p.muted, fontSize: 12 }}>{item.label}</Text>
              <Text style={{ color: on ? '#fff' : p.ink, fontSize: 18, fontWeight: '700', marginTop: 2 }}>{item.num}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
      <View style={{ marginTop: 6, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'people')}</Text>
          <Text style={{ color: p.muted, marginTop: 2 }}>{seats} {s(lang, 'person')}</Text>
        </View>
        <Pressable onPress={() => setSeats((value) => Math.max(1, value - 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.ink, fontSize: 20 }}>−</Text>
        </Pressable>
        <Text style={{ width: 28, textAlign: 'center', color: p.ink, fontWeight: '700' }}>{seats}</Text>
        <Pressable onPress={() => setSeats((value) => Math.min(4, value + 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.onTeal, fontSize: 20 }}>+</Text>
        </Pressable>
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.soft, borderRadius: 14, padding: 12 }}>
        <Text style={{ color: p.tealDeep, lineHeight: 20 }}>{s(lang, 'hint')}</Text>
      </View>
      {!ready ? <Text style={{ color: p.danger, marginTop: 10 }}>{s(lang, 'need')}</Text> : null}
      <Primary
        label={s(lang, 'find')}
        disabled={!ready}
        onPress={() => {
          void listIntercityRoutes()
            .then((routes) => {
              const route = matchRoute(routes, from.trim(), to.trim())
              if (!route) {
                Alert.alert('', s(lang, 'need'))
                return
              }
              navigation.navigate('i2', {
                from: route.fromName,
                to: route.toName,
                date: list[day].key,
                dateLabel: list[day].long,
                seats,
                routeId: route.id,
              })
            })
            .catch((err) => Alert.alert('', apiError(err)))
        }}
      />
    </Shell>
  )
}

export function TripsScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = useCity()
  const [slot, setSlot] = useState<Slot>('all')
  const [fits, setFits] = useState(false)
  const [trips, setTrips] = useState<IntercityTrip[]>([])
  const [error, setError] = useState('')
  const need = params.seats || 1
  const filters: Slot[] = ['all', 'morning', 'day', 'eve']
  useEffect(() => {
    if (!params.routeId || !params.date) return
    searchIntercityTrips(params.routeId, params.date)
      .then((items) => {
        setTrips(items)
        setError('')
      })
      .catch((err) => setError(apiError(err)))
  }, [params.routeId, params.date])
  const rows = trips.filter((item) => (slot === 'all' || slotOf(item.departAt) === slot) && (!fits || item.seatsAvailable >= need))
  return (
    <Shell>
      <Head
        title={`${params.from || 'Yangiyer'} → ${params.to || 'Toshkent'}`}
        right={(
          <Pressable onPress={() => setFits((value) => !value)} hitSlop={8}>
            <SvgXml xml={icon('M4 7h16M7 12h10M10 17h4', fits ? p.tint : p.ink)} width={20} height={20} />
          </Pressable>
        )}
      />
      {fits ? <Text style={{ color: p.tint, fontSize: 12, marginTop: 8 }}>{s(lang, 'fits')}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {filters.map((item) => {
          const on = slot === item
          return (
            <Pressable key={item} onPress={() => setSlot(item)} style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: on ? p.tint : p.card, justifyContent: 'center' }}>
              <Text style={{ color: on ? p.onTeal : p.ink, fontWeight: '700' }}>{s(lang, item)}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      {rows.length === 0 && !error ? <Text style={{ color: p.muted, marginTop: 12 }}>{s(lang, 'looking')}</Text> : null}
      {rows.map((item) => (
        <Pressable
          key={item.id}
          onPress={() => navigation.navigate('i3', {
            ...params,
            tripId: item.id,
            departAt: item.departAt,
            price: item.pricePerSeat,
            seatsAvailable: item.seatsAvailable,
          })}
          style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, marginBottom: 10 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700' }}>{clockOf(item.departAt)}</Text>
              <Text style={{ color: p.muted, fontSize: 12 }}>{params.from}</Text>
            </View>
            <View style={{ flex: 1.2, alignItems: 'center' }}>
              <Text style={{ color: p.faint, fontSize: 12 }}>{item.vehicleClass}</Text>
              <View style={{ height: 2, alignSelf: 'stretch', backgroundColor: p.line, marginTop: 6, borderRadius: 1 }} />
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700' }}>{item.seatsAvailable} {s(lang, 'seat')}</Text>
              <Text style={{ color: p.muted, fontSize: 12 }}>{params.to}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{money(item.pricePerSeat)} {s(lang, 'per')}</Text>
            </View>
          </View>
        </Pressable>
      ))}
    </Shell>
  )
}

export function OfferScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = useCity()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const seats = params.seats || 1
  const price = params.price || 0
  async function book() {
    if (!params.tripId || busy) return
    setBusy(true)
    try {
      const booking = await bookIntercityTrip(params.tripId, seats)
      navigation.navigate('i4', {
        ...params,
        bookingId: booking.id,
        bookingVersion: booking.version,
        agreed: booking.total,
      })
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell>
      <Head title={s(lang, 'book')} />
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700' }}>{params.departAt ? clockOf(params.departAt) : '—'}</Text>
        <Text style={{ color: p.muted, marginTop: 4 }}>{params.from} → {params.to}</Text>
        <Text style={{ color: p.muted, marginTop: 8 }}>{params.dateLabel}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 12 }}>{money(price)} {s(lang, 'each')} · {seats} {s(lang, 'person')}</Text>
        <Text style={{ color: p.muted, marginTop: 4 }}>{s(lang, 'cash')}</Text>
      </View>
      {error ? <Text style={{ color: p.danger, marginTop: 12 }}>{error}</Text> : null}
      <Primary label={busy ? s(lang, 'looking') : s(lang, 'book')} disabled={busy || !params.tripId} onPress={() => { void book() }} />
    </Shell>
  )
}

export function OfferStatusScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = useCity()
  const [booking, setBooking] = useState<IntercityBooking | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!params.bookingId) return undefined
    let cancelled = false
    const tick = () => {
      getIntercityBooking(params.bookingId!)
        .then((next) => {
          if (cancelled) return
          setBooking(next)
          setError('')
          if (next.state === 'confirmed' || next.state === 'boarded') {
            navigation.navigate('i5', { ...params, bookingVersion: next.version, agreed: next.total })
          }
        })
        .catch((err) => {
          if (!cancelled) setError(apiError(err))
        })
    }
    tick()
    const timer = setInterval(tick, 4000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [params.bookingId, navigation])
  const declined = booking?.state === 'declined' || booking?.state === 'cancelled' || booking?.state === 'expired'
  return (
    <Shell>
      <Head title={s(lang, 'status')} />
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.muted }}>{s(lang, 'youSent')}</Text>
        <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700', marginTop: 4 }}>{booking?.state || s(lang, 'looking')}</Text>
        <Text style={{ color: p.muted, marginTop: 8 }}>{money(params.agreed || booking?.total || 0)} {s(lang, 'each')}</Text>
      </View>
      {error ? <Text style={{ color: p.danger, marginTop: 12 }}>{error}</Text> : null}
      {declined ? (
        <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'rejected')}</Text>
          <Primary label={s(lang, 'otherTrip')} onPress={() => navigation.goBack()} />
        </View>
      ) : (
        <Text style={{ color: p.muted, marginTop: 12 }}>{s(lang, 'looking')}</Text>
      )}
    </Shell>
  )
}

export function TicketScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = useCity()
  const [booking, setBooking] = useState<IntercityBooking | null>(null)
  const [error, setError] = useState('')
  const from = params.from || 'Yangiyer'
  const to = params.to || 'Toshkent'
  const depart = booking?.departAt ? clockOf(booking.departAt) : (params.departAt ? clockOf(params.departAt) : '—')
  const price = booking?.total || params.agreed || 0
  const text = `${from} ${depart} → ${to}\n${booking?.vehicleLabel || ''} ${booking?.plate || ''}\n${money(price)} ${s(lang, 'each')}`
  useEffect(() => {
    if (!params.bookingId) return
    getIntercityBooking(params.bookingId)
      .then((next) => {
        setBooking(next)
        setError('')
      })
      .catch((err) => setError(apiError(err)))
  }, [params.bookingId])
  function cancel() {
    Alert.alert(s(lang, 'cancelAsk'), '', [
      { text: s(lang, 'no'), style: 'cancel' },
      {
        text: s(lang, 'yes'),
        style: 'destructive',
        onPress: () => {
          if (!params.bookingId) {
            openTab(navigation, 'c1')
            return
          }
          void cancelIntercityBooking(params.bookingId, booking?.version || params.bookingVersion || 1)
            .then(() => openTab(navigation, 'c1'))
            .catch((err) => setError(apiError(err)))
        },
      },
    ])
  }
  return (
    <Shell>
      <Head
        title={s(lang, 'ticket')}
        right={(
          <Pressable onPress={() => Share.share({ message: text })} hitSlop={8}>
            <Text style={{ color: p.tint, fontSize: 18 }}>↑</Text>
          </Pressable>
        )}
      />
      <View style={{ alignItems: 'center', marginTop: 18 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: p.ok, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 28, fontWeight: '700' }}>✓</Text>
        </View>
        <Text style={{ color: p.ink, fontSize: 24, fontWeight: '700', marginTop: 12, textAlign: 'center' }}>{s(lang, 'booked')}</Text>
        <Text style={{ color: p.muted, textAlign: 'center', marginTop: 6 }}>{booking?.pickupAddress || s(lang, 'bookedSub')}</Text>
      </View>
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      <View style={{ marginTop: 16, borderRadius: 18, overflow: 'hidden', backgroundColor: p.card }}>
        <View style={{ backgroundColor: p.teal, padding: 16, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: p.onTeal, fontSize: 22, fontWeight: '700' }}>{codeOf(from)}</Text>
            <Text style={{ color: '#fff', marginTop: 2 }}>{from} · {depart}</Text>
          </View>
          <Text style={{ color: '#fff', fontSize: 18 }}>→</Text>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700' }}>{codeOf(to)}</Text>
            <Text style={{ color: '#fff', marginTop: 2 }}>{to}</Text>
          </View>
        </View>
        <View style={{ padding: 16, flexDirection: 'row' }}>
          <View style={{ flex: 1, gap: 12 }}>
            <View>
              <Text style={{ color: p.faint }}>{s(lang, 'when')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{params.dateLabel}</Text>
            </View>
            <View>
              <Text style={{ color: p.faint }}>{s(lang, 'price')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{money(price)} {s(lang, 'each')}</Text>
            </View>
          </View>
          <View style={{ flex: 1, gap: 12 }}>
            <View>
              <Text style={{ color: p.faint }}>{s(lang, 'seat')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{params.seats || booking?.seats || 1} {s(lang, 'seat')}</Text>
            </View>
            <View>
              <Text style={{ color: p.faint }}>{s(lang, 'car')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{booking?.vehicleLabel || '—'} · {booking?.plate || '—'}</Text>
            </View>
            <View>
              <Text style={{ color: p.faint }}>{s(lang, 'pay')}</Text>
              <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{s(lang, 'cash')}</Text>
            </View>
          </View>
        </View>
      </View>
      <Pressable onPress={cancel} style={{ marginTop: 14, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'cancel')}</Text>
      </Pressable>
    </Shell>
  )
}
