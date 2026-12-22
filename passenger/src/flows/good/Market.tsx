import { ReactNode, useEffect, useState } from 'react'
import { Alert, Pressable, ScrollView, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { SvgXml } from 'react-native-svg'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { loginSvg } from '../../ui/loginSvg'
import { Lang, usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { StateCard } from '../../ui/states'
import { cartFromServer, cartTotal, CartItem, useCart } from '../../store/cartStore'
import { apiError, toApiError } from '../../services/api'
import { newId } from '../../services/ids'
import {
  cancelMarketOrder,
  clearMarketCart,
  createMarketOrder,
  deleteMarketCartItem,
  estimateMarketCheckout,
  getMarketCart,
  getMarketHandoverCode,
  getMarketMenu,
  getMarketOrder,
  listMarketStores,
  MARKET_DROPOFF,
  putMarketCartItem,
  type MarketStore,
} from '../../services/market'
import { ClientTabs } from './Client'
import { openTab, useInDash } from '../../store/dashStore'

type Product = { id: string; title: string; sub: string; price: number; old?: number; rx?: boolean; group?: string; storeId?: string }

const say = {
  UZ: {
    title: 'Marketplace', search: 'Mahsulot, do‘kon yoki dori', promo: 'Birinchi buyurtma', promoSub: 'Yetkazish bepul', promoTime: '30 daqiqada eshigingizgacha',
    sections: 'Bo‘limlar', all: 'Hammasi', food: 'Oziq-ovqat', drug: 'Dorixona', cafe: 'Restoran va kafe', tech: 'Kerakli jihozlar', house: 'Xo‘jalik mollari', gift: 'Gul va sovg‘alar',
    cart: 'Savat', cartN: 'ta mahsulot', toCart: 'Savatga', add: 'Savatga qo‘shish', clear: 'Tozalash', more: 'Yana qo‘shish',
    code: 'Promokod kiriting', apply: 'Qo‘llash', applied: 'Qo‘llandi', goods: 'Mahsulotlar', delivery: 'Yetkazib berish', free: 'Bepul', total: 'Jami',
    checkout: 'Rasmiylashtirish', pay: 'To‘lash', address: 'Yetkazish manzili', when: 'Yetkazish vaqti', now: 'Hozir', later: 'Rejalashtirish', timePh: 'Vaqt tanlash',
    method: 'To‘lov usuli', card: 'Karta •••• 4417', payBal: 'DriveUz Pay · 245 000', cash: 'Naqd pul kuryerga', note: 'Kuryerga izoh',
    accepted: 'Buyurtma qabul qilindi!', acceptedSub: 'Do‘kon buyurtmani tayyorlamoqda. Kuryer 20–30 daqiqada yetkazadi.',
    orderNo: 'Buyurtma raqami', paid: 'To‘landi', track: 'Buyurtmani kuzatish', home: 'Bosh sahifaga',
    eta: '9 daqiqada yetadi', onWay: 'Kuryer yo‘lda · 1.3 km', steps: ['Qabul', 'Tayyor', 'Yo‘lda', 'Yetkazildi'],
    courier: 'Doniyor · kuryer', moto: 'Moto · 4.9', pin: 'Topshirish kodi', delivered: 'Yetkazildi',
    rateTitle: 'Buyurtma yetkazildi', rateCourier: 'Kuryerni baholang', rateShop: 'Do‘kon qanday?', send: 'Yuborish', reorder: 'Qayta buyurtma',
    empty: 'Savat bo‘sh', emptyCartBody: 'Mahsulot qo‘shing — shu yerda ko‘rinadi.', startShopping: 'Xaridni boshlash', sortCheap: 'Arzon → qimmat', sortRich: 'Qimmat → arzon', otc: 'Retseptsiz', results: 'ta natija',
    filter: 'Filtr', reset: 'Tozalash', sort: 'SARALASH', popular: 'Eng mashhur', sale: 'Chegirmadagilar', range: 'NARX ORALIG‘I', from: 'dan', to: 'gacha', kind: 'TURI',
    rx: 'Retsept bilan', vitamins: 'Vitaminlar', kids: 'Bolalar uchun', beauty: 'Kosmetika', show: 'Natijalarni ko‘rsatish',
    inStock: 'Omborda bor', desc: 'Tavsif',     descBody: 'Og‘riq qoldiruvchi va isitmani tushiruvchi vosita. Bosh, tish va mushak og‘rig‘ida qo‘llanadi.',
    sum: 'so‘m', minOrder: 'Min. 50 000', shops: 'Do‘konlar', partners: 'Hamkor do‘konlar',
    fruit: 'Meva', veg: 'Sabzavot', loaf: 'Non', dairy: 'Sut', meat: 'Go‘sht',
    loading: 'Yuklanmoqda…', noShops: 'Do‘kon yo‘q', noShopsBody: 'Bu bo‘limda hozircha ochiq do‘kon yo‘q.',
    menu: 'Menyu', waitingCourier: 'Kuryer kutilmoqda', pinWait: 'Kod kuryer yo‘lga chiqqanda chiqadi',
  },
  CY: {
    title: 'Marketplace', search: 'Маҳсулот, дўкон ёки дори', promo: 'Биринчи буюртма', promoSub: 'Етказиш бепул', promoTime: '30 дақиқада эшигингизгача',
    sections: 'Бўлимлар', all: 'Ҳаммаси', food: 'Озиқ-овқат', drug: 'Дорихона', cafe: 'Ресторан ва кафе', tech: 'Керакли жиҳозлар', house: 'Хўжалик моллари', gift: 'Гул ва совғалар',
    cart: 'Сават', cartN: 'та маҳсулот', toCart: 'Саватга', add: 'Саватга қўшиш', clear: 'Тозалаш', more: 'Яна қўшиш',
    code: 'Промокод киритинг', apply: 'Қўллаш', applied: 'Қўлланди', goods: 'Маҳсулотлар', delivery: 'Етказиб бериш', free: 'Бепул', total: 'Жами',
    checkout: 'Расмийлаштириш', pay: 'Тўлаш', address: 'Етказиш манзили', when: 'Етказиш вақти', now: 'Ҳозир', later: 'Режалаштириш', timePh: 'Вақт танлаш',
    method: 'Тўлов усули', card: 'Карта •••• 4417', payBal: 'DriveUz Pay · 245 000', cash: 'Нақд пул курерга', note: 'Курерга изоҳ',
    accepted: 'Буюртма қабул қилинди!', acceptedSub: 'Дўкон буюртмани тайёрламоқда. Курер 20–30 дақиқада етказади.',
    orderNo: 'Буюртма рақами', paid: 'Тўланди', track: 'Буюртмани кузатиш', home: 'Бош саҳифага',
    eta: '9 дақиқада етади', onWay: 'Курер йўлда · 1.3 км', steps: ['Қабул', 'Тайёр', 'Йўлда', 'Етказилди'],
    courier: 'Дониёр · курер', moto: 'Мото · 4.9', pin: 'Топшириш коди', delivered: 'Етказилди',
    rateTitle: 'Буюртма етказилди', rateCourier: 'Курерни баҳоланг', rateShop: 'Дўкон қандай?', send: 'Юбориш', reorder: 'Қайта буюртма',
    empty: 'Сават бўш', emptyCartBody: 'Маҳсулот қўшинг — шу ерда кўринади.', startShopping: 'Харидни бошлаш', sortCheap: 'Арзон → қиммат', sortRich: 'Қиммат → арзон', otc: 'Рецептсиз', results: 'та натижа',
    filter: 'Филтр', reset: 'Тозалаш', sort: 'САРАЛАШ', popular: 'Энг машҳур', sale: 'Чегирмадагилар', range: 'НАРХ ОРАЛИҒИ', from: 'дан', to: 'гача', kind: 'ТУРИ',
    rx: 'Рецепт билан', vitamins: 'Витаминлар', kids: 'Болалар учун', beauty: 'Косметика', show: 'Натижаларни кўрсатиш',
    inStock: 'Омборда бор', desc: 'Тавсиф', descBody: 'Оғриқ қолдирувчи ва иситмани туширувчи восита.',
    sum: 'сўм', minOrder: 'Мин. 50 000', shops: 'Дўконлар', partners: 'Ҳамкор дўконлар',
    fruit: 'Мева', veg: 'Сабзавот', loaf: 'Нон', dairy: 'Сут', meat: 'Гўшт',
    loading: 'Юкланмоқда…', noShops: 'Дўкон йўқ', noShopsBody: 'Бу бўлимда ҳозирча очиқ дўкон йўқ.',
    menu: 'Меню', waitingCourier: 'Курер кутилмоқда', pinWait: 'Код курер йўлга чиққанда чиқади',
  },
  RU: {
    title: 'Маркетплейс', search: 'Товар, магазин или лекарство', promo: 'Первый заказ', promoSub: 'Доставка бесплатно', promoTime: 'До двери за 30 минут',
    sections: 'Разделы', all: 'Все', food: 'Продукты', drug: 'Аптека', cafe: 'Рестораны и кафе', tech: 'Техника', house: 'Хозтовары', gift: 'Цветы и подарки',
    cart: 'Корзина', cartN: 'товара', toCart: 'В корзину', add: 'Добавить в корзину', clear: 'Очистить', more: 'Добавить ещё',
    code: 'Введите промокод', apply: 'Применить', applied: 'Применён', goods: 'Товары', delivery: 'Доставка', free: 'Бесплатно', total: 'Итого',
    checkout: 'Оформление', pay: 'Оплатить', address: 'Адрес доставки', when: 'Время доставки', now: 'Сейчас', later: 'Запланировать', timePh: 'Выберите время',
    method: 'Способ оплаты', card: 'Карта •••• 4417', payBal: 'DriveUz Pay · 245 000', cash: 'Наличные курьеру', note: 'Комментарий курьеру',
    accepted: 'Заказ принят!', acceptedSub: 'Магазин собирает заказ. Курьер привезёт за 20–30 минут.',
    orderNo: 'Номер заказа', paid: 'Оплачено', track: 'Отследить заказ', home: 'На главную',
    eta: 'Будет через 9 минут', onWay: 'Курьер в пути · 1.3 км', steps: ['Принят', 'Готов', 'В пути', 'Доставлен'],
    courier: 'Дониёр · курьер', moto: 'Мото · 4.9', pin: 'Код получения', delivered: 'Доставлен',
    rateTitle: 'Заказ доставлен', rateCourier: 'Оцените курьера', rateShop: 'Как магазин?', send: 'Отправить', reorder: 'Заказать снова',
    empty: 'Корзина пуста', emptyCartBody: 'Добавьте товары — они появятся здесь.', startShopping: 'Начать покупки', sortCheap: 'Дешевле → дороже', sortRich: 'Дороже → дешевле', otc: 'Без рецепта', results: 'результатов',
    filter: 'Фильтр', reset: 'Сбросить', sort: 'СОРТИРОВКА', popular: 'Популярные', sale: 'Со скидкой', range: 'ДИАПАЗОН ЦЕН', from: 'от', to: 'до', kind: 'ТИП',
    rx: 'По рецепту', vitamins: 'Витамины', kids: 'Для детей', beauty: 'Косметика', show: 'Показать результаты',
    inStock: 'В наличии', desc: 'Описание', descBody: 'Обезболивающее и жаропонижающее. При головной, зубной и мышечной боли.',
    sum: 'сум', minOrder: 'Мин. 50 000', shops: 'Магазины', partners: 'Магазины-партнёры',
    fruit: 'Фрукты', veg: 'Овощи', loaf: 'Хлеб', dairy: 'Молоко', meat: 'Мясо',
    loading: 'Загрузка…', noShops: 'Нет магазинов', noShopsBody: 'В этом разделе пока нет открытых магазинов.',
    menu: 'Меню', waitingCourier: 'Ожидаем курьера', pinWait: 'Код появится, когда курьер выедет',
  },
  EN: {
    title: 'Marketplace', search: 'Product, shop or medicine', promo: 'First order', promoSub: 'Free delivery', promoTime: 'At your door in 30 minutes',
    sections: 'Sections', all: 'All', food: 'Groceries', drug: 'Pharmacy', cafe: 'Restaurants', tech: 'Gadgets', house: 'Household', gift: 'Flowers and gifts',
    cart: 'Basket', cartN: 'items', toCart: 'Basket', add: 'Add to basket', clear: 'Clear', more: 'Add more',
    code: 'Enter a promo code', apply: 'Apply', applied: 'Applied', goods: 'Items', delivery: 'Delivery', free: 'Free', total: 'Total',
    checkout: 'Checkout', pay: 'Pay', address: 'Delivery address', when: 'Delivery time', now: 'Now', later: 'Schedule', timePh: 'Choose a time',
    method: 'Payment method', card: 'Card •••• 4417', payBal: 'DriveUz Pay · 245 000', cash: 'Cash to the courier', note: 'Note for the courier',
    accepted: 'Order accepted!', acceptedSub: 'The shop is preparing the order. The courier will arrive in 20–30 minutes.',
    orderNo: 'Order number', paid: 'Paid', track: 'Track the order', home: 'Home',
    eta: 'Arrives in 9 minutes', onWay: 'Courier on the way · 1.3 km', steps: ['Accepted', 'Ready', 'On the way', 'Delivered'],
    courier: 'Doniyor · courier', moto: 'Moto · 4.9', pin: 'Handover code', delivered: 'Delivered',
    rateTitle: 'Order delivered', rateCourier: 'Rate the courier', rateShop: 'How was the shop?', send: 'Send', reorder: 'Order again',
    empty: 'Basket is empty', emptyCartBody: 'Add items — they will appear here.', startShopping: 'Start shopping', sortCheap: 'Cheap → dear', sortRich: 'Dear → cheap', otc: 'No prescription', results: 'results',
    filter: 'Filter', reset: 'Reset', sort: 'SORT', popular: 'Most popular', sale: 'On sale', range: 'PRICE RANGE', from: 'from', to: 'to', kind: 'TYPE',
    rx: 'Prescription', vitamins: 'Vitamins', kids: 'For children', beauty: 'Cosmetics', show: 'Show results',
    inStock: 'In stock', desc: 'Description',     descBody: 'Pain reliever and fever reducer. Used for headache, toothache and muscle pain.',
    sum: 'so‘m', minOrder: 'Min. 50 000', shops: 'Shops', partners: 'Partner shops',
    fruit: 'Fruit', veg: 'Vegetables', loaf: 'Bread', dairy: 'Milk', meat: 'Meat',
    loading: 'Loading…', noShops: 'No shops', noShopsBody: 'There are no open shops in this section yet.',
    menu: 'Menu', waitingCourier: 'Waiting for the courier', pinWait: 'The code appears when the courier is on the way',
  },
} as const

type Key = { [K in keyof (typeof say)['UZ']]: (typeof say)['UZ'][K] extends string ? K : never }[keyof (typeof say)['UZ']]
function s(lang: Lang, key: Key): string {
  return say[lang][key]
}
function money(value: number) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

type Mark = { glyph: string; tint: string; wash: string; washDark: string }

function glyph(name: string, color: string) {
  const stroke = `stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"`
  const body: Record<string, string> = {
    basket: `<path d="M6.5 8.5h11l-1.1 10h-8.8L6.5 8.5z" ${stroke}/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" ${stroke}/>`,
    bag: `<path d="M7 8.5h10l-1 11H8L7 8.5z" ${stroke}/><path d="M9.5 8.5V7a2.5 2.5 0 0 1 5 0v1.5" ${stroke}/>`,
    pill: `<path d="M9.1 14.9l5.8-5.8a2.7 2.7 0 0 1 3.8 3.8l-5.8 5.8a2.7 2.7 0 0 1-3.8-3.8z" ${stroke}/><path d="M10.6 10.6l2.8 2.8" ${stroke}/>`,
    cup: `<path d="M7 8h8v4.5a4 4 0 0 1-8 0V8z" ${stroke}/><path d="M15 9.2h1.8a2.2 2.2 0 0 1 0 4.4H15" ${stroke}/><path d="M8 20h8" ${stroke}/>`,
    wrench: `<path d="M14.7 6.3a3.1 3.1 0 0 0-4.2 4.1L5.2 16.7 7.3 18.8l5.3-5.3a3.1 3.1 0 0 0 4.1-4.2L14.2 11.8l-2-2 2.5-3.5z" ${stroke}/>`,
    bin: `<path d="M5 8h14" ${stroke}/><path d="M9 8V6.2h6V8" ${stroke}/><path d="M7.2 8l.8 11h8l.8-11" ${stroke}/>`,
    gift: `<rect x="4" y="10" width="16" height="9.5" rx="1.5" ${stroke}/><path d="M4 14h16M12 10v9.5" ${stroke}/><path d="M12 10c-1.6 0-3.2-1-3.2-2.4S10.2 5.4 12 10c1.8-4.6 3.2-3.6 3.2-2.4S13.6 10 12 10z" ${stroke}/>`,
    search: `<circle cx="11" cy="11" r="5.5" ${stroke}/><path d="M15.5 15.5L20 20" ${stroke}/>`,
    cart: `<path d="M4 6h2.2l1.6 9.2h8.7L18.5 9H8" ${stroke}/><circle cx="10" cy="18.5" r="1.15" fill="${color}"/><circle cx="16.2" cy="18.5" r="1.15" fill="${color}"/>`,
    pin: `<path d="M12 20.5s5.5-4.8 5.5-9.2a5.5 5.5 0 1 0-11 0c0 4.4 5.5 9.2 5.5 9.2z" ${stroke}/><circle cx="12" cy="11.2" r="1.8" ${stroke}/>`,
  }
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${body[name] ?? body.basket}</svg>`
}

function Glyph({ name, color, size = 22 }: { name: string; color: string; size?: number }) {
  return <SvgXml xml={glyph(name, color)} width={size} height={size} />
}

function BackBtn({ onPress }: { onPress: () => void }) {
  const p = usePaint()
  const back = loginSvg.back
  const width = Number(back.match(/width="([\d.]+)"/)?.[1] ?? 36)
  const height = Number(back.match(/height="([\d.]+)"/)?.[1] ?? 36)
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <SvgXml xml={toneIcon(back, p.dark)} width={width} height={height} />
    </Pressable>
  )
}

function shot(body: string) {
  return `<svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
}

const PICTURES: Record<string, string> = {
  apple: shot('<path d="M40 20c2-7 12-8 15-2" stroke="#3F8F4E" stroke-width="3" stroke-linecap="round"/><ellipse cx="40" cy="46" rx="18" ry="20" fill="#E24B4B"/><ellipse cx="33" cy="38" rx="5" ry="8" fill="#F6B3B3"/>'),
  banana: shot('<path d="M24 28c8 2 18 10 22 28 6-16 4-30-6-36-6-4-12-2-16 8z" fill="#F5C400"/><path d="M24 28c2-6 6-8 8-6" stroke="#8A6A12" stroke-width="2" stroke-linecap="round"/>'),
  orange: shot('<circle cx="40" cy="42" r="18" fill="#F08A24"/><path d="M40 24c2-6 8-8 10-4" stroke="#3F8F4E" stroke-width="3" stroke-linecap="round"/><path d="M40 30v24M28 42h24" stroke="#FFE0B8" stroke-width="2" stroke-linecap="round"/>'),
  grape: shot('<circle cx="40" cy="28" r="7" fill="#7C3AED"/><circle cx="30" cy="38" r="7" fill="#8B5CF6"/><circle cx="50" cy="38" r="7" fill="#6D28D9"/><circle cx="34" cy="50" r="7" fill="#7C3AED"/><circle cx="46" cy="50" r="7" fill="#5B21B6"/><path d="M40 18c2-6 8-6 10-2" stroke="#3F8F4E" stroke-width="2" stroke-linecap="round"/>'),
  tomato: shot('<circle cx="40" cy="44" r="18" fill="#E5484D"/><path d="M28 34c6 4 18 4 24 0" stroke="#3F8F4E" stroke-width="3" stroke-linecap="round"/><path d="M40 28c0-6 4-8 6-6" stroke="#3F8F4E" stroke-width="2" stroke-linecap="round"/>'),
  cucumber: shot('<ellipse cx="40" cy="42" rx="22" ry="10" transform="rotate(-30 40 42)" fill="#22A447"/><path d="M24 50c6-2 20-8 28-16" stroke="#D7EEDD" stroke-width="2" stroke-linecap="round"/>'),
  loaf: shot('<path d="M16 46c0-12 12-20 24-20s24 8 24 20v8H16v-8z" fill="#E0A15A"/><path d="M24 40c4 4 8 4 12 0M40 40c4 4 8 4 12 0" stroke="#8A5A20" stroke-width="2" stroke-linecap="round"/>'),
  bread: shot('<path d="M16 46c0-12 12-20 24-20s24 8 24 20v8H16v-8z" fill="#E0A15A"/><path d="M24 40c4 4 8 4 12 0M40 40c4 4 8 4 12 0" stroke="#8A5A20" stroke-width="2" stroke-linecap="round"/>'),
  milkbox: shot('<rect x="26" y="22" width="28" height="40" rx="4" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><rect x="26" y="32" width="28" height="12" fill="#3B82F6"/><path d="M34 22c2-6 10-6 12 0" stroke="#94A3B8" stroke-width="2"/>'),
  milk: shot('<rect x="26" y="22" width="28" height="40" rx="4" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><rect x="26" y="32" width="28" height="12" fill="#3B82F6"/><path d="M34 22c2-6 10-6 12 0" stroke="#94A3B8" stroke-width="2"/>'),
  beef: shot('<ellipse cx="40" cy="44" rx="20" ry="14" fill="#C2414A"/><ellipse cx="32" cy="40" rx="6" ry="4" fill="#F2B8B5"/><path d="M22 38c-4 8 2 16 8 14" stroke="#7F1D1D" stroke-width="2" stroke-linecap="round"/>'),
  lamb: shot('<ellipse cx="40" cy="44" rx="20" ry="14" fill="#BE123C"/><ellipse cx="48" cy="40" rx="6" ry="4" fill="#FECDD3"/>'),
  eggs: shot('<ellipse cx="32" cy="44" rx="10" ry="14" fill="#F8E7C2"/><ellipse cx="48" cy="46" rx="10" ry="14" fill="#FFF6DE" stroke="#E6D3A3" stroke-width="2"/>'),
  oil: shot('<path d="M32 20h16l4 10v28a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V30l4-10z" fill="#F5C400"/><rect x="34" y="18" width="12" height="6" rx="2" fill="#B45309"/>'),
  rice: shot('<ellipse cx="40" cy="46" rx="18" ry="8" fill="#F5F0E6"/><ellipse cx="40" cy="40" rx="16" ry="7" fill="#FFF"/><path d="M28 36c4-8 20-8 24 0" stroke="#E7D7B8" stroke-width="2"/>'),
  flour: shot('<path d="M24 30h32l-4 32H28L24 30z" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><path d="M30 30c2-8 18-8 20 0" stroke="#94A3B8" stroke-width="2"/>'),
  sugar: shot('<rect x="24" y="28" width="32" height="30" rx="4" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><path d="M24 38h32" stroke="#E2E8F0" stroke-width="4"/>'),
  rose: shot('<circle cx="40" cy="36" r="10" fill="#EC4899"/><circle cx="40" cy="36" r="4" fill="#FBCFE8"/><path d="M40 46v18" stroke="#22A447" stroke-width="3" stroke-linecap="round"/><path d="M40 54c-8 2-10 8-8 10" stroke="#22A447" stroke-width="2" stroke-linecap="round"/>'),
  tulip: shot('<path d="M40 58V34" stroke="#22A447" stroke-width="3"/><path d="M40 36c-10 0-14-12-8-18 6 6 8 6 8 6s2 0 8-6c6 6 2 18-8 18z" fill="#F43F5E"/>'),
  box: shot('<rect x="18" y="34" width="44" height="26" rx="3" fill="#F5C400"/><path d="M18 42h44M40 34v26" stroke="#B45309" stroke-width="2"/><path d="M40 34c-8 0-12-8-8-12 6 4 8 4 8 4s2 0 8-4c4 4 0 12-8 12z" fill="#EC4899"/>'),
  palov: shot('<ellipse cx="40" cy="48" rx="20" ry="10" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><ellipse cx="40" cy="44" rx="16" ry="8" fill="#F5C400"/><circle cx="34" cy="42" r="3" fill="#C2410C"/>'),
  kabob: shot('<path d="M18 50l44-20" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/><ellipse cx="30" cy="46" rx="6" ry="5" fill="#C2410C"/><ellipse cx="42" cy="40" rx="6" ry="5" fill="#E5484D"/><ellipse cx="54" cy="34" rx="6" ry="5" fill="#9A3412"/>'),
  somsa: shot('<path d="M16 52L40 22l24 30H16z" fill="#E0A15A"/><path d="M28 46c4-6 8-6 12 0" stroke="#8A5A20" stroke-width="2" stroke-linecap="round"/>'),
  lavash: shot('<ellipse cx="40" cy="42" rx="22" ry="14" fill="#F3D5A4"/><ellipse cx="40" cy="42" rx="12" ry="7" fill="#C2410C"/>'),
  burger: shot('<path d="M22 36c0-8 8-14 18-14s18 6 18 14H22z" fill="#E0A15A"/><rect x="20" y="36" width="40" height="6" fill="#22A447"/><rect x="20" y="42" width="40" height="6" fill="#C2410C"/><path d="M20 50h40v4c0 4-4 6-8 6H28c-4 0-8-2-8-6v-4z" fill="#F5C400"/>'),
  dog: shot('<path d="M16 40h48c0 10-8 16-16 16H28c-10 0-12-8-12-16z" fill="#E0A15A"/><rect x="22" y="38" width="36" height="8" rx="4" fill="#F2B8B5"/>'),
  lagmon: shot('<ellipse cx="40" cy="48" rx="20" ry="10" fill="#F8FAFC" stroke="#CBD5E1"/><path d="M28 44c4 4 8-4 12 0s8-4 12 0" stroke="#F5C400" stroke-width="3" stroke-linecap="round"/>'),
  shash: shot('<path d="M18 54l44-24" stroke="#94A3B8" stroke-width="3"/><ellipse cx="32" cy="48" rx="7" ry="5" fill="#9A3412"/><ellipse cx="46" cy="40" rx="7" ry="5" fill="#C2410C"/>'),
  choy: shot('<path d="M24 32h28v12a14 14 0 0 1-28 0V32z" fill="#86EFAC"/><path d="M52 36h6a6 6 0 0 1 0 12h-6" stroke="#1E8E3E" stroke-width="3"/><path d="M28 62h24" stroke="#1E8E3E" stroke-width="3" stroke-linecap="round"/>'),
  sit: shot('<rect x="22" y="30" width="36" height="22" rx="11" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><rect x="22" y="30" width="18" height="22" rx="11" fill="#E5484D"/>'),
  sit24: shot('<rect x="22" y="30" width="36" height="22" rx="11" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><rect x="22" y="30" width="18" height="22" rx="11" fill="#E5484D"/>'),
  par: shot('<rect x="30" y="18" width="20" height="44" rx="10" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/><rect x="30" y="34" width="20" height="8" fill="#3B82F6"/>'),
  ibu: shot('<rect x="24" y="28" width="32" height="24" rx="12" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2"/><rect x="24" y="28" width="16" height="24" rx="12" fill="#3B82F6"/>'),
  lip: shot('<rect x="34" y="18" width="12" height="40" rx="6" fill="#FBCFE8"/><path d="M34 28h12" stroke="#EC4899" stroke-width="3"/>'),
  lip2: shot('<rect x="34" y="18" width="12" height="40" rx="6" fill="#FBCFE8"/><path d="M34 28h12" stroke="#EC4899" stroke-width="3"/>'),
  vit: shot('<circle cx="40" cy="42" r="16" fill="#FDE68A" stroke="#F5C400" stroke-width="3"/><path d="M40 32v20M30 42h20" stroke="#B45309" stroke-width="3" stroke-linecap="round"/>'),
  vit24: shot('<circle cx="40" cy="42" r="16" fill="#FEF3C7" stroke="#F5C400" stroke-width="3"/><text x="34" y="48" fill="#B45309" font-size="16" font-weight="700">D</text>'),
  kid: shot('<path d="M32 22h16l4 8v28a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V30l4-8z" fill="#FBCFE8"/><rect x="34" y="18" width="12" height="8" rx="2" fill="#EC4899"/>'),
  kid2: shot('<path d="M32 22h16l4 8v28a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V30l4-8z" fill="#FBCFE8"/><rect x="34" y="18" width="12" height="8" rx="2" fill="#EC4899"/>'),
  amo: shot('<rect x="28" y="24" width="24" height="36" rx="8" fill="#DCFCE7" stroke="#22A447" stroke-width="2"/><path d="M34 36h12M34 44h12" stroke="#15803D" stroke-width="2" stroke-linecap="round"/>'),
  amo24: shot('<rect x="28" y="24" width="24" height="36" rx="8" fill="#DCFCE7" stroke="#22A447" stroke-width="2"/><path d="M34 36h12M34 44h12" stroke="#15803D" stroke-width="2" stroke-linecap="round"/>'),
  buds: shot('<rect x="18" y="34" width="14" height="22" rx="7" fill="#0F172A"/><rect x="48" y="34" width="14" height="22" rx="7" fill="#0F172A"/><path d="M25 34c0-10 30-10 30 0" stroke="#0F172A" stroke-width="3" fill="none"/>'),
  charge: shot('<rect x="30" y="22" width="20" height="28" rx="4" fill="#F8FAFC" stroke="#334155" stroke-width="2"/><path d="M36 50h8l-2 10h-4l-2-10z" fill="#334155"/><path d="M40 30v10" stroke="#22A447" stroke-width="3" stroke-linecap="round"/>'),
  drill: shot('<rect x="18" y="36" width="28" height="16" rx="4" fill="#F59E0B"/><rect x="46" y="40" width="16" height="8" rx="2" fill="#334155"/><path d="M62 44h8" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>'),
  lamp: shot('<path d="M28 44c0-10 6-18 12-18s12 8 12 18H28z" fill="#FDE68A" stroke="#F5C400" stroke-width="2"/><rect x="36" y="44" width="8" height="10" fill="#94A3B8"/><path d="M32 58h16" stroke="#64748B" stroke-width="3" stroke-linecap="round"/>'),
  bank: shot('<rect x="24" y="28" width="32" height="26" rx="6" fill="#1E293B"/><rect x="28" y="40" width="20" height="6" rx="2" fill="#FF5A36"/>'),
  kettle: shot('<path d="M26 32h24l4 8v16a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8V40l4-8z" fill="#E2E8F0" stroke="#64748B" stroke-width="2"/><path d="M50 40h8a6 6 0 0 1 0 12h-6" stroke="#64748B" stroke-width="3" fill="none"/><path d="M34 24h12" stroke="#334155" stroke-width="3" stroke-linecap="round"/>'),
  mouse: shot('<path d="M28 28c0-6 6-10 12-10s12 4 12 10v18c0 8-6 12-12 12s-12-4-12-12V28z" fill="#F8FAFC" stroke="#334155" stroke-width="2"/><path d="M40 22v12" stroke="#334155" stroke-width="2"/>'),
  keys: shot('<rect x="16" y="30" width="48" height="20" rx="4" fill="#E2E8F0" stroke="#64748B" stroke-width="2"/><path d="M22 36h6M32 36h6M42 36h6M22 42h36" stroke="#94A3B8" stroke-width="2" stroke-linecap="round"/>'),
  head: shot('<path d="M22 40c0-12 8-20 18-20s18 8 18 20" stroke="#0F172A" stroke-width="4" fill="none"/><rect x="16" y="36" width="10" height="16" rx="4" fill="#0F172A"/><rect x="54" y="36" width="10" height="16" rx="4" fill="#0F172A"/>'),
  powder: shot('<rect x="26" y="24" width="28" height="36" rx="4" fill="#DBEAFE" stroke="#3B82F6" stroke-width="2"/><path d="M26 36h28" stroke="#3B82F6" stroke-width="4"/>'),
  dish: shot('<path d="M32 20h16l2 8v30a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V28l2-8z" fill="#BBF7D0"/><rect x="36" y="16" width="8" height="8" rx="2" fill="#22A447"/>'),
  tissue: shot('<ellipse cx="40" cy="46" rx="18" ry="12" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/><ellipse cx="40" cy="40" rx="16" ry="8" fill="#E0F2FE"/><path d="M34 36c2-6 10-6 12 0" stroke="#7DD3FC" stroke-width="2"/>'),
  spray: shot('<rect x="30" y="30" width="18" height="30" rx="4" fill="#CFFAFE" stroke="#0891B2" stroke-width="2"/><rect x="34" y="18" width="6" height="12" fill="#155E75"/><path d="M40 16c6-4 10 0 8 4" stroke="#67E8F9" stroke-width="2" stroke-linecap="round"/>'),
  bags: shot('<path d="M24 34h32l-4 26H28L24 34z" fill="#1E293B"/><path d="M32 34v-6a8 8 0 0 1 16 0v6" stroke="#94A3B8" stroke-width="2" fill="none"/>'),
  sponge: shot('<rect x="20" y="32" width="40" height="20" rx="6" fill="#FDE68A"/><rect x="20" y="32" width="40" height="8" rx="6" fill="#22A447"/>'),
  soap: shot('<rect x="24" y="30" width="32" height="22" rx="8" fill="#FBCFE8" stroke="#EC4899" stroke-width="2"/>'),
  orchid: shot('<path d="M40 62V36" stroke="#22A447" stroke-width="3"/><ellipse cx="40" cy="30" rx="8" ry="10" fill="#E9D5FF"/><ellipse cx="30" cy="36" rx="7" ry="10" fill="#C4B5FD"/><ellipse cx="50" cy="36" rx="7" ry="10" fill="#C4B5FD"/><circle cx="40" cy="38" r="4" fill="#F5C400"/>'),
  mix: shot('<circle cx="30" cy="36" r="8" fill="#F43F5E"/><circle cx="48" cy="32" r="8" fill="#F5C400"/><circle cx="42" cy="48" r="8" fill="#EC4899"/><path d="M36 56v12M44 58v10" stroke="#22A447" stroke-width="2"/>'),
}

const SECTIONS: (Mark & { key: Key; go: string })[] = [
  { key: 'food', go: 'm2', glyph: 'basket', tint: '#22A447', wash: '#E3F6E8', washDark: '#14532D' },
  { key: 'drug', go: 'd1', glyph: 'pill', tint: '#D92D3A', wash: '#FDECEC', washDark: '#3A1717' },
  { key: 'cafe', go: 'm3', glyph: 'cup', tint: '#E8A400', wash: '#FFF4D6', washDark: '#3A2C12' },
  { key: 'tech', go: 'j1', glyph: 'wrench', tint: '#2F7FE0', wash: '#E6F0FC', washDark: '#1E2A44' },
  { key: 'house', go: 'x1', glyph: 'bin', tint: '#7C5CE6', wash: '#EFEAFD', washDark: '#2A2144' },
  { key: 'gift', go: 'flowers', glyph: 'gift', tint: '#D92D3A', wash: '#FDECEC', washDark: '#3A1717' },
]

const FOOD_TONES: Mark[] = [
  { glyph: 'basket', tint: '#22A447', wash: '#E3F6E8', washDark: '#14532D' },
  { glyph: 'basket', tint: '#E8A400', wash: '#FFF4D6', washDark: '#3A2C12' },
  { glyph: 'basket', tint: '#FF5A36', wash: '#FFE6DC', washDark: '#4A2217' },
  { glyph: 'basket', tint: '#7C5CE6', wash: '#EFEAFD', washDark: '#2A2144' },
]

const SHOPS: Record<string, Mark> = {
  rayhon: { glyph: 'cup', tint: '#E8A400', wash: '#FFF4D6', washDark: '#3A2C12' },
  oqtepa: { glyph: 'bag', tint: '#D92D3A', wash: '#FDECEC', washDark: '#3A1717' },
  navroz: { glyph: 'cup', tint: '#22A447', wash: '#E3F6E8', washDark: '#14532D' },
}

const PILL = { glyph: 'pill', tint: '#D92D3A', wash: '#FDECEC', washDark: '#3A1717' }
const WRENCH = { glyph: 'wrench', tint: '#2F7FE0', wash: '#E6F0FC', washDark: '#1E2A44' }
const BIN = { glyph: 'bin', tint: '#7C5CE6', wash: '#EFEAFD', washDark: '#2A2144' }
const GIFT = { glyph: 'gift', tint: '#D92D3A', wash: '#FDECEC', washDark: '#3A1717' }

function productMark(place: string, index: number): Mark {
  if (['Oxy Pharm', 'Dorixona 24', 'Apteka Plus'].includes(place)) return PILL
  if (['TechnoMart', 'Media Park'].includes(place)) return WRENCH
  if (['Uy-ro‘zg‘or', 'Toza uy'].includes(place)) return BIN
  if (['Gullar', 'Flora'].includes(place)) return GIFT
  if (['Korzinka', 'Makro', 'Havas'].includes(place)) return FOOD_TONES[index % FOOD_TONES.length]
  const dishes: Mark[] = [
    SHOPS.rayhon,
    { glyph: 'cup', tint: '#E5484D', wash: '#FDECEC', washDark: '#3A1717' },
    SHOPS.navroz,
  ]
  return dishes[index % dishes.length]
}

function IconTile({ mark, dark, size = 44 }: { mark: Mark; dark: boolean; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: dark ? mark.washDark : mark.wash, alignItems: 'center', justifyContent: 'center' }}>
      <Glyph name={mark.glyph} color={mark.tint} size={Math.round(size * 0.5)} />
    </View>
  )
}

