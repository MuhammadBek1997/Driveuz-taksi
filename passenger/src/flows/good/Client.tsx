import { ReactNode, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { homeSvg } from '../../ui/homeSvg'
import { loginSvg } from '../../ui/loginSvg'
import { Lang, Theme, usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { StateCard } from '../../ui/states'
import { useAuthStore } from '../../store/authStore'
import { t } from '../../ui/copy'
import { openTab, useInDash } from '../../store/dashStore'





function Icon({ name, tint }: { name: string; tint?: string }) {
  const p = usePaint()
  let xml = (homeSvg as Record<string, string>)[name] ?? ''
  const width = Number(xml.match(/width="([\d.]+)"/)?.[1] ?? 0)
  const height = Number(xml.match(/height="([\d.]+)"/)?.[1] ?? 0)
  if (tint) xml = xml.replace(/#667085/gi, tint)
  return (
    <View pointerEvents="none">
      <SvgXml xml={tint ? xml : toneIcon(xml, p.dark)} width={width} height={height} />
    </View>
  )
}

const TABS = [
  { icon: 'tabHistory', key: 'history', go: 'c2' },
  { icon: 'tabMap', key: 'map', go: 'c4' },
  { icon: 'tabTaxi', key: 'taxi', go: 'c1' },
  { icon: 'tabMarket', key: 'market', go: 'm1' },
  { icon: 'tabProfile', key: 'profile', go: 'c5' },
] as const

export function ClientTabs({ active }: { active: string }) {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  return (
    <View
      style={{
        position: 'absolute', left: 12, right: 12, bottom: 22, height: 62, borderRadius: 28,
        shadowColor: '#0F1729', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10,
      }}
    >
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 28, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: p.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.5)' }}>
        <BlurView intensity={60} tint={p.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        {/* Kontrast qatlami — blur ishlamaganda ham matn o'qilishi uchun yarim shaffof fon */}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: p.dark ? 'rgba(31,41,55,0.62)' : 'rgba(255,255,255,0.62)' }} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
      {TABS.map((tab) => {
        const on = tab.go === active
        if (tab.go === 'c1') {
          return (
            <Pressable key={tab.go} onPress={() => !on && openTab(navigation, tab.go)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel="Taksi" style={{ flex: 1, height: 46, alignItems: 'center' }}>
              <View style={{ position: 'absolute', top: -18, width: 58, height: 58, borderRadius: 29, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#0F1729', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
                <Icon name="tabTaxi" />
              </View>
              <Text style={{ position: 'absolute', top: 42, color: p.ink, fontSize: 10, lineHeight: 12, fontWeight: '700' }}>TAXI</Text>
            </Pressable>
          )
        }
        return (
          <Pressable
            key={tab.go}
            onPress={() => !on && openTab(navigation, tab.go)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(lang, tab.key)}
            style={{ flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' }}
          >
            {on ? <View style={{ position: 'absolute', left: 3, right: 3, top: 0, bottom: 0, borderRadius: 23, backgroundColor: p.soft }} /> : null}
            <Icon name={tab.icon} tint={on ? p.tealDeep : undefined} />
            <Text numberOfLines={1} style={{ marginTop: 6, color: on ? p.tealDeep : p.muted, fontSize: 10, lineHeight: 12 }}>{t(lang, tab.key)}</Text>
          </Pressable>
        )
      })}
      </View>
    </View>
  )
}

function Page({ children, tabs }: { children: ReactNode; tabs?: string }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  const inDash = useInDash()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: tabs ? 110 : 28 }}>
        {children}
      </ScrollView>
      {tabs && !inDash ? <ClientTabs active={tabs} /> : null}
    </View>
  )
}

function BackBar({ title, right }: { title: string; right?: ReactNode }) {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const insets = useSafeAreaInsets()
  const back = (loginSvg as Record<string, string>).back ?? ''
  const width = Number(back.match(/width="([\d.]+)"/)?.[1] ?? 36)
  const height = Number(back.match(/height="([\d.]+)"/)?.[1] ?? 36)
  return (
    <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, height: insets.top + 52, flexDirection: 'row', alignItems: 'center' }}>
      <Pressable onPress={() => navigation.goBack()} hitSlop={8}>
        <SvgXml xml={toneIcon(back, p.dark)} width={width} height={height} />
      </Pressable>
      <Text style={{ flex: 1, textAlign: 'center', color: p.ink, fontSize: 16, fontWeight: '700' }}>{title}</Text>
      <View style={{ width: 36, alignItems: 'flex-end' }}>{right}</View>
    </View>
  )
}

const say = {
  UZ: {
    all: 'Hammasi', trips: 'Safarlar', shops: 'Xaridlar', today: 'BUGUN', yesterday: 'KECHA',
    done: 'Yakunlandi', delivered: 'Yetkazildi', onway: 'Yo‘lda', cancelled: 'Bekor qilindi',
    detail: 'Safar tafsiloti', reorder: 'Qayta buyurtma', help: 'Yordam', helped: 'So‘rov yuborildi',
    fare: 'Ekonom tarif', wait: 'Kutish (2 daq)', promo: 'Promokod GOOD20', total: 'Jami', paid: 'Karta orqali to‘landi',
    rate: 'Baholang', tripsN: 'Safar', orders: 'Buyurtma', rating: 'Reyting',
    pay: 'To‘lov usullari', cards: '2 ta karta', places: 'Saqlangan manzillar', fav: 'Sevimlilar',
    notes: 'Bildirishnomalar', on: 'Yoqilgan', main: 'Asosiy sozlamalar', lang: 'Til', support: 'Yordam markazi', logout: 'Chiqish',
    addPlace: 'Manzil qo‘shish', placeName: 'Nomi', favEmpty: 'Hali sevimli joy yo‘q', favAdd: 'Qo‘shish', remove: 'O‘chirish',
    emptyHistory: 'Hali safar yo‘q', emptyTrips: 'Hali safar qilmagansiz', emptyShops: 'Hali xarid yo‘q',
    emptyHistoryBody: 'Birinchi safaringiz shu yerda ko‘rinadi.', orderTaxi: 'Taksi chaqirish',
    emptyNotes: 'Bildirishnoma yo‘q', emptyNotesBody: 'Yangi xabarlar shu yerda ko‘rinadi.',
    favEmptyBody: 'Tez-tez boradigan joylaringizni qo‘shing.',
    account: 'Ma’lumotlar', firstPh: 'Ismingiz', lastPh: 'Familiyangiz', yearPh: 'Tug‘ilgan yil', phonePh: 'Telefon raqam', addPhone: 'Raqam qo‘shish',
    read: 'O‘qildi', mark: 'Hammasi',
    settings: 'Sozlamalar', push: 'Push bildirishnomalar', pushSub: 'Safar va buyurtma holati',
    sms: 'SMS xabarlar', promoN: 'Aksiya va chegirmalar', look: 'KO‘RINISH', light: 'Yorug‘', dark: 'Qorong‘i', system: 'Tizim',
    safety: 'XAVFSIZLIK', face: 'Face ID bilan kirish', share: 'Safarni yaqinlarga ulashish', shareSub: 'Safar boshlanganda havola yuboriladi',
    del: 'Hisobni o‘chirish', delAsk: 'Tasdiqlash',
    methods: 'To‘lov usullari', balance: 'Balans', valid: 'Amal qiladi', primary: 'Asosiy', cash: 'Naqd pul', cashSub: 'Haydovchiga to‘lash',
    add: 'Karta qo‘shish', save: 'Saqlash', holder: 'Karta raqami',
    homePh: 'Uy manzili', workPh: 'Ish manzili',
  },
  CY: {
    all: 'Ҳаммаси', trips: 'Сафарлар', shops: 'Харидлар', today: 'БУГУН', yesterday: 'КЕЧА',
    done: 'Якунланди', delivered: 'Етказилди', onway: 'Йўлда', cancelled: 'Бекор қилинди',
    detail: 'Сафар тафсилоти', reorder: 'Қайта буюртма', help: 'Ёрдам', helped: 'Сўров юборилди',
    fare: 'Эконом тариф', wait: 'Кутиш (2 дақ)', promo: 'Промокод GOOD20', total: 'Жами', paid: 'Карта орқали тўланди',
    rate: 'Баҳоланг', tripsN: 'Сафар', orders: 'Буюртма', rating: 'Рейтинг',
    pay: 'Тўлов усуллари', cards: '2 та карта', places: 'Сақланган манзиллар', fav: 'Севимлилар',
    notes: 'Билдиришномалар', on: 'Ёқилган', main: 'Асосий созламалар', lang: 'Тил', support: 'Ёрдам маркази', logout: 'Чиқиш',
    addPlace: 'Манзил қўшиш', placeName: 'Номи', favEmpty: 'Ҳали севимли жой йўқ', favAdd: 'Қўшиш', remove: 'Ўчириш',
    emptyHistory: 'Ҳали сафар йўқ', emptyTrips: 'Ҳали сафар қилмагансиз', emptyShops: 'Ҳали харид йўқ',
    emptyHistoryBody: 'Биринчи сафарингиз шу ерда кўринади.', orderTaxi: 'Такси чақириш',
    emptyNotes: 'Билдиришнома йўқ', emptyNotesBody: 'Янги хабарлар шу ерда кўринади.',
    favEmptyBody: 'Тез-тез борадиган жойларингизни қўшинг.',
    account: 'Маълумотлар', firstPh: 'Исмингиз', lastPh: 'Фамилиянгиз', yearPh: 'Туғилган йил', phonePh: 'Телефон рақам', addPhone: 'Рақам қўшиш',
    read: 'Ўқилди', mark: 'Ҳаммаси',
    settings: 'Созламалар', push: 'Push билдиришномалар', pushSub: 'Сафар ва буюртма ҳолати',
    sms: 'SMS хабарлар', promoN: 'Акция ва чегирмалар', look: 'КЎРИНИШ', light: 'Ёруғ', dark: 'Қоронғи', system: 'Тизим',
    safety: 'ХАВФСИЗЛИК', face: 'Face ID билан кириш', share: 'Сафарни яқинларга улашиш', shareSub: 'Сафар бошланганда ҳавола юборилади',
    del: 'Ҳисобни ўчириш', delAsk: 'Тасдиқлаш',
    methods: 'Тўлов усуллари', balance: 'Баланс', valid: 'Амал қилади', primary: 'Асосий', cash: 'Нақд пул', cashSub: 'Ҳайдовчига тўлаш',
    add: 'Карта қўшиш', save: 'Сақлаш', holder: 'Карта рақами',
    homePh: 'Уй манзили', workPh: 'Иш манзили',
  },
  RU: {
    all: 'Все', trips: 'Поездки', shops: 'Покупки', today: 'СЕГОДНЯ', yesterday: 'ВЧЕРА',
    done: 'Завершено', delivered: 'Доставлено', onway: 'В пути', cancelled: 'Отменено',
    detail: 'Детали поездки', reorder: 'Повторить', help: 'Помощь', helped: 'Запрос отправлен',
    fare: 'Тариф Эконом', wait: 'Ожидание (2 мин)', promo: 'Промокод GOOD20', total: 'Итого', paid: 'Оплачено картой',
    rate: 'Оцените', tripsN: 'Поездки', orders: 'Заказы', rating: 'Рейтинг',
    pay: 'Способы оплаты', cards: '2 карты', places: 'Сохранённые адреса', fav: 'Избранное',
    notes: 'Уведомления', on: 'Включены', main: 'Основные настройки', lang: 'Язык', support: 'Центр помощи', logout: 'Выйти',
    addPlace: 'Добавить адрес', placeName: 'Название', favEmpty: 'Избранных мест пока нет', favAdd: 'Добавить', remove: 'Удалить',
    emptyHistory: 'Поездок пока нет', emptyTrips: 'Вы ещё не ездили', emptyShops: 'Покупок пока нет',
    emptyHistoryBody: 'Здесь появится ваша первая поездка.', orderTaxi: 'Вызвать такси',
    emptyNotes: 'Уведомлений нет', emptyNotesBody: 'Здесь появятся новые сообщения.',
    favEmptyBody: 'Добавьте места, куда часто ездите.',
    account: 'Данные', firstPh: 'Ваше имя', lastPh: 'Ваша фамилия', yearPh: 'Год рождения', phonePh: 'Номер телефона', addPhone: 'Добавить номер',
    read: 'Прочитано', mark: 'Все',
    settings: 'Настройки', push: 'Push-уведомления', pushSub: 'Статус поездки и заказа',
    sms: 'SMS-сообщения', promoN: 'Акции и скидки', look: 'ОФОРМЛЕНИЕ', light: 'Светлая', dark: 'Тёмная', system: 'Система',
    safety: 'БЕЗОПАСНОСТЬ', face: 'Вход по Face ID', share: 'Делиться поездкой', shareSub: 'Ссылка уходит, когда поездка начинается',
    del: 'Удалить аккаунт', delAsk: 'Подтвердить',
    methods: 'Способы оплаты', balance: 'Баланс', valid: 'Действует', primary: 'Основная', cash: 'Наличные', cashSub: 'Оплата водителю',
    add: 'Добавить карту', save: 'Сохранить', holder: 'Номер карты',
    homePh: 'Домашний адрес', workPh: 'Рабочий адрес',
  },
  EN: {
    all: 'All', trips: 'Trips', shops: 'Purchases', today: 'TODAY', yesterday: 'YESTERDAY',
    done: 'Completed', delivered: 'Delivered', onway: 'On the way', cancelled: 'Cancelled',
    detail: 'Trip details', reorder: 'Order again', help: 'Help', helped: 'Request sent',
    fare: 'Economy tariff', wait: 'Waiting (2 min)', promo: 'Promo GOOD20', total: 'Total', paid: 'Paid by card',
    rate: 'Rate', tripsN: 'Trips', orders: 'Orders', rating: 'Rating',
    pay: 'Payment methods', cards: '2 cards', places: 'Saved addresses', fav: 'Favourites',
    notes: 'Notifications', on: 'On', main: 'Main settings', lang: 'Language', support: 'Help centre', logout: 'Log out',
    addPlace: 'Add an address', placeName: 'Name', favEmpty: 'No favourite places yet', favAdd: 'Add', remove: 'Remove',
    emptyHistory: 'No trips yet', emptyTrips: 'You haven’t ridden yet', emptyShops: 'No purchases yet',
    emptyHistoryBody: 'Your first trip will appear here.', orderTaxi: 'Order a taxi',
    emptyNotes: 'No notifications', emptyNotesBody: 'New messages will appear here.',
    favEmptyBody: 'Add the places you go to often.',
    account: 'Details', firstPh: 'Your first name', lastPh: 'Your last name', yearPh: 'Year of birth', phonePh: 'Phone number', addPhone: 'Add a number',
    read: 'Read', mark: 'All',
    settings: 'Settings', push: 'Push notifications', pushSub: 'Trip and order status',
    sms: 'SMS messages', promoN: 'Offers and discounts', look: 'APPEARANCE', light: 'Light', dark: 'Dark', system: 'System',
    safety: 'SAFETY', face: 'Sign in with Face ID', share: 'Share the trip with family', shareSub: 'A link is sent when the trip starts',
    del: 'Delete account', delAsk: 'Confirm',
    methods: 'Payment methods', balance: 'Balance', valid: 'Valid', primary: 'Primary', cash: 'Cash', cashSub: 'Pay the driver',
    add: 'Add a card', save: 'Save', holder: 'Card number',
    homePh: 'Home address', workPh: 'Work address',
  },
} as const

type SKey = keyof (typeof say)['UZ']
function s(lang: Lang, key: SKey) {
  return say[lang][key]
}

type Kind = 'trip' | 'shop'
type Row = { id: string; kind: Kind; day: 'today' | 'yesterday'; title: string; sub: string; amount: string; status: SKey; to?: string }

const ROWS: Row[] = [
  { id: 't1', kind: 'trip', day: 'today', title: 'Uy → Ish', sub: 'Taksi · Ekonom · 08:24', amount: '22 000', status: 'done', to: 'Amir Temur xiyoboni' },
  { id: 's1', kind: 'shop', day: 'today', title: 'Dorixona · 3 ta', sub: 'Oxy Pharm · 11:05', amount: '68 500', status: 'delivered' },
  { id: 's2', kind: 'shop', day: 'today', title: 'Oziq-ovqat · 12 ta', sub: 'Korzinka · 18:40', amount: '214 000', status: 'onway' },
  { id: 't2', kind: 'trip', day: 'yesterday', title: 'Peregon · Yunusobod', sub: 'Haydovchi Sardor · 23:10', amount: '85 000', status: 'done', to: 'Yunusobod' },
  { id: 't3', kind: 'trip', day: 'yesterday', title: 'Toshkent → Samarqand', sub: 'Shaharlararo · 07:00', amount: '150 000', status: 'cancelled', to: 'Samarqand' },
]

function statusColor(status: SKey, paint: { warn: string; danger: string; ok: string }) {
  if (status === 'onway') return paint.warn
  if (status === 'cancelled') return paint.danger
  return paint.ok
}

export function HistoryScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const demo = usePrefs((s) => s.demo)
  const [filter, setFilter] = useState<'all' | Kind>('all')
  const rows = (demo ? ROWS : []).filter((row) => filter === 'all' || row.kind === filter)
  return (
    <Page tabs="c2">
      <Text style={{ color: p.ink, fontSize: 28, fontWeight: '700' }}>{t(lang, 'history')}</Text>
      <View style={{ flexDirection: 'row', backgroundColor: p.card, borderRadius: 12, padding: 3, marginTop: 14 }}>
        {(['all', 'trip', 'shop'] as const).map((id) => {
          const on = filter === id
          const label = id === 'all' ? s(lang, 'all') : id === 'trip' ? s(lang, 'trips') : s(lang, 'shops')
          return (
            <Pressable key={id} onPress={() => setFilter(id)} style={{ flex: 1, height: 30, borderRadius: 10, backgroundColor: on ? p.teal : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: on ? p.onTeal : p.muted, fontSize: 13, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
      {rows.length === 0 ? (
        <StateCard
          icon="🧾"
          title={s(lang, filter === 'shop' ? 'emptyShops' : filter === 'trip' ? 'emptyTrips' : 'emptyHistory')}
          body={s(lang, 'emptyHistoryBody')}
          actionLabel={s(lang, 'orderTaxi')}
          onAction={() => openTab(navigation, 'c1')}
        />
      ) : null}
      {(['today', 'yesterday'] as const).map((day) => {
        const list = rows.filter((row) => row.day === day)
        if (!list.length) return null
        return (
          <View key={day}>
            <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', marginTop: 18, marginBottom: 8 }}>{s(lang, day)}</Text>
            <View style={{ backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
              {list.map((row, index) => (
                <Pressable key={row.id} onPress={() => row.kind === 'trip' && navigation.navigate('c3', row)} style={{ paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: p.line }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700', flex: 1 }}>{row.title}</Text>
                    <Text style={{ color: p.ink, fontSize: 14, fontWeight: '700' }}>{row.amount} so‘m</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text style={{ color: p.muted, fontSize: 12 }}>{row.sub}</Text>
                    <Text style={{ color: statusColor(row.status, p), fontSize: 12, fontWeight: '700' }}>{s(lang, row.status)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        )
      })}
    </Page>
  )
}

export function ReceiptScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const trip = (useRoute().params ?? ROWS[0]) as Row
  const [stars, setStars] = useState(0)
  const [helped, setHelped] = useState(false)
  const lines = [
    [s(lang, 'fare'), '19 000'],
    [s(lang, 'wait'), '1 000'],
    [s(lang, 'promo'), '−4 000'],
  ]
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'detail')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
        <View style={{ backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>Sardor A.</Text>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 4 }}>Chevrolet Cobalt · oq · 01 A 777</Text>
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} hitSlop={4}>
                <Text style={{ fontSize: 22, color: n <= stars ? '#F5C400' : p.track }}>★</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: p.ink, fontSize: 14 }}>Mustaqillik ko‘chasi, 15</Text>
            <Text style={{ color: p.muted, fontSize: 13 }}>08:24</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
            <Text style={{ color: p.ink, fontSize: 14 }}>{trip.to || 'Amir Temur xiyoboni'}</Text>
            <Text style={{ color: p.muted, fontSize: 13 }}>08:46</Text>
          </View>
        </View>
        <View style={{ backgroundColor: p.card, borderRadius: 16, marginTop: 12 }}>
          {lines.map(([left, right], index) => (
            <View key={left} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: p.line }}>
              <Text style={{ color: p.muted, fontSize: 14 }}>{left}</Text>
              <Text style={{ color: p.ink, fontSize: 14 }}>{right} so‘m</Text>
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 14, borderTopWidth: 1, borderTopColor: p.line }}>
            <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{s(lang, 'total')}</Text>
            <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>16 000 so‘m</Text>
          </View>
        </View>
        <Text style={{ color: p.muted, fontSize: 13, marginTop: 10 }}>{s(lang, 'paid')} •••• 4417</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Pressable onPress={() => navigation.navigate('t1', { to: trip.to })} style={{ flex: 1, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{s(lang, 'reorder')}</Text>
          </Pressable>
          <Pressable onPress={() => setHelped(true)} style={{ flex: 1, height: 54, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{helped ? s(lang, 'helped') : s(lang, 'help')}</Text>
          </Pressable>
        </View>
      </ScrollView>
      <ClientTabs active="c2" />
    </View>
  )
}

function RowButton({ title, value, onPress }: { title: string; value?: string; onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}>
      <Text style={{ flex: 1, color: p.ink, fontSize: 15 }}>{title}</Text>
      {value ? <Text style={{ color: p.muted, fontSize: 13, marginRight: 8 }}>{value}</Text> : null}
      <Text style={{ color: p.faint }}>›</Text>
    </Pressable>
  )
}

const LANGS: { id: Lang; label: string }[] = [
  { id: 'UZ', label: "O‘zbekcha" },
  { id: 'CY', label: 'Ўзбекча' },
  { id: 'RU', label: 'Русский' },
  { id: 'EN', label: 'English' },
]

// Faqat dev build uchun: demo ma'lumotni yoqib-o'chirish (empty state'larni sinash).
function DevDemoToggle() {
  const p = usePaint()
  const demo = usePrefs((s) => s.demo)
  const toggleDemo = usePrefs((s) => s.toggleDemo)
  return (
    <Pressable onPress={toggleDemo} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>DEV: Demo ma'lumot</Text>
        <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>O'chirsangiz bo'sh (empty) holatlar ko'rinadi</Text>
      </View>
      <View style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: demo ? p.tint : p.track, justifyContent: 'center', padding: 3 }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', alignSelf: demo ? 'flex-end' : 'flex-start' }} />
      </View>
    </Pressable>
  )
}

export function ProfileScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const setLang = usePrefs((s) => s.setLang)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [langOpen, setLangOpen] = useState(false)
  const name = user?.name || 'Eldor Komilov'
  const phone = user?.phone || '+998 90 123 45 67'
  const initials = name.split(' ').slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
  const langLabel = LANGS.find((item) => item.id === lang)?.label ?? ''
  return (
    <Page tabs="c5">
      <Text style={{ color: p.ink, fontSize: 28, fontWeight: '700' }}>{t(lang, 'profile')}</Text>
      <Pressable onPress={() => navigation.navigate('account')} style={{ marginTop: 14, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.onTeal, fontWeight: '700' }}>{initials}</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ color: p.ink, fontSize: 17, fontWeight: '700' }}>{name}</Text>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 2 }}>{phone}</Text>
        </View>
        <Text style={{ color: p.faint, fontSize: 18 }}>›</Text>
      </Pressable>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, flexDirection: 'row', paddingVertical: 14 }}>
        {[['24', s(lang, 'tripsN')], ['18', s(lang, 'orders')], ['4.9', s(lang, 'rating')]].map(([n, label]) => (
          <View key={label} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: p.ink, fontSize: 20, fontWeight: '700' }}>{n}</Text>
            <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
        <RowButton title={s(lang, 'pay')} value={s(lang, 'cards')} onPress={() => navigation.navigate('c8')} />
        <View style={{ height: 1, backgroundColor: p.line, marginLeft: 14 }} />
        <RowButton title={s(lang, 'places')} value="Uy, Ish" onPress={() => navigation.navigate('places')} />
        <View style={{ height: 1, backgroundColor: p.line, marginLeft: 14 }} />
        <RowButton title={s(lang, 'fav')} onPress={() => navigation.navigate('favorites')} />
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
        <RowButton title={s(lang, 'main')} onPress={() => navigation.navigate('c7')} />
        <View style={{ height: 1, backgroundColor: p.line, marginLeft: 14 }} />
        <RowButton title={s(lang, 'lang')} value={langLabel} onPress={() => setLangOpen((value) => !value)} />
        {langOpen ? (
          <View style={{ padding: 10, gap: 8 }}>
            {LANGS.map((item) => (
              <Pressable key={item.id} onPress={() => { setLang(item.id); setLangOpen(false) }} style={{ height: 40, borderRadius: 10, backgroundColor: lang === item.id ? p.chip : p.canvas, justifyContent: 'center', paddingHorizontal: 12 }}>
                <Text style={{ color: p.ink, fontWeight: '700' }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <View style={{ height: 1, backgroundColor: p.line, marginLeft: 14 }} />
        <RowButton title={s(lang, 'support')} onPress={() => Linking.openURL('tel:+998671000000')} />
      </View>
      {__DEV__ ? <DevDemoToggle /> : null}
      <Pressable onPress={logout} style={{ marginTop: 12, height: 48, borderRadius: 16, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.danger, fontSize: 15, fontWeight: '700' }}>{s(lang, 'logout')}</Text>
      </Pressable>
    </Page>
  )
}

type Note = { id: string; day: 'today' | 'yesterday'; title: string; body: string; time: string }

const ALL_NOTES: Note[] = [
  { id: 'n1', day: 'today', title: 'Haydovchi yetib keldi', body: 'Oq Chevrolet Cobalt sizni kutmoqda. Bepul kutish: 3 daqiqa.', time: '2 daq' },
  { id: 'n2', day: 'today', title: 'Buyurtmangiz yo‘lda', body: 'Korzinka buyurtmasi 15 daqiqada yetkaziladi.', time: '25 daq' },
  { id: 'n3', day: 'today', title: '−30% dorixonada', body: 'Bugun Oxy Pharm’da vitaminlarga chegirma.', time: '1 soat' },
  { id: 'n4', day: 'yesterday', title: 'Safar yakunlandi', body: '16 000 so‘m karta orqali to‘landi. Haydovchini baholang.', time: 'Kecha' },
  { id: 'n5', day: 'yesterday', title: 'Xavfsizlik', body: 'Hisobingizga yangi qurilmadan kirildi.', time: 'Kecha' },
]

export function NotificationsScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const demo = usePrefs((s) => s.demo)
  const NOTES = demo ? ALL_NOTES : []
  const [read, setRead] = useState<string[]>([])
  function open(id: string) {
    setRead((list) => (list.includes(id) ? list : [...list, id]))
  }
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar
        title={s(lang, 'notes')}
        right={
          <Pressable onPress={() => setRead(NOTES.map((item) => item.id))} hitSlop={8}>
            <Text style={{ color: p.tint, fontWeight: '700', fontSize: 12 }}>{s(lang, 'mark')}</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 }}>
        {NOTES.length === 0 ? (
          <StateCard icon="🔔" title={s(lang, 'emptyNotes')} body={s(lang, 'emptyNotesBody')} />
        ) : null}
        {(['today', 'yesterday'] as const).map((day) => {
          if (!NOTES.some((item) => item.day === day)) return null
          return (
          <View key={day}>
            <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', marginTop: 8, marginBottom: 8 }}>{s(lang, day)}</Text>
            {NOTES.filter((item) => item.day === day).map((item) => {
              const seen = read.includes(item.id)
              return (
                <Pressable key={item.id} onPress={() => open(item.id)} style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ flex: 1, color: p.ink, fontSize: 15, fontWeight: '700' }}>{item.title}</Text>
                    <Text style={{ color: p.muted, fontSize: 12 }}>{item.time}</Text>
                    {!seen ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p.teal, marginLeft: 6 }} /> : null}
                  </View>
                  <Text style={{ color: p.muted, fontSize: 13, lineHeight: 18, marginTop: 6 }}>{item.body}</Text>
                  {seen ? <Text style={{ color: p.tint, fontSize: 12, marginTop: 6 }}>{s(lang, 'read')}</Text> : null}
                </Pressable>
              )
            })}
          </View>
          )
        })}
      </ScrollView>
    </View>
  )
}

function SwitchRow({ title, sub, on, onPress }: { title: string; sub?: string; on: boolean; onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10 }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: p.ink, fontSize: 15 }}>{title}</Text>
        {sub ? <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: on ? p.tint : p.track, justifyContent: 'center', paddingHorizontal: 3 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: on ? 'flex-end' : 'flex-start' }} />
      </View>
    </Pressable>
  )
}