const FOOD: Product[] = [
  { id: 'apple', title: 'Olma Golden', sub: '1 kg', price: 18000, group: 'fruit' },
  { id: 'banana', title: 'Banan', sub: '1 kg', price: 24000, group: 'fruit' },
  { id: 'orange', title: 'Apelsin', sub: '1 kg', price: 22000, group: 'fruit' },
  { id: 'grape', title: 'Uzum Kishmish', sub: '500 g', price: 16000, group: 'fruit' },
  { id: 'tomato', title: 'Pomidor', sub: '1 kg', price: 12000, group: 'veg' },
  { id: 'cucumber', title: 'Bodring', sub: '1 kg', price: 8000, group: 'veg' },
  { id: 'loaf', title: 'Patir non', sub: '1 dona', price: 4000, group: 'loaf' },
  { id: 'milkbox', title: 'Sut', sub: '1 litr', price: 12000, group: 'dairy' },
  { id: 'beef', title: 'Mol go‘shti', sub: '1 kg', price: 89000, group: 'meat' },
]
const DRUGS: Product[] = [
  { id: 'sit', title: 'Sitramon', sub: '10 tabletka · Retseptsiz', price: 6000, rx: false },
  { id: 'par', title: 'Paratsetamol 500 mg', sub: '10 tabletka', price: 8500, rx: false },
  { id: 'ibu', title: 'Ibuprofen 200 mg', sub: '20 tabletka · Retseptsiz', price: 14000, rx: false },
  { id: 'lip', title: 'Gigienik lab balzami', sub: '4.8 g', price: 18000, rx: false },
  { id: 'vit', title: 'Vitamin C 1000 mg', sub: '20 tabletka', price: 19000, old: 22000, rx: false },
  { id: 'kid', title: 'Bolalar siropi', sub: '100 ml · Retseptsiz', price: 24000, rx: false },
  { id: 'amo', title: 'Amoksitsillin 500 mg', sub: '16 kapsula · Retsept bilan', price: 28000, rx: true },
]
const GADGETS: Product[] = [
  { id: 'buds', title: 'Simsiz naushnik', sub: 'Bluetooth 5.3 · 30 soat', price: 249000, old: 299000 },
  { id: 'charge', title: 'Tez zaryadlovchi 33W', sub: 'USB-C · kabel bilan', price: 89000 },
  { id: 'drill', title: 'Shurupovert 12V', sub: '2 ta batareya · kejs', price: 420000 },
  { id: 'lamp', title: 'LED lampa E27', sub: '12W · 3 dona', price: 36000 },
  { id: 'bank', title: 'Power bank 10 000 mAh', sub: '22.5W · 2 port', price: 179000 },
  { id: 'kettle', title: 'Elektr choynak', sub: '1.7 L · 2200W', price: 259000 },
]
const HOUSE: Product[] = [
  { id: 'powder', title: 'Kir yuvish kukuni 3 kg', sub: 'Avtomat mashina uchun', price: 68000, old: 79000 },
  { id: 'dish', title: 'Idish yuvish geli', sub: '1 litr · limon', price: 18000 },
  { id: 'tissue', title: 'Qog‘oz salfetka', sub: '10 rulon', price: 32000 },
  { id: 'spray', title: 'Universal tozalagich', sub: '750 ml · sprey', price: 24000 },
]
const FLOWERS: Product[] = [
  { id: 'rose', title: 'Atirgul 11 dona', sub: 'Qizil · lentali', price: 120000 },
  { id: 'tulip', title: 'Lola 15 dona', sub: 'Aralash rang', price: 90000 },
  { id: 'box', title: 'Sovg‘a qutisi', sub: 'Shokolad va gul', price: 150000 },
]
const MENUS: Record<string, { title: string; sub: string; items: Product[] }> = {
  rayhon: {
    title: 'Rayhon milliy taomlar',
    sub: 'Palov · Kabob · Somsa · 1.2 km',
    items: [
      { id: 'palov', title: 'Choyxona palovi', sub: 'To‘liq porsiya · go‘sht', price: 50000 },
      { id: 'kabob', title: 'Qo‘y kabob (3 six)', sub: 'Piyoz va non bilan', price: 42000 },
      { id: 'somsa', title: 'Tandir somsa', sub: '1 dona', price: 12000 },
    ],
  },
  oqtepa: {
    title: 'Oqtepa Lavash',
    sub: 'Lavash · Burger · Hot-dog',
    items: [
      { id: 'lavash', title: 'Lavash mol go‘shtli', sub: 'Katta', price: 32000 },
      { id: 'burger', title: 'Burger', sub: 'Pishloqli', price: 28000 },
      { id: 'dog', title: 'Hot-dog', sub: 'Klassik', price: 16000 },
    ],
  },
  navroz: {
    title: 'Choyxona Navro‘z',
    sub: 'Choy · Shashlik · Lag‘mon',
    items: [
      { id: 'lagmon', title: 'Lag‘mon', sub: 'Qo‘y go‘shti', price: 38000 },
      { id: 'shash', title: 'Shashlik', sub: '2 six', price: 36000 },
      { id: 'choy', title: 'Ko‘k choy', sub: 'Choynak', price: 10000 },
    ],
  },
}

type Shop = { id: string; title: string; sub: string; meta: string; place: string; mark: Mark; products: Product[]; menu?: boolean }

const GROCERS: Shop[] = [
  { id: 'korzinka', title: 'Korzinka', sub: 'Chilonzor · 25–35 daq', meta: '★ 4.7 · 25–35 daq · Bepul', place: 'Korzinka', mark: FOOD_TONES[0], products: FOOD },
  { id: 'makro', title: 'Makro', sub: 'Yunusobod · 30–45 daq', meta: '★ 4.6 · 30–45 daq · Bepul', place: 'Makro', mark: FOOD_TONES[1], products: [
    { id: 'milk', title: 'Sut 1 litr', sub: '2.5%', price: 14000, group: 'dairy' },
    { id: 'bread', title: 'Non', sub: '500 g', price: 5000, group: 'loaf' },
    { id: 'eggs', title: 'Tuxum', sub: '10 dona', price: 18000, group: 'dairy' },
    { id: 'oil', title: 'O‘simlik yog‘i', sub: '1 litr', price: 22000, group: 'dairy' },
  ] },
  { id: 'havas', title: 'Havas', sub: 'Sergeli · 20–30 daq', meta: '★ 4.5 · 20–30 daq', place: 'Havas', mark: FOOD_TONES[2], products: [
    { id: 'rice', title: 'Guruch', sub: '1 kg · lazer', price: 16000, group: 'loaf' },
    { id: 'flour', title: 'Un', sub: '2 kg', price: 14000, group: 'loaf' },
    { id: 'sugar', title: 'Shakar', sub: '1 kg', price: 12000, group: 'loaf' },
    { id: 'lamb', title: 'Qo‘y go‘shti', sub: '1 kg', price: 98000, group: 'meat' },
  ] },
]
const PHARMACIES: Shop[] = [
  { id: 'oxy', title: 'Oxy Pharm', sub: '24/7 · 0.8 km', meta: '★ 4.8 · 20–30 daq', place: 'Oxy Pharm', mark: PILL, products: DRUGS },
  { id: 'dori24', title: 'Dorixona 24', sub: 'Yakkasaroy · 1.6 km', meta: '★ 4.6 · 25–35 daq', place: 'Dorixona 24', mark: PILL, products: [
    { id: 'sit24', title: 'Sitramon', sub: '10 tabletka · Retseptsiz', price: 5500, rx: false },
    { id: 'vit24', title: 'Vitamin D 2000', sub: '30 kapsula', price: 42000, old: 48000, rx: false },
    { id: 'amo24', title: 'Amoksitsillin 500 mg', sub: '16 kapsula · Retsept bilan', price: 26000, rx: true },
  ] },
  { id: 'plus', title: 'Apteka Plus', sub: 'Chilonzor · 2.2 km', meta: '★ 4.7 · 30–40 daq', place: 'Apteka Plus', mark: PILL, products: [
    { id: 'lip2', title: 'Gigienik lab balzami', sub: '4.8 g', price: 16000, rx: false },
    { id: 'kid2', title: 'Bolalar siropi', sub: '100 ml · Retseptsiz', price: 22000, rx: false },
  ] },
]
const TECHS: Shop[] = [
  { id: 'techno', title: 'TechnoMart', sub: 'Samarqand darvoza · 3.1 km', meta: '★ 4.6 · 40–60 daq', place: 'TechnoMart', mark: WRENCH, products: GADGETS },
  { id: 'media', title: 'Media Park', sub: 'Next · 2.4 km', meta: '★ 4.5 · 35–50 daq', place: 'Media Park', mark: WRENCH, products: [
    { id: 'mouse', title: 'Simsiz sichqoncha', sub: 'Bluetooth', price: 89000 },
    { id: 'keys', title: 'Klaviatura', sub: 'USB', price: 159000 },
    { id: 'head', title: 'Quloqchin', sub: 'Simli · mikrofon', price: 79000, old: 99000 },
  ] },
]
const HOMES: Shop[] = [
  { id: 'uy', title: 'Uy-ro‘zg‘or', sub: 'Chilonzor · 1.8 km', meta: '★ 4.5 · 30–45 daq', place: 'Uy-ro‘zg‘or', mark: BIN, products: HOUSE },
  { id: 'toza', title: 'Toza uy', sub: 'Yunusobod · 2.6 km', meta: '★ 4.4 · 25–40 daq', place: 'Toza uy', mark: BIN, products: [
    { id: 'bags', title: 'Axlat paketlari', sub: '30 dona', price: 12000 },
    { id: 'sponge', title: 'Idish gubkasi', sub: '5 dona', price: 8000 },
    { id: 'soap', title: 'Sovun', sub: '4 dona', price: 14000 },
  ] },
]
const FLORISTS: Shop[] = [
  { id: 'gullar', title: 'Gullar', sub: 'Amir Temur · 1.1 km', meta: '★ 4.9 · 40–60 daq', place: 'Gullar', mark: GIFT, products: FLOWERS },
  { id: 'flora', title: 'Flora', sub: 'Minor · 2.0 km', meta: '★ 4.8 · 35–50 daq', place: 'Flora', mark: GIFT, products: [
    { id: 'orchid', title: 'Orxideya', sub: 'Tuvakda', price: 180000 },
    { id: 'mix', title: 'Aralash guldasta', sub: '15 dona', price: 140000 },
  ] },
]
const CAFES: Shop[] = [
  { id: 'rayhon', title: 'Rayhon milliy taomlar', sub: 'Palov · Kabob · Somsa', meta: '★ 4.8 · 25–35 daq · Bepul', place: 'Rayhon milliy taomlar', mark: SHOPS.rayhon, products: MENUS.rayhon.items, menu: true },
  { id: 'oqtepa', title: 'Oqtepa Lavash', sub: 'Lavash · Burger · Hot-dog', meta: '★ 4.6 · 15–25 daq · 9 000', place: 'Oqtepa Lavash', mark: SHOPS.oqtepa, products: MENUS.oqtepa.items, menu: true },
  { id: 'navroz', title: 'Choyxona Navro‘z', sub: 'Choy · Shashlik · Lag‘mon', meta: '★ 4.9 · 30–40 daq', place: 'Choyxona Navro‘z', mark: SHOPS.navroz, products: MENUS.navroz.items, menu: true },
]
const ALL_DRUGS = PHARMACIES.flatMap((shop) => shop.products)