export function AccountScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const user = useAuthStore((s) => s.user)
  const updateUser = useAuthStore((s) => s.updateUser)
  const parts = (user?.name || '').trim().split(/\s+/)
  const [first, setFirst] = useState(parts[0] ?? '')
  const [last, setLast] = useState(parts.slice(1).join(' '))
  const [year, setYear] = useState(user?.year ?? '')
  const [phones, setPhones] = useState<string[]>(user?.phones?.length ? user.phones : [user?.phone || ''])
  function save() {
    const list = phones.map((item) => item.trim()).filter(Boolean)
    if (!first.trim() || !list.length) return
    updateUser({
      name: `${first.trim()} ${last.trim()}`.trim(),
      phone: list[0],
      phones: list,
      year: year.trim(),
    })
    navigation.goBack()
  }
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'account')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <View style={{ backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
          <TextInput value={first} onChangeText={setFirst} placeholder={s(lang, 'firstPh')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} />
          <View style={{ height: 1, backgroundColor: p.line }} />
          <TextInput value={last} onChangeText={setLast} placeholder={s(lang, 'lastPh')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} />
          <View style={{ height: 1, backgroundColor: p.line }} />
          <TextInput value={year} onChangeText={(value) => setYear(value.replace(/\D/g, '').slice(0, 4))} placeholder={s(lang, 'yearPh')} placeholderTextColor={p.faint} keyboardType="number-pad" style={{ color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} />
        </View>
        <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
          {phones.map((item, index) => (
            <View key={index}>
              {index ? <View style={{ height: 1, backgroundColor: p.line }} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TextInput
                  value={item}
                  onChangeText={(value) => setPhones((list) => list.map((row, i) => (i === index ? value : row)))}
                  placeholder={s(lang, 'phonePh')}
                  placeholderTextColor={p.faint}
                  keyboardType="phone-pad"
                  style={{ flex: 1, color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }}
                />
                {phones.length > 1 ? (
                  <Pressable onPress={() => setPhones((list) => list.filter((_, i) => i !== index))} hitSlop={8} style={{ paddingRight: 16 }}>
                    <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'remove')}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ))}
        </View>
        <Pressable onPress={() => setPhones((list) => [...list, ''])} style={{ marginTop: 12, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.tint, fontWeight: '700' }}>+ {s(lang, 'addPhone')}</Text>
        </Pressable>
        <Pressable onPress={save} style={{ marginTop: 16, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: first.trim() ? 1 : 0.45 }}>
          <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{s(lang, 'save')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}

export function SavedPlacesScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const [home, setHome] = useState("Mustaqillik ko'chasi, 15")
  const [work, setWork] = useState('')
  const [extra, setExtra] = useState<{ id: string; name: string; address: string }[]>([])
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  function add() {
    if (!name.trim() || !address.trim()) return
    setExtra((list) => [...list, { id: `${Date.now()}`, name: name.trim(), address: address.trim() }])
    setName('')
    setAddress('')
  }
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'places')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <View style={{ backgroundColor: p.card, borderRadius: 16, paddingHorizontal: 14 }}>
          <Text style={{ color: p.muted, fontSize: 12, marginTop: 12 }}>{t(lang, 'home')}</Text>
          <TextInput value={home} onChangeText={setHome} placeholder={s(lang, 'homePh')} placeholderTextColor={p.faint} style={{ height: 44, color: p.ink, fontSize: 15 }} />
          <View style={{ height: 1, backgroundColor: p.line }} />
          <Text style={{ color: p.muted, fontSize: 12, marginTop: 12 }}>{t(lang, 'work')}</Text>
          <TextInput value={work} onChangeText={setWork} placeholder={s(lang, 'workPh')} placeholderTextColor={p.faint} style={{ height: 44, color: p.ink, fontSize: 15 }} />
        </View>
        {extra.map((item) => (
          <View key={item.id} style={{ marginTop: 10, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{item.name}</Text>
              <Text style={{ color: p.muted, fontSize: 13, marginTop: 2 }}>{item.address}</Text>
            </View>
            <Pressable onPress={() => setExtra((list) => list.filter((row) => row.id !== item.id))}>
              <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'remove')}</Text>
            </Pressable>
          </View>
        ))}
        <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <TextInput value={name} onChangeText={setName} placeholder={s(lang, 'placeName')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 15, height: 40 }} />
          <TextInput value={address} onChangeText={setAddress} placeholder={s(lang, 'addPlace')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 15, height: 40 }} />
          <Pressable onPress={add} style={{ marginTop: 8, height: 44, borderRadius: 12, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'favAdd')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  )
}