let lastOrder: CartItem[] = []
let lastTotal = 0

function Shell({ children, bar = false }: { children: ReactNode; bar?: boolean }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  const inDash = useInDash()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: bar ? 170 : 120 }}>
        {children}
      </ScrollView>
      {bar ? <CartBar /> : null}
      {inDash ? null : <ClientTabs active="m1" />}
    </View>
  )
}

async function syncCart() {
  const cart = await getMarketCart()
  const mapped = cartFromServer(cart)
  useCart.getState().replace(mapped.items, mapped.storeId)
}

async function changeServerQty(item: { id: string; title: string; price: number; storeId?: string }, place: string, qty: number) {
  if (!item.storeId) {
    if (qty <= 0) useCart.getState().setQty(item.id, 0)
    else if (useCart.getState().items.some((row) => row.id === item.id)) useCart.getState().setQty(item.id, qty)
    else useCart.getState().add({ id: item.id, title: item.title, price: item.price, place, storeId: item.storeId })
    return
  }
  try {
    if (qty <= 0) await deleteMarketCartItem(item.id)
    else await putMarketCartItem({ storeId: item.storeId, productId: item.id, qty })
    await syncCart()
  } catch (err) {
    const message = apiError(err)
    if (toApiError(err).code === 'CART_STORE_MISMATCH' && item.storeId && qty > 0) {
      await putMarketCartItem({ storeId: item.storeId, productId: item.id, qty, replace: true })
      await syncCart()
      return
    }
    throw err
  }
}