export function FavoritesScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [items, setItems] = useState<{ id: string; title: string }[]>([
    { id: '1', title: t(lang, 'market') },
    { id: '2', title: t(lang, 'home') },
    { id: '3', title: t(lang, 'work') },
  ])
  const [draft, setDraft] = useState('')
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'fav')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        {items.length === 0 ? <StateCard icon="⭐" title={s(lang, 'favEmpty')} body={s(lang, 'favEmptyBody')} /> : null}
        {items.map((item) => (
          <View key={item.id} style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => navigation.navigate('t1', { to: item.title })} style={{ flex: 1 }}>
              <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{item.title}</Text>
            </Pressable>
            <Pressable onPress={() => setItems((list) => list.filter((row) => row.id !== item.id))} hitSlop={8}>
              <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'remove')}</Text>
            </Pressable>
          </View>
        ))}
        <View style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TextInput value={draft} onChangeText={setDraft} placeholder={s(lang, 'placeName')} placeholderTextColor={p.faint} style={{ flex: 1, color: p.ink, fontSize: 15, height: 40 }} />
          <Pressable
            onPress={() => {
              if (!draft.trim()) return
              setItems((list) => [...list, { id: `${Date.now()}`, title: draft.trim() }])
              setDraft('')
            }}
            style={{ height: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'favAdd')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  )
}