function Qty({ item, place }: { item: { id: string; title: string; price: number; storeId?: string }; place: string }) {
  const p = usePaint()
  const qty = useCart((s) => s.items.find((row) => row.id === item.id)?.qty ?? 0)
  if (!qty) {
    return (
      <Pressable onPress={() => { void changeServerQty(item, place, 1).catch((err) => Alert.alert('', apiError(err))) }} style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.onTeal, fontWeight: '700', fontSize: 18 }}>+</Text>
      </Pressable>
    )
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable onPress={() => { void changeServerQty(item, place, qty - 1).catch((err) => Alert.alert('', apiError(err))) }} style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.ink, fontWeight: '700' }}>−</Text>
      </Pressable>
      <Text style={{ color: p.ink, fontWeight: '700', minWidth: 12, textAlign: 'center' }}>{qty}</Text>
      <Pressable onPress={() => { void changeServerQty(item, place, qty + 1).catch((err) => Alert.alert('', apiError(err))) }} style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>+</Text>
      </Pressable>
    </View>
  )
}

function CartBar() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const items = useCart((s) => s.items)
  const count = items.reduce((sum, item) => sum + item.qty, 0)
  if (!count) return null
  return (
    <View style={{ position: 'absolute', left: 16, right: 16, bottom: 84, height: 64, borderRadius: 20, backgroundColor: '#0F172A', flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#fff', fontSize: 13 }}>{s(lang, 'cart')} · {count} {s(lang, 'cartN')}</Text>
        <Text style={{ color: '#fff', fontWeight: '700', marginTop: 2 }}>{money(cartTotal(items))} {s(lang, 'sum')}</Text>
      </View>
      <Pressable onPress={() => navigation.navigate('s1')} style={{ height: 48, paddingHorizontal: 16, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'toCart')}</Text>
      </Pressable>
    </View>
  )
}

function ProductGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 8 }}>{children}</View>
}