export function SettingsScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const theme = usePrefs((s) => s.theme)
  const setTheme = usePrefs((s) => s.setTheme)
  const logout = useAuthStore((s) => s.logout)
  const [push, setPush] = useState(true)
  const [sms, setSms] = useState(false)
  const [offers, setOffers] = useState(true)
  const [face, setFace] = useState(false)
  const [share, setShare] = useState(true)
  const [ask, setAsk] = useState(false)
  const themes: { id: Theme; key: SKey }[] = [
    { id: 'light', key: 'light' },
    { id: 'dark', key: 'dark' },
    { id: 'system', key: 'system' },
  ]
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'main')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <View style={{ backgroundColor: p.card, borderRadius: 16, overflow: 'hidden', marginBottom: 16 }}>
          <RowButton title={s(lang, 'notes')} value={s(lang, 'on')} onPress={() => navigation.navigate('c6')} />
        </View>
        <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>{s(lang, 'notes').toUpperCase()}</Text>
        <View style={{ backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
          <SwitchRow title={s(lang, 'push')} sub={s(lang, 'pushSub')} on={push} onPress={() => setPush((v) => !v)} />
          <SwitchRow title={s(lang, 'sms')} on={sms} onPress={() => setSms((v) => !v)} />
          <SwitchRow title={s(lang, 'promoN')} on={offers} onPress={() => setOffers((v) => !v)} />
        </View>
        <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', marginTop: 16, marginBottom: 8 }}>{s(lang, 'look')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {themes.map((item) => {
            const on = theme === item.id
            return (
              <Pressable key={item.id} onPress={() => setTheme(item.id)} style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{s(lang, item.key)}</Text>
              </Pressable>
            )
          })}
        </View>
        <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', marginTop: 16, marginBottom: 8 }}>{s(lang, 'safety')}</Text>
        <View style={{ backgroundColor: p.card, borderRadius: 16 }}>
          <SwitchRow title={s(lang, 'face')} on={face} onPress={() => setFace((v) => !v)} />
          <SwitchRow title={s(lang, 'share')} sub={s(lang, 'shareSub')} on={share} onPress={() => setShare((v) => !v)} />
        </View>
        <Pressable onPress={() => (ask ? logout() : setAsk(true))} style={{ marginTop: 16, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.danger, fontWeight: '700' }}>{ask ? s(lang, 'delAsk') : s(lang, 'del')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}