function ProductRow({ item, place, index = 0, showPlace = false }: { item: Product; place: string; index?: number; showPlace?: boolean }) {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const mark = productMark(place, index)
  const photo = PICTURES[item.id]
  return (
    <Pressable onPress={() => typeof item.rx === 'boolean' ? navigation.navigate('d3', { ...item, place }) : undefined} style={{ width: '48%', backgroundColor: p.card, borderRadius: 16, padding: 8, marginBottom: 12 }}>
      <View style={{ height: 112, borderRadius: 14, backgroundColor: p.dark ? mark.washDark : mark.wash, alignItems: 'center', justifyContent: 'center' }}>
        {photo ? <SvgXml xml={photo} width={76} height={76} /> : <Glyph name={mark.glyph} color={mark.tint} size={42} />}
      </View>
      {showPlace ? <Text style={{ color: p.tint, fontSize: 11, fontWeight: '700', marginTop: 8 }} numberOfLines={1}>{place}</Text> : null}
      <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700', marginTop: showPlace ? 2 : 8 }} numberOfLines={2}>{item.title}</Text>
      <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{item.sub}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{money(item.price)}</Text>
          {item.old ? <Text style={{ color: p.faint, fontSize: 11, textDecorationLine: 'line-through' }}>{money(item.old)}</Text> : null}
        </View>
        <Qty item={item} place={place} />
      </View>
    </Pressable>
  )
}

function storeMark(type: string, index: number): Mark {
  if (type === 'pharmacy') return PILL
  if (type === 'hardware') return WRENCH
  if (type === 'florist') return GIFT
  if (type === 'restaurant') return SHOPS.rayhon
  return FOOD_TONES[index % FOOD_TONES.length]
}

function shopsFromStores(stores: MarketStore[]): Shop[] {
  return stores.map((store, index) => ({
    id: store.id,
    title: store.name,
    sub: `${store.open ? 'Ochiq' : 'Yopiq'} · ${store.prepMinutes} daq`,
    meta: `${Math.round(store.distanceM)} m · min ${money(store.minOrder)}`,
    place: store.name,
    mark: storeMark(store.partnerType, index),
    products: [],
    menu: true,
  }))
}

function useLiveShops(type?: string) {
  const [shops, setShops] = useState<Shop[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    listMarketStores(type)
      .then((stores) => {
        if (!cancelled) {
          setShops(shopsFromStores(stores))
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(apiError(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [type])
  return { shops, error, loading }
}

export function MarketHomeScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const count = useCart((s) => s.items.reduce((sum, item) => sum + item.qty, 0))
  const replace = useCart((s) => s.replace)
  const [query, setQuery] = useState('')
  const live = useLiveShops()
  const shown = SECTIONS.filter((item) => s(lang, item.key).toLowerCase().includes(query.trim().toLowerCase()))
  useEffect(() => {
    getMarketCart()
      .then((cart) => {
        const mapped = cartFromServer(cart)
        replace(mapped.items, mapped.storeId)
      })
      .catch(() => undefined)
  }, [replace])
  return (
    <Shell bar>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Glyph name="pin" color={p.teal} size={16} />
        <Text style={{ flex: 1, color: p.muted, fontSize: 13 }}>Mustaqillik ko‘chasi, 15</Text>
        <Pressable onPress={() => navigation.navigate('s1')} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Glyph name="cart" color={p.ink} size={18} />
          {count ? (
            <View style={{ position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
              <Text style={{ color: p.onTeal, fontSize: 10, fontWeight: '700' }}>{count}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
      <Text style={{ color: p.ink, fontSize: 28, fontWeight: '700', marginTop: 8 }}>{s(lang, 'title')}</Text>
      <View style={{ marginTop: 14, height: 48, borderRadius: 14, backgroundColor: p.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}>
        <Glyph name="search" color={p.faint} size={18} />
        <TextInput value={query} onChangeText={setQuery} placeholder={s(lang, 'search')} placeholderTextColor={p.faint} style={{ flex: 1, marginLeft: 8, color: p.ink, height: 48 }} />
      </View>
      <View style={{ marginTop: 12, backgroundColor: p.teal, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{s(lang, 'promo')}</Text>
          <Text style={{ color: '#fff', marginTop: 4 }}>{s(lang, 'promoSub')}</Text>
          <Text style={{ color: '#fff', marginTop: 2 }}>{s(lang, 'promoTime')}</Text>
        </View>
        <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
          <Glyph name="bag" color="#fff" size={26} />
        </View>
      </View>
      {live.error ? <Text style={{ color: p.danger, marginTop: 12 }}>{live.error}</Text> : null}
      {live.shops.length ? <StoreList shops={live.shops} onOpen={(shop) => navigation.navigate('m4', { id: shop.id, title: shop.title })} /> : null}
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16, marginBottom: 8 }}>{s(lang, 'sections').toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {shown.map((item) => (
          <Pressable key={item.go} onPress={() => navigation.navigate(item.go)} style={{ width: '31%', minHeight: 112, borderRadius: 16, backgroundColor: p.card, padding: 10, alignItems: 'center', justifyContent: 'center' }}>
            <IconTile mark={item} dark={p.dark} />
            <Text style={{ color: p.ink, fontWeight: '700', fontSize: 12, textAlign: 'center', marginTop: 8 }} numberOfLines={2}>{s(lang, item.key)}</Text>
          </Pressable>
        ))}
      </View>
    </Shell>
  )
}

function ModeSwitch({ mode, onChange }: { mode: 'goods' | 'shops'; onChange: (mode: 'goods' | 'shops') => void }) {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const items = [['goods', s(lang, 'goods')], ['shops', s(lang, 'shops')]] as const
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
      {items.map(([id, label]) => {
        const on = mode === id
        return (
          <Pressable key={id} onPress={() => onChange(id)} style={{ flex: 1, height: 40, borderRadius: 12, backgroundColor: on ? p.tint : p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: on ? p.onTeal : p.ink, fontWeight: '700' }}>{label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function StoreList({ shops, onOpen }: { shops: Shop[]; onOpen: (shop: Shop) => void }) {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  return (
    <>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16, marginBottom: 8 }}>{s(lang, 'partners').toUpperCase()}</Text>
      {shops.map((shop) => (
        <Pressable key={shop.id} onPress={() => onOpen(shop)} style={{ backgroundColor: p.card, borderRadius: 16, padding: 12, marginBottom: 10 }}>
          <View style={{ height: 72, borderRadius: 12, backgroundColor: p.dark ? shop.mark.washDark : shop.mark.wash, alignItems: 'center', justifyContent: 'center' }}>
            <Glyph name={shop.mark.glyph} color={shop.mark.tint} size={28} />
          </View>
          <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700', marginTop: 10 }}>{shop.title}</Text>
          <Text style={{ color: p.muted, marginTop: 4 }}>{shop.sub}</Text>
          <Text style={{ color: p.tint, marginTop: 4 }}>{shop.meta}</Text>
        </Pressable>
      ))}
    </>
  )
}

function SectionScreen({ title, shops: mockShops, chips, type }: { title: string; shops?: Shop[]; chips?: [string, string][]; type?: string }) {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const navigation = useNavigation<any>()
  const live = useLiveShops(type)
  const shops = type ? live.shops : (mockShops ?? [])
  const [mode, setMode] = useState<'goods' | 'shops'>('shops')
  const [openId, setOpenId] = useState<string | null>(null)
  const [chip, setChip] = useState(chips?.[0]?.[0] ?? '')
  const [seek, setSeek] = useState(false)
  const [query, setQuery] = useState('')
  const shop = shops.find((item) => item.id === openId)
  const needle = query.trim().toLowerCase()
  const rows = (shop ? [shop] : shops).flatMap((item) => item.products.map((product) => ({ item: product, place: item.place })))
    .filter((row) => !chips || row.item.group === chip)
    .filter((row) => !needle || `${row.item.title} ${row.place}`.toLowerCase().includes(needle))
  function open(next: Shop) {
    if (next.menu) navigation.navigate('m4', { id: next.id, title: next.title })
    else setOpenId(next.id)
  }
  const showingGoods = !!shop || mode === 'goods'
  return (
    <Shell bar>
      {shop ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <BackBtn onPress={() => setOpenId(null)} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700' }}>{shop.title}</Text>
            <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>{shop.sub}</Text>
          </View>
          <Pressable onPress={() => setSeek((value) => !value)} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Glyph name="search" color={p.ink} size={18} />
          </Pressable>
        </View>
      ) : (
        <>
          <BackBtn onPress={() => navigation.goBack()} />
          <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 8 }}>{title}</Text>
          <ModeSwitch mode={mode} onChange={setMode} />
        </>
      )}
      {seek ? <TextInput value={query} onChangeText={setQuery} placeholder={s(lang, 'search')} placeholderTextColor={p.faint} style={{ marginTop: 10, height: 44, borderRadius: 12, backgroundColor: p.card, color: p.ink, paddingHorizontal: 14 }} /> : null}
      {showingGoods && chips ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
          {chips.map(([id, label]) => {
            const on = chip === id
            return (
              <Pressable key={id} onPress={() => setChip(id)} style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: on ? p.teal : p.card, justifyContent: 'center' }}>
                <Text style={{ color: on ? p.onTeal : p.ink, fontWeight: '700' }}>{label}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
      ) : null}
      {type && live.loading ? <Text style={{ color: p.muted, marginTop: 12 }}>{s(lang, 'loading')}</Text> : null}
      {type && live.error ? <Text style={{ color: p.danger, marginTop: 12 }}>{live.error}</Text> : null}
      {type && !live.loading && shops.length === 0 ? <StateCard icon="🏪" title={s(lang, 'noShops')} body={s(lang, 'noShopsBody')} /> : null}
      {showingGoods ? (
        <ProductGrid>
          {rows.map((row, index) => <ProductRow key={`${row.place}-${row.item.id}`} item={row.item} place={row.place} index={index} showPlace={!shop} />)}
        </ProductGrid>
      ) : (
        <StoreList shops={shops} onOpen={open} />
      )}
    </Shell>
  )
}

export function GroceryScreen() {
  const lang = usePrefs((s) => s.lang)
  const chips: [string, string][] = [
    ['fruit', s(lang, 'fruit')],
    ['veg', s(lang, 'veg')],
    ['loaf', s(lang, 'loaf')],
    ['dairy', s(lang, 'dairy')],
    ['meat', s(lang, 'meat')],
  ]
  return <SectionScreen title={s(lang, 'food')} type="shop" chips={chips} />
}
export function GadgetsScreen() {
  const lang = usePrefs((s) => s.lang)
  return <SectionScreen title={s(lang, 'tech')} type="hardware" />
}
export function HouseholdScreen() {
  const lang = usePrefs((s) => s.lang)
  return <SectionScreen title={s(lang, 'house')} type="hardware" />
}
export function FlowersScreen() {
  const lang = usePrefs((s) => s.lang)
  return <SectionScreen title={s(lang, 'gift')} type="florist" />
}

export function CafesScreen() {
  const lang = usePrefs((s) => s.lang)
  return <SectionScreen title={s(lang, 'cafe')} type="restaurant" />
}

export function MenuScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const params = (useRoute().params ?? {}) as { id?: string; title?: string }
  const id = params.id || ''
  const [title, setTitle] = useState(params.title || s(lang, 'menu'))
  const [items, setItems] = useState<Product[]>([])
  const [tabs, setTabs] = useState<{ id: string; name: string }[]>([{ id: '', name: s(lang, 'all') }])
  const [tab, setTab] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!id) return
    getMarketMenu(id)
      .then((menu) => {
        setTabs([{ id: '', name: s(lang, 'all') }, ...menu.categories.map((item) => ({ id: item.id, name: item.name }))])
        setItems(menu.items.filter((item) => item.available).map((item) => ({
          id: item.productId,
          title: item.name,
          sub: item.description || item.unit,
          price: item.price,
          storeId: id,
          group: item.categoryId ?? undefined,
        })))
        setError('')
      })
      .catch((err) => setError(apiError(err)))
  }, [id, lang])
  const shown = tab === 0 ? items : items.filter((item) => item.group === tabs[tab]?.id)
  return (
    <Shell bar>
      <MenuHead title={title} sub={s(lang, 'minOrder')} />
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
        {tabs.map((item, index) => (
          <Pressable key={item.id || 'all'} onPress={() => setTab(index)} style={{ height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: tab === index ? p.chip : p.card, justifyContent: 'center' }}>
            <Text style={{ color: tab === index ? p.tealDeep : p.ink, fontWeight: '700' }}>{item.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ProductGrid>
        {shown.map((item, index) => <ProductRow key={item.id} item={item} place={title} index={index} />)}
      </ProductGrid>
    </Shell>
  )
}

function MenuHead({ title, sub }: { title: string; sub: string }) {
  const p = usePaint()
  const navigation = useNavigation<any>()
  return (
    <>
      <BackBtn onPress={() => navigation.goBack()} />
      <Text style={{ color: p.ink, fontSize: 24, fontWeight: '700', marginTop: 8 }}>{title}</Text>
      <Text style={{ color: p.muted, marginTop: 4 }}>{sub}</Text>
    </>
  )
}

type DrugQuery = { q?: string; sort?: 'asc' | 'desc'; otc?: boolean; sale?: boolean; min?: string; max?: string }

export function PharmacyScreen() {
  const lang = usePrefs((s) => s.lang)
  return <SectionScreen title={s(lang, 'drug')} type="pharmacy" />
}

export function FilterScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const initial = (useRoute().params ?? {}) as DrugQuery
  const [sort, setSort] = useState<'asc' | 'desc' | 'pop'>(initial.sort || 'asc')
  const [sale, setSale] = useState(!!initial.sale)
  const [otc, setOtc] = useState(!!initial.otc)
  const [rx, setRx] = useState(false)
  const [min, setMin] = useState(initial.min || '5000')
  const [max, setMax] = useState(initial.max || '100000')
  const [q, setQ] = useState(initial.q || '')
  function chip(on: boolean, label: string, onPress: () => void) {
    return (
      <Pressable onPress={onPress} style={{ height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, justifyContent: 'center' }}>
        <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{label}</Text>
      </Pressable>
    )
  }
  return (
    <Shell>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <BackBtn onPress={() => navigation.goBack()} />
        <Text style={{ flex: 1, textAlign: 'center', color: p.ink, fontSize: 18, fontWeight: '700' }}>{s(lang, 'filter')}</Text>
        <Pressable onPress={() => { setSort('asc'); setSale(false); setOtc(false); setRx(false); setMin(''); setMax(''); setQ('') }}><Text style={{ color: p.tint, fontWeight: '700' }}>{s(lang, 'reset')}</Text></Pressable>
      </View>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16 }}>{s(lang, 'sort')}</Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        {chip(sort === 'asc', s(lang, 'sortCheap'), () => setSort('asc'))}
        {chip(sort === 'desc', s(lang, 'sortRich'), () => setSort('desc'))}
        {chip(sort === 'pop', s(lang, 'popular'), () => setSort('pop'))}
        {chip(sale, s(lang, 'sale'), () => setSale((value) => !value))}
      </View>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16 }}>{s(lang, 'range')}</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <TextInput value={min} onChangeText={setMin} keyboardType="number-pad" placeholder={s(lang, 'from')} placeholderTextColor={p.faint} style={{ flex: 1, height: 48, borderRadius: 12, backgroundColor: p.card, color: p.ink, paddingHorizontal: 12 }} />
        <TextInput value={max} onChangeText={setMax} keyboardType="number-pad" placeholder={s(lang, 'to')} placeholderTextColor={p.faint} style={{ flex: 1, height: 48, borderRadius: 12, backgroundColor: p.card, color: p.ink, paddingHorizontal: 12 }} />
      </View>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16 }}>{s(lang, 'kind')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        {chip(otc, s(lang, 'otc'), () => setOtc((value) => !value))}
        {chip(rx, s(lang, 'rx'), () => setRx((value) => !value))}
        {chip(q === 'Vitamin', s(lang, 'vitamins'), () => setQ((value) => (value === 'Vitamin' ? '' : 'Vitamin')))}
        {chip(q === 'Bolalar', s(lang, 'kids'), () => setQ((value) => (value === 'Bolalar' ? '' : 'Bolalar')))}
        {chip(q === 'balzam', s(lang, 'beauty'), () => setQ((value) => (value === 'balzam' ? '' : 'balzam')))}
      </View>
      <Pressable
        onPress={() => navigation.navigate('d1', { sort: sort === 'pop' ? 'asc' : sort, sale, otc: otc && !rx, min, max, q })}
        style={{ marginTop: 20, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'show')}</Text>
      </Pressable>
    </Shell>
  )
}

export function DrugScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = (useRoute().params ?? DRUGS[2]) as Product & { place?: string }
  const item = params.id ? params : (ALL_DRUGS.find((row) => row.id === params.id) || DRUGS[2])
  const place = params.place || ''
  const [qty, setQty] = useState(1)
  return (
    <Shell>
      <BackBtn onPress={() => navigation.goBack()} />
      <View style={{ marginTop: 12 }}>
        <IconTile mark={productMark(place, 0)} dark={p.dark} size={56} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Text style={{ color: p.tealDeep, backgroundColor: p.chip, overflow: 'hidden', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>{item.rx ? s(lang, 'rx') : s(lang, 'otc')}</Text>
        <Text style={{ color: p.ok, backgroundColor: p.soft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>{s(lang, 'inStock')}</Text>
      </View>
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 12 }}>{item.title}</Text>
      <Text style={{ color: p.muted, marginTop: 4 }}>★ 4.6 · 437 · Berlin-Chemie</Text>
      <Text style={{ color: p.ink, fontSize: 22, fontWeight: '700', marginTop: 10 }}>{money(item.price)} {s(lang, 'sum')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
        <Pressable onPress={() => setQty((value) => Math.max(1, value - 1))} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: p.ink, fontWeight: '700' }}>−</Text></Pressable>
        <Text style={{ color: p.ink, fontWeight: '700' }}>{qty}</Text>
        <Pressable onPress={() => setQty((value) => value + 1)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: p.onTeal, fontWeight: '700' }}>+</Text></Pressable>
      </View>
      <Text style={{ color: p.faint, fontWeight: '700', marginTop: 16 }}>{s(lang, 'desc').toUpperCase()}</Text>
      <Text style={{ color: p.ink, lineHeight: 20, marginTop: 6 }}>{s(lang, 'descBody')}</Text>
      <Pressable
        onPress={() => {
          void changeServerQty({ ...item, storeId: item.storeId }, place, qty)
            .then(() => navigation.navigate('s1'))
            .catch((err) => Alert.alert('', apiError(err)))
        }}
        style={{ marginTop: 20, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'add')} · {money(item.price * qty)} {s(lang, 'sum')}</Text>
      </Pressable>
    </Shell>
  )
}

export function CartScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const items = useCart((s) => s.items)
  const [error, setError] = useState('')
  const raw = cartTotal(items)
  useEffect(() => {
    getMarketCart()
      .then((cart) => {
        const mapped = cartFromServer(cart)
        useCart.getState().replace(mapped.items, mapped.storeId)
      })
      .catch((err) => setError(apiError(err)))
  }, [])
  return (
    <Shell>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <BackBtn onPress={() => navigation.goBack()} />
        <Text style={{ flex: 1, textAlign: 'center', color: p.ink, fontSize: 18, fontWeight: '700' }}>{s(lang, 'cart')}</Text>
        <Pressable onPress={() => {
          void clearMarketCart()
            .then(() => syncCart())
            .catch((err) => setError(apiError(err)))
        }}><Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'clear')}</Text></Pressable>
      </View>
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      {items.length === 0 ? (
        <StateCard icon="🛒" title={s(lang, 'empty')} body={s(lang, 'emptyCartBody')} actionLabel={s(lang, 'startShopping')} onAction={() => navigation.navigate('m1')} />
      ) : null}
      {items.map((item) => (
        <View key={item.id} style={{ marginTop: 10, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: p.muted, fontSize: 12 }}>{item.place}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: p.ink, marginTop: 4 }}>{money(item.price)} {s(lang, 'sum')}</Text>
            </View>
            <Qty item={item} place={item.place} />
          </View>
        </View>
      ))}
      <Pressable onPress={() => openTab(navigation, 'm1')} style={{ marginTop: 12 }}><Text style={{ color: p.tint, fontWeight: '700' }}>{s(lang, 'more')}</Text></Pressable>
      <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.muted }}>{s(lang, 'goods')} · {money(raw)} {s(lang, 'sum')}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>{s(lang, 'total')} · {money(raw)} {s(lang, 'sum')}</Text>
      </View>
      <Pressable disabled={!items.length} onPress={() => navigation.navigate('s2', { total: raw })} style={{ marginTop: 16, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: items.length ? 1 : 0.45 }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'checkout')} · {money(raw)} {s(lang, 'sum')}</Text>
      </Pressable>
    </Shell>
  )
}