type Card = { id: string; title: string; sub: string }

export function PaymentsScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const [cards, setCards] = useState<Card[]>([
    { id: '4417', title: 'Karta •••• 4417', sub: 'Uzcard' },
    { id: '9032', title: 'Karta •••• 9032', sub: 'Humo' },
    { id: 'cash', title: s(lang, 'cash'), sub: s(lang, 'cashSub') },
    { id: 'pay', title: 'DriveUz Pay', sub: '245 000 so‘m' },
  ])
  const [current, setCurrent] = useState('4417')
  const [adding, setAdding] = useState(false)
  const [number, setNumber] = useState('')
  function save() {
    const digits = number.replace(/\D/g, '')
    if (digits.length < 16) return
    const last = digits.slice(-4)
    setCards((list) => [{ id: last, title: `Karta •••• ${last}`, sub: digits.startsWith('9860') ? 'Humo' : 'Uzcard' }, ...list])
    setCurrent(last)
    setNumber('')
    setAdding(false)
  }
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <BackBar title={s(lang, 'methods')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <View style={{ height: 172, borderRadius: 18, backgroundColor: p.teal, padding: 18, justifyContent: 'space-between' }}>
          <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>DriveUz Pay</Text>
          <Text style={{ color: p.onTeal, fontSize: 18, letterSpacing: 1 }}>•••• •••• •••• 4417</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ color: p.onTeal, opacity: 0.7, fontSize: 12 }}>{s(lang, 'balance')}</Text>
              <Text style={{ color: p.onTeal, fontSize: 20, fontWeight: '700' }}>245 000 so‘m</Text>
            </View>
            <View>
              <Text style={{ color: p.onTeal, opacity: 0.7, fontSize: 12 }}>{s(lang, 'valid')}</Text>
              <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>09/29</Text>
            </View>
          </View>
        </View>
        <View style={{ marginTop: 14, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
          {cards.map((card, index) => {
            const on = current === card.id
            return (
              <Pressable key={card.id} onPress={() => setCurrent(card.id)} style={{ minHeight: 58, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderTopColor: p.line, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{card.id === 'cash' ? s(lang, 'cash') : card.title}</Text>
                  <Text style={{ color: on ? p.tint : p.muted, fontSize: 12, marginTop: 2 }}>{on ? s(lang, 'primary') : card.id === 'cash' ? s(lang, 'cashSub') : card.sub}</Text>
                </View>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: on ? p.teal : p.track, backgroundColor: on ? p.teal : p.card }} />
              </Pressable>
            )
          })}
        </View>
        {adding ? (
          <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
            <TextInput
              value={number}
              onChangeText={(value) => setNumber(value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '))}
              placeholder={s(lang, 'holder')}
              placeholderTextColor={p.faint}
              keyboardType="number-pad"
              style={{ color: p.ink, fontSize: 16 }}
            />
            <Pressable onPress={save} style={{ marginTop: 12, height: 44, borderRadius: 12, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'save')}</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable onPress={() => setAdding(true)} style={{ marginTop: 12, height: 50, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.tint, fontSize: 15, fontWeight: '700' }}>+ {s(lang, 'add')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  )
}