export function CheckoutScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const items = useCart((s) => s.items)
  const clear = useCart((s) => s.clear)
  const [address, setAddress] = useState(MARKET_DROPOFF.address)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [quoteTotal, setQuoteTotal] = useState<number | null>(null)
  const [deliveryFee, setDeliveryFee] = useState(0)
  const orderKey = useRefKey()
  useEffect(() => {
    if (!items.length) return
    estimateMarketCheckout({ ...MARKET_DROPOFF, address: address.trim() || MARKET_DROPOFF.address })
      .then((quote) => {
        setQuoteTotal(quote.total)
        setDeliveryFee(quote.deliveryFee)
        setError('')
      })
      .catch((err) => setError(apiError(err)))
  }, [address, items.length])
  const total = quoteTotal ?? cartTotal(items)
  async function place() {
    if (busy || !address.trim() || !items.length) return
    setBusy(true)
    try {
      const quote = await estimateMarketCheckout({ lat: MARKET_DROPOFF.lat, lon: MARKET_DROPOFF.lon, address: address.trim() })
      const order = await createMarketOrder({
        quoteId: quote.quoteId,
        cartVersion: quote.cartVersion,
        lat: MARKET_DROPOFF.lat,
        lon: MARKET_DROPOFF.lon,
        address: address.trim(),
        note: note.trim() || undefined,
      }, orderKey)
      lastOrder = items.map((item) => ({ ...item }))
      lastTotal = order.total
      clear()
      navigation.navigate('s3', { total: order.total, address, orderId: order.id, number: order.number })
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell>
      <BackBtn onPress={() => navigation.goBack()} />
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 8 }}>{s(lang, 'checkout')}</Text>
      <Text style={{ color: p.muted, marginTop: 14 }}>{s(lang, 'address')}</Text>
      <TextInput value={address} onChangeText={setAddress} style={{ marginTop: 6, backgroundColor: p.card, borderRadius: 14, color: p.ink, minHeight: 52, paddingHorizontal: 14 }} />
      <Text style={{ color: p.muted, marginTop: 14 }}>{s(lang, 'method')}</Text>
      <View style={{ marginTop: 8, minHeight: 48, borderRadius: 14, backgroundColor: p.card, borderWidth: 1.5, borderColor: p.teal, justifyContent: 'center', paddingHorizontal: 14 }}>
        <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'cash')}</Text>
      </View>
      <TextInput value={note} onChangeText={setNote} placeholder={s(lang, 'note')} placeholderTextColor={p.faint} style={{ marginTop: 12, height: 48, borderRadius: 14, backgroundColor: p.card, color: p.ink, paddingHorizontal: 14 }} />
      <Text style={{ color: p.muted, marginTop: 12 }}>{s(lang, 'delivery')} · {money(deliveryFee)} {s(lang, 'sum')}</Text>
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      <Pressable
        disabled={!address.trim() || !items.length || busy}
        onPress={() => { void place() }}
        style={{ marginTop: 16, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: address.trim() && items.length && !busy ? 1 : 0.45 }}
      >
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{busy ? s(lang, 'loading') : `${s(lang, 'pay')} · ${money(total)} ${s(lang, 'sum')}`}</Text>
      </Pressable>
    </Shell>
  )
}

function useRefKey() {
  const [key] = useState(() => newId())
  return key
}

export function AcceptedScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const params = (useRoute().params ?? {}) as { total?: number; orderId?: string; number?: string }
  const total = params.total ?? lastTotal
  return (
    <Shell>
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 12 }}>{s(lang, 'accepted')}</Text>
      <Text style={{ color: p.muted, lineHeight: 20, marginTop: 8 }}>{s(lang, 'acceptedSub')}</Text>
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.muted }}>{s(lang, 'orderNo')}</Text>
        <Text style={{ color: p.ink, fontSize: 20, fontWeight: '700', marginTop: 4 }}>{params.number || '—'}</Text>
        <Text style={{ color: p.muted, marginTop: 10 }}>{s(lang, 'cash')}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 4 }}>{money(total)} {s(lang, 'sum')}</Text>
      </View>
      <Pressable onPress={() => navigation.navigate('s4', { orderId: params.orderId })} style={{ marginTop: 16, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'track')}</Text>
      </Pressable>
      <Pressable onPress={() => openTab(navigation, 'm1')} style={{ marginTop: 10, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'home')}</Text>
      </Pressable>
    </Shell>
  )
}

function marketStep(state: string) {
  if (state === 'placed' || state === 'awaiting_payment') return 0
  if (state === 'preparing' || state === 'ready') return 1
  if (state === 'picked_up') return 2
  if (state === 'closed') return 3
  return 0
}

export function DeliveryScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const orderId = ((useRoute().params ?? {}) as { orderId?: string }).orderId
  const [number, setNumber] = useState('')
  const [state, setState] = useState('')
  const [code, setCode] = useState<string | null>(null)
  const [error, setError] = useState('')
  const step = marketStep(state)
  useEffect(() => {
    if (!orderId) return undefined
    let cancelled = false
    const tick = async () => {
      try {
        const order = await getMarketOrder(orderId)
        if (cancelled) return
        setNumber(order.number)
        setState(order.state)
        setError('')
        if (order.state === 'picked_up' && !code) {
          const next = await getMarketHandoverCode(orderId)
          if (!cancelled) setCode(next)
        }
        if (order.state === 'closed') navigation.navigate('s5', { orderId, total: order.total })
      } catch (err) {
        if (!cancelled) setError(apiError(err))
      }
    }
    void tick()
    const timer = setInterval(() => { void tick() }, 4000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [orderId, navigation, code])
  return (
    <Shell>
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700' }}>{s(lang, 'track')}</Text>
      <Text style={{ color: p.muted, marginTop: 4 }}>{number || '—'} · {state || s(lang, 'loading')}</Text>
      {error ? <Text style={{ color: p.danger, marginTop: 8 }}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', marginTop: 16 }}>
        {say[lang].steps.map((label, index) => (
          <View key={label} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: index <= step ? p.tint : p.field, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: index <= step ? '#fff' : p.muted, fontWeight: '700' }}>{index + 1}</Text>
            </View>
            <Text style={{ color: index <= step ? p.ink : p.muted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.muted }}>{s(lang, 'pin')}</Text>
        <Text style={{ color: p.ink, fontSize: 28, fontWeight: '700', letterSpacing: 6, marginTop: 4 }}>{code ?? '····'}</Text>
        {!code ? <Text style={{ color: p.muted, marginTop: 6 }}>{s(lang, 'pinWait')}</Text> : null}
      </View>
      {state === 'placed' && orderId ? (
        <Pressable
          onPress={() => {
            void cancelMarketOrder(orderId)
              .then(() => openTab(navigation, 'm1'))
              .catch((err) => setError(apiError(err)))
          }}
          style={{ marginTop: 16, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'clear')}</Text>
        </Pressable>
      ) : null}
    </Shell>
  )
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const p = usePaint()
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange(n)}><Text style={{ fontSize: 28, color: n <= value ? '#F5C400' : p.track }}>★</Text></Pressable>
      ))}
    </View>
  )
}

export function DeliveredScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const total = ((useRoute().params ?? {}) as { total?: number }).total ?? lastTotal
  const [courier, setCourier] = useState(0)
  const [shop, setShop] = useState(0)
  return (
    <Shell>
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700' }}>{s(lang, 'rateTitle')}</Text>
      <Text style={{ color: p.muted, marginTop: 6 }}>{money(total)} {s(lang, 'sum')}</Text>
      <Text style={{ color: p.ink, fontWeight: '700', marginTop: 16 }}>{s(lang, 'rateCourier')}</Text>
      <Stars value={courier} onChange={setCourier} />
      <Text style={{ color: p.ink, fontWeight: '700', marginTop: 16 }}>{s(lang, 'rateShop')}</Text>
      <Stars value={shop} onChange={setShop} />
      <Pressable disabled={!courier || !shop} onPress={() => openTab(navigation, 'm1')} style={{ marginTop: 20, height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: courier && shop ? 1 : 0.45 }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{s(lang, 'send')}</Text>
      </Pressable>
      <Pressable
        onPress={() => navigation.navigate('s1')}
        style={{ marginTop: 10, height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'reorder')}</Text>
      </Pressable>
    </Shell>
  )
}
