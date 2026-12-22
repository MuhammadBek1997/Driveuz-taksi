import { ReactNode, useEffect, useRef, useState } from 'react'
import { Alert, Image, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { tariffImage } from '../../ui/taxiAssets'
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { loginSvg } from '../../ui/loginSvg'
import { Lang, usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint, som } from '../../ui/theme'
import { LiveMap } from '../../ui/LiveMap'
import { MapChrome } from '../../ui/mapChrome'
import { StateCard } from '../../ui/states'
import { useOnline } from '../../ui/offline'
import { useDriverLocation } from '../../ui/useDriverLocation'
import { ClientTabs } from './Client'
import { openTab, useInDash } from '../../store/dashStore'
import * as Location from 'expo-location'
import * as Haptics from 'expo-haptics'
import {
  searchAddresses,
  reverseGeocode,
  getRoute,
  haversineM,
  snapPointToRouteEnd,
  type GeoHit,
  type GeoPoint,
} from '../../services/geo'
import type { LL } from '../../ui/LiveMap'
import { getTaxiServiceCode, estimateFare, estimateFareClasses, createOrder, cancelOrder } from '../../services/orders'
import type { FareClassesResult, RideClassEstimate } from '../../services/contract'
import { ApiError, apiError, toApiError } from '../../services/api'
import type { CancelReason, FareEstimate, Order, PlaceInput } from '../../services/contract'
import { newId } from '../../services/ids'
import { useAuthStore } from '../../store/authStore'
import { cachedOrder, fetchActiveOrder, putOrder, useOrder } from '../../features/order/useOrder'
import { statusToScreen, type RideScreen } from '../../features/order/statusToScreen'

// Yangiyer markazi — koordinata hali yo‘q bo‘lganda geo-qidiruv markazi (AGENTS.md: Toshkent emas).
const DEFAULT_NEAR: GeoPoint = { lat: 40.27451, lng: 68.82213 }

type TariffId = 'standard' | 'comfort' | 'business' | 'minivan' | 'minivan_6' | 'minivan_vip' | 'eco' | 'comf' | 'biz' | 'test'

export type RideParams = {
  from?: string
  to?: string
  fromPoint?: GeoPoint
  toPoint?: GeoPoint
  quoteId?: string
  serviceType?: string
  orderId?: string
  tariff?: string
  priceAmount?: number
  note?: string
  landmark?: string
  mode?: 'meter' | 'fixed'
  step?: 1 | 2
}

const say = {
  UZ: {
    where: 'Qayerga boramiz?', fromPh: 'Qayerdan', toPh: 'Qayerga', home: 'Uy', work: 'Ish', onMap: 'Xaritada',
    results: 'NATIJALAR', useTyped: 'Shu manzilga',
    pickup: '3 daq · Olib ketish', district: 'Toshkent, Yunusobod tumani', landmark: 'Mo‘ljal: 2-podyezd, do‘kon oldida',
    fromHere: 'Shu yerdan olib ketish',
    route: '22 daq · 8.4 km', card: 'Karta 4417', now: 'Hozir', note: 'Izoh',
    callTaxi: 'Taksi chaqirish',
    selectAddress: 'Manzilni tanlang',
    loadingAddress: 'Manzil yuklanmoqda…',
    testTariff: 'Test tarif',
    searching: 'Haydovchi qidirilmoqda', searchSub: 'Yaqin atrofda 8 ta haydovchi bor. Odatda 1 daqiqadan kam vaqt ketadi.',
    cancel: 'Bekor qilish',
    noNet: 'Internet aloqasi yo‘q. Ulanishni tekshiring.',
    orderFailed: 'Buyurtma yuborilmadi',
    tryAgain: 'Qayta urinish',
    calcPrice: 'Narx hisoblanmoqda…',
    searchingDots: 'Qidirilmoqda…', searchErr: 'Qidiruvda xatolik. Internetni tekshiring.', noResults: 'Manzil topilmadi',
    eta: '3 daqiqada keladi', call: 'Qo‘ng‘iroq', message: 'Xabar', share: 'Ulashish',
    write: 'Xabar yozing', send: 'Yuborish', sent: 'Yuborildi',
    arrived: 'Haydovchi yetib keldi', wait: 'Bepul kutish: 3 daqiqa. Keyin har daqiqa 500 so‘m.',
    coming: 'Chiqyapman', here: 'Haydovchi keldi',
    arriveAt: 'da yetib borasiz', left: '4.8 km qoldi', shareTrip: 'Safarni ulashish', stop: 'To‘xtash',
    stopped: 'To‘xtash so‘raldi', done: 'Yetib bordik', sosAsk: '112 ga qo‘ng‘iroq qilinsinmi?', no: 'Yo‘q',
    rate: 'Safar qanday o‘tdi?', tripSum: 'Sardor · Chevrolet Cobalt · 16 000 so‘m',
    tags: ['Toza salon', 'Xushmuomala', 'Tez yetib keldi', 'Yaxshi musiqa', 'Xavfsiz haydadi'],
    tip: 'Choy puli', tipNone: 'Yo‘q', comment: 'Izoh qoldiring…',
    why: 'Nega bekor qilyapsiz?', whySub: 'Javobingiz xizmatni yaxshilashga yordam beradi',
    reasons: ['Haydovchi juda uzoqda', 'Rejam o‘zgardi', 'Narx qimmat', 'Haydovchi bekor qilishni so‘radi', 'Boshqa sabab'],
    free: 'Haydovchi 2 daqiqadan beri yo‘lda — bekor qilish bepul',
    cancelTrip: 'Safarni bekor qilish', back: 'Ortga qaytish', other: 'Sababni yozing',
    seats: 'kishi', min: 'daq', sum: 'so‘m',
    cash: 'Naqd pul', onWay: 'Haydovchi yoʻlda', driver: 'Haydovchi', sentToDrivers: 'Buyurtma yaqin atrofdagi haydovchilarga yuborildi.',
    cancelled: 'Buyurtma bekor qilindi', expired: 'Haydovchi topilmadi', ended: 'Buyurtma yakunlandi', endedSub: 'Yangi buyurtma berishingiz mumkin.',
    loadFailed: 'Buyurtma holatini olib boʻlmadi', retryPrice: 'Narxni qayta hisoblash', noPrice: 'Narxni hisoblab boʻlmadi',
    noService: 'Bu hududda taksi xizmati yoʻq', cancelling: 'Bekor qilinmoqda…', ok: 'Yaxshi',
  },
  CY: {
    where: 'Қаерга борамиз?', fromPh: 'Қаердан', toPh: 'Қаерга', home: 'Уй', work: 'Иш', onMap: 'Харитада',
    results: 'НАТИЖАЛАР', useTyped: 'Шу манзилга',
    pickup: '3 дақ · Олиб кетиш', district: 'Тошкент, Юнусобод тумани', landmark: 'Мўлжал: 2-подъезд, дўкон олдида',
    fromHere: 'Шу ердан олиб кетиш',
    route: '22 дақ · 8.4 км', card: 'Карта 4417', now: 'Ҳозир', note: 'Изоҳ',
    callTaxi: 'Такси чақириш',
    selectAddress: 'Манзилни танланг',
    loadingAddress: 'Манзил юкланмоқда…',
    testTariff: 'Тест тариф',
    searching: 'Ҳайдовчи қидирилмоқда', searchSub: 'Яқин атрофда 8 та ҳайдовчи бор. Одатда 1 дақиқадан кам вақт кетади.',
    cancel: 'Бекор қилиш',
    noNet: 'Интернет алоқаси йўқ. Уланишни текширинг.',
    orderFailed: 'Буюртма юборилмади',
    tryAgain: 'Қайта уриниш',
    calcPrice: 'Нарх ҳисобланмоқда…',
    searchingDots: 'Қидирилмоқда…', searchErr: 'Қидирувда хатолик. Интернетни текширинг.', noResults: 'Манзил топилмади',
    eta: '3 дақиқада келади', call: 'Қўнғироқ', message: 'Хабар', share: 'Улашиш',
    write: 'Хабар ёзинг', send: 'Юбориш', sent: 'Юборилди',
    arrived: 'Ҳайдовчи етиб келди', wait: 'Бепул кутиш: 3 дақиқа. Кейин ҳар дақиқа 500 сўм.',
    coming: 'Чиқяпман', here: 'Ҳайдовчи келди',
    arriveAt: 'да етиб борасиз', left: '4.8 км қолди', shareTrip: 'Сафарни улашиш', stop: 'Тўхташ',
    stopped: 'Тўхташ сўралди', done: 'Етиб бордик', sosAsk: '112 га қўнғироқ қилинсинми?', no: 'Йўқ',
    rate: 'Сафар қандай ўтди?', tripSum: 'Сардор · Chevrolet Cobalt · 16 000 сўм',
    tags: ['Тоза салон', 'Хушмуомала', 'Тез етиб келди', 'Яхши мусиқа', 'Хавфсиз ҳайдади'],
    tip: 'Чой пули', tipNone: 'Йўқ', comment: 'Изоҳ қолдиринг…',
    why: 'Нега бекор қиляпсиз?', whySub: 'Жавобингиз хизматни яхшилашга ёрдам беради',
    reasons: ['Ҳайдовчи жуда узоқда', 'Режам ўзгарди', 'Нарх қиммат', 'Ҳайдовчи бекор қилишни сўради', 'Бошқа сабаб'],
    free: 'Ҳайдовчи 2 дақиқадан бери йўлда — бекор қилиш бепул',
    cancelTrip: 'Сафарни бекор қилиш', back: 'Ортга қайтиш', other: 'Сабабни ёзинг',
    seats: 'киши', min: 'дақ', sum: 'сўм',
    cash: 'Нақд пул', onWay: 'Ҳайдовчи йўлда', driver: 'Ҳайдовчи', sentToDrivers: 'Буюртма яқин атрофдаги ҳайдовчиларга юборилди.',
    cancelled: 'Буюртма бекор қилинди', expired: 'Ҳайдовчи топилмади', ended: 'Буюртма якунланди', endedSub: 'Янги буюртма беришингиз мумкин.',
    loadFailed: 'Буюртма ҳолатини олиб бўлмади', retryPrice: 'Нархни қайта ҳисоблаш', noPrice: 'Нархни ҳисоблаб бўлмади',
    noService: 'Бу ҳудудда такси хизмати йўқ', cancelling: 'Бекор қилинмоқда…', ok: 'Яхши',
  },
  RU: {
    where: 'Куда едем?', fromPh: 'Откуда', toPh: 'Куда', home: 'Дом', work: 'Работа', onMap: 'На карте',
    results: 'РЕЗУЛЬТАТЫ', useTyped: 'По этому адресу',
    pickup: '3 мин · Подача', district: 'Ташкент, Юнусабадский район', landmark: 'Ориентир: 2 подъезд, у магазина',
    fromHere: 'Забрать отсюда',
    route: '22 мин · 8.4 км', card: 'Карта 4417', now: 'Сейчас', note: 'Комментарий',
    callTaxi: 'Вызвать такси',
    selectAddress: 'Выберите адрес',
    loadingAddress: 'Загрузка адреса…',
    testTariff: 'Тестовый тариф',
    searching: 'Ищем водителя', searchSub: 'Рядом 8 водителей. Обычно это занимает меньше минуты.',
    cancel: 'Отменить',
    noNet: 'Нет интернета. Проверьте подключение.',
    orderFailed: 'Заказ не отправлен',
    tryAgain: 'Повторить',
    calcPrice: 'Расчёт цены…',
    searchingDots: 'Поиск…', searchErr: 'Ошибка поиска. Проверьте интернет.', noResults: 'Адрес не найден',
    eta: 'Будет через 3 минуты', call: 'Звонок', message: 'Сообщение', share: 'Поделиться',
    write: 'Напишите сообщение', send: 'Отправить', sent: 'Отправлено',
    arrived: 'Водитель на месте', wait: 'Бесплатное ожидание: 3 минуты. Дальше 500 сум за минуту.',
    coming: 'Уже выхожу', here: 'Водитель приехал',
    arriveAt: 'прибытие', left: 'осталось 4.8 км', shareTrip: 'Поделиться поездкой', stop: 'Остановка',
    stopped: 'Остановка запрошена', done: 'Мы на месте', sosAsk: 'Позвонить 112?', no: 'Нет',
    rate: 'Как прошла поездка?', tripSum: 'Сардор · Chevrolet Cobalt · 16 000 сум',
    tags: ['Чистый салон', 'Вежливый', 'Приехал быстро', 'Хорошая музыка', 'Безопасно вёл'],
    tip: 'Чаевые', tipNone: 'Нет', comment: 'Оставьте комментарий…',
    why: 'Почему отменяете?', whySub: 'Ответ поможет улучшить сервис',
    reasons: ['Водитель слишком далеко', 'Изменились планы', 'Дорого', 'Водитель попросил отменить', 'Другая причина'],
    free: 'Водитель в пути меньше 2 минут — отмена бесплатная',
    cancelTrip: 'Отменить поездку', back: 'Назад', other: 'Напишите причину',
    seats: 'мест', min: 'мин', sum: 'сум',
    cash: 'Наличные', onWay: 'Водитель в пути', driver: 'Водитель', sentToDrivers: 'Заказ отправлен ближайшим водителям.',
    cancelled: 'Заказ отменён', expired: 'Водитель не найден', ended: 'Заказ завершён', endedSub: 'Можно сделать новый заказ.',
    loadFailed: 'Не удалось получить статус заказа', retryPrice: 'Пересчитать цену', noPrice: 'Не удалось рассчитать цену',
    noService: 'В этом районе такси недоступно', cancelling: 'Отменяем…', ok: 'Хорошо',
  },
  EN: {
    where: 'Where to?', fromPh: 'From', toPh: 'To', home: 'Home', work: 'Work', onMap: 'On the map',
    results: 'RESULTS', useTyped: 'Use this address',
    pickup: '3 min · Pickup', district: 'Tashkent, Yunusobod district', landmark: 'Landmark: entrance 2, by the shop',
    fromHere: 'Pick up here',
    route: '22 min · 8.4 km', card: 'Card 4417', now: 'Now', note: 'Note',
    callTaxi: 'Request a taxi',
    selectAddress: 'Select an address',
    loadingAddress: 'Loading address…',
    testTariff: 'Test tariff',
    searching: 'Looking for a driver', searchSub: '8 drivers are nearby. This usually takes under a minute.',
    cancel: 'Cancel',
    noNet: 'No internet connection. Check your network.',
    orderFailed: 'Order was not sent',
    tryAgain: 'Try again',
    calcPrice: 'Calculating price…',
    searchingDots: 'Searching…', searchErr: 'Search failed. Check your connection.', noResults: 'No address found',
    eta: 'Arrives in 3 minutes', call: 'Call', message: 'Message', share: 'Share',
    write: 'Write a message', send: 'Send', sent: 'Sent',
    arrived: 'Driver has arrived', wait: 'Free wait: 3 minutes. Then 500 so‘m per minute.',
    coming: 'I’m coming out', here: 'Driver arrived',
    arriveAt: 'arrival', left: '4.8 km left', shareTrip: 'Share the trip', stop: 'Stop',
    stopped: 'Stop requested', done: 'We’ve arrived', sosAsk: 'Call 112?', no: 'No',
    rate: 'How was the trip?', tripSum: 'Sardor · Chevrolet Cobalt · 16 000 so‘m',
    tags: ['Clean car', 'Polite', 'Arrived fast', 'Good music', 'Drove safely'],
    tip: 'Tip', tipNone: 'None', comment: 'Leave a note…',
    why: 'Why are you cancelling?', whySub: 'Your answer helps improve the service',
    reasons: ['Driver is too far', 'Plans changed', 'Price is high', 'Driver asked to cancel', 'Another reason'],
    free: 'The driver has been on the way for under 2 minutes — cancellation is free',
    cancelTrip: 'Cancel the trip', back: 'Go back', other: 'Write the reason',
    seats: 'seats', min: 'min', sum: 'so‘m',
    cash: 'Cash', onWay: 'Driver is on the way', driver: 'Driver', sentToDrivers: 'Your order was sent to nearby drivers.',
    cancelled: 'Order cancelled', expired: 'No driver found', ended: 'Order finished', endedSub: 'You can place a new order.',
    loadFailed: 'Could not load the order status', retryPrice: 'Recalculate price', noPrice: 'Could not calculate the price',
    noService: 'Taxi is not available in this area', cancelling: 'Cancelling…', ok: 'OK',
  },
} as const

type Key = Exclude<keyof (typeof say)['UZ'], 'tags' | 'reasons'>
function s(lang: Lang, key: Key) {
  return say[lang][key]
}

/** Full client catalog for UI review — backend may return only a subset. */
const TARIFFS: { id: TariffId; name: string; mockAmount: number; etaMin: number; seats: number }[] = [
  { id: 'standard', name: 'Standart', mockAmount: 12_000, etaMin: 4, seats: 4 },
  { id: 'comfort', name: 'Komfort', mockAmount: 16_000, etaMin: 5, seats: 4 },
  { id: 'business', name: 'Biznes', mockAmount: 25_000, etaMin: 7, seats: 3 },
  { id: 'minivan', name: 'Miniven', mockAmount: 22_000, etaMin: 6, seats: 6 },
  { id: 'minivan_6', name: 'Miniven 6', mockAmount: 28_000, etaMin: 8, seats: 6 },
  { id: 'minivan_vip', name: 'Miniven VIP', mockAmount: 35_000, etaMin: 10, seats: 7 },
]

const TARIFF_ALIASES: Record<string, TariffId> = {
  eco: 'standard',
  standard: 'standard',
  comf: 'comfort',
  comfort: 'comfort',
  biz: 'business',
  business: 'business',
  minivan: 'minivan',
  miniven: 'minivan',
  minivan_6: 'minivan_6',
  minivan6: 'minivan_6',
  'minivan-6': 'minivan_6',
  minivan_vip: 'minivan_vip',
  minivanvip: 'minivan_vip',
  'minivan-vip': 'minivan_vip',
}

const sheet = {
  UZ: {
    all: 'Hammasi', taxi: 'Taksi', rest: 'Restoran', shop: 'Magazin',
    hint: 'Xaritadagi restoran va do‘konlardan ham buyurtma bera olasiz',
    youAre: 'Siz shu yerdasiz', pickupLabel: 'Qayerdan', whereTo: 'Qayerga',
    go: 'Ketdik', goHint: '“Ketdik” — manzilni haydovchiga aytasiz, narx taksometr bo‘yicha',
    goAsk: 'Hozir ketamizmi?', goBody: 'Haydovchi yetib kelgach, manzilni unga aytasiz. Narx oldindan aytilmaydi — taksometr bo‘yicha hisoblanadi.',
    mall: 'City Mall', fromTitle: 'Qayerdan olib ketamiz?', toTitle: 'Qayerga boramiz?',
    pinFrom: 'Pin turgan joydan olib ketamiz', pinTo: 'Pin turgan joyga boramiz',
    toHere: 'Shu yerga boramiz', meterOn: 'Safar davom etmoqda', meterRun: 'Taksometr · 1.3 km yurildi',
    tell: 'Manzilni haydovchiga aytasiz', meterPay: 'narx taksometr bo‘yicha', km: 'Masofa', time: 'Vaqt', meter: 'Taksometr',
    rayhon: 'Rayhon milliy taomlar', rayhonSub: 'Restoran · ★ 4.8 · 1.2 km', open: 'Ochiq · 23:00 gacha',
  },
  CY: {
    all: 'Ҳаммаси', taxi: 'Такси', rest: 'Ресторан', shop: 'Магазин',
    hint: 'Харитадаги ресторан ва дўконлардан ҳам буюртма бера оласиз',
    youAre: 'Сиз шу ердасиз', pickupLabel: 'Қаердан', whereTo: 'Қаерга',
    go: 'Кетдик', goHint: '“Кетдик” — манзилни ҳайдовчига айтасиз, нарх таксометр бўйича',
    goAsk: 'Ҳозир кетамизми?', goBody: 'Ҳайдовчи етиб келгач, манзилни унга айтасиз. Нарх олдиндан айтилмайди — таксометр бўйича ҳисобланади.',
    mall: 'City Mall', fromTitle: 'Қаердан олиб кетамиз?', toTitle: 'Қаерга борамиз?',
    pinFrom: 'Пин турган жойдан олиб кетамиз', pinTo: 'Пин турган жойга борамиз',
    toHere: 'Шу ерга борамиз', meterOn: 'Сафар давом этмоқда', meterRun: 'Таксометр · 1.3 км юрилди',
    tell: 'Манзилни ҳайдовчига айтасиз', meterPay: 'нарх таксометр бўйича', km: 'Масофа', time: 'Вақт', meter: 'Таксометр',
    rayhon: 'Райҳон миллий таомлар', rayhonSub: 'Ресторан · ★ 4.8 · 1.2 км', open: 'Очиқ · 23:00 гача',
  },
  RU: {
    all: 'Все', taxi: 'Такси', rest: 'Ресторан', shop: 'Магазин',
    hint: 'Заказ можно сделать и из ресторанов и магазинов на карте',
    youAre: 'Вы здесь', pickupLabel: 'Откуда', whereTo: 'Куда',
    go: 'Поехали', goHint: '«Поехали» — адрес скажете водителю, цена по таксометру',
    goAsk: 'Едем сейчас?', goBody: 'Когда водитель приедет, адрес скажете ему. Цена заранее не называется — её считает таксометр.',
    mall: 'City Mall', fromTitle: 'Откуда забрать?', toTitle: 'Куда едем?',
    pinFrom: 'Заберём от булавки', pinTo: 'Едем к булавке',
    toHere: 'Едем сюда', meterOn: 'Поездка идёт', meterRun: 'Таксометр · пройдено 1.3 км',
    tell: 'Адрес скажете водителю', meterPay: 'цена по таксометру', km: 'Путь', time: 'Время', meter: 'Таксометр',
    rayhon: 'Rayhon milliy taomlar', rayhonSub: 'Ресторан · ★ 4.8 · 1.2 км', open: 'Открыто · до 23:00',
  },
  EN: {
    all: 'All', taxi: 'Taxi', rest: 'Restaurant', shop: 'Shop',
    hint: 'You can also order from restaurants and shops on the map',
    youAre: 'You are here', pickupLabel: 'From', whereTo: 'To',
    go: 'Let’s go', goHint: '“Let’s go” — tell the driver the address, the meter sets the price',
    goAsk: 'Leave now?', goBody: 'When the driver arrives, tell them the address. The price is not fixed in advance — the meter calculates it.',
    mall: 'City Mall', fromTitle: 'Where should we pick you up?', toTitle: 'Where to?',
    pinFrom: 'We pick you up at the pin', pinTo: 'We go to the pin',
    toHere: 'Go here', meterOn: 'Trip in progress', meterRun: 'Meter · 1.3 km driven',
    tell: 'Tell the driver the address', meterPay: 'price by the meter', km: 'Distance', time: 'Time', meter: 'Meter',
    rayhon: 'Rayhon milliy taomlar', rayhonSub: 'Restaurant · ★ 4.8 · 1.2 km', open: 'Open · until 23:00',
  },
} as const

function sh(lang: Lang, key: keyof (typeof sheet)['UZ']) {
  return sheet[lang][key]
}

// Manzil qidiruvi: yozilganda backenddan takliflar. Xato/kirilmagan bo'lsa
// bo'sh ro'yxat qaytadi (chaqiruvchi o'z demo chiplarini ko'rsatadi) — ilova buzilmaydi.
type SearchStatus = 'idle' | 'loading' | 'done' | 'error'

function useAddressSearch(near: GeoPoint) {
  const [query, setQuery] = useState('')
  // Natija qaysi so‘rovga tegishli ekani bilan saqlanadi: eski javob yangi yozuvga aralashmaydi.
  const [result, setResult] = useState<{ q: string; hits: GeoHit[]; error: boolean } | null>(null)
  const q = query.trim()
  const { lat, lng } = near
  useEffect(() => {
    if (q.length < 2) return
    const ctrl = new AbortController()
    const id = setTimeout(() => {
      searchAddresses(q, { lat, lng }, ctrl.signal)
        .then((items) => setResult({ q, hits: items.slice(0, 6), error: false }))
        .catch((err) => {
          // So'rov bekor qilingani (yangi yozuv) xato emas.
          if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return
          setResult({ q, hits: [], error: true })
        })
    }, 350)
    return () => { clearTimeout(id); ctrl.abort() }
  }, [q, lat, lng])
  const current = q.length >= 2 && result?.q === q ? result : null
  const status: SearchStatus = q.length < 2 ? 'idle' : !current ? 'loading' : current.error ? 'error' : 'done'
  return { query, setQuery, hits: current?.hits ?? [], status }
}

function useRide() {
  return (useRoute().params ?? {}) as RideParams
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

function Shell({ children, tabs = true, map = false }: { children: ReactNode; tabs?: boolean; map?: boolean }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  const inDash = useInDash()
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, paddingTop: map ? 0 : insets.top + 8 }}>{children}</View>
      {tabs && !inDash ? <ClientTabs active="c1" /> : null}
    </View>
  )
}

function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

function toLL(p: GeoPoint): LL {
  return { latitude: p.lat, longitude: p.lng }
}

function fmtRoute(lang: Lang, distanceM: number, durationS: number, approx: boolean) {
  const km = (distanceM / 1000).toFixed(distanceM >= 10000 ? 0 : 1)
  const min = Math.max(1, Math.round(durationS / 60))
  const approxMark = approx ? '~' : ''
  if (lang === 'RU') return `${approxMark}${km} км · ${min} мин`
  if (lang === 'EN') return `${approxMark}${km} km · ${min} min`
  return `${approxMark}${km} km · ${min} ${s(lang, 'min')}`
}

/** Koordinata matnini inputga yozmaymiz — manzil yoki “joriy joy”. */
function isCoordLabel(text: string) {
  return /^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(text.trim())
}

function hereLabel(lang: Lang) {
  if (lang === 'RU') return 'Текущее местоположение'
  if (lang === 'EN') return 'Current location'
  if (lang === 'CY') return 'Жорий жойлашув'
  return 'Joriy joylashuv'
}

function pinLabel(lang: Lang) {
  if (lang === 'RU') return 'Точка на карте'
  if (lang === 'EN') return 'Point on the map'
  if (lang === 'CY') return 'Харитадаги нуқта'
  return 'Xaritadagi nuqta'
}

// Demo tariffs and the fake order flow are for the DEV login only, never for a real staging session.
function isDevSession(token: string | null) {
  return __DEV__ && (token === 'dev' || token === 'demo')
}

/** Drop MFY / mahalla / city-only segments — keep street + house for the pin label. */
function streetLabel(address: string) {
  const parts = address.split(',').map((part) => part.trim()).filter(Boolean)
  const withoutAdmin = parts.filter((part) => !/\bмфй\b|\bmfy\b|маҳалла|mahalla|тумани|tumani/i.test(part))
  const streets = withoutAdmin.filter((part) =>
    /ko['ʻʼ`’]?ch|кўча|улиц|street|проспект|шоссе|\d/i.test(part),
  )
  if (streets.length) return streets.join(', ')
  if (withoutAdmin.length) return withoutAdmin.slice(-2).join(', ')
  return address.trim()
}

function niceAddr(lang: Lang, address?: string | null, fallback = hereLabel(lang)) {
  const t = address?.trim() || ''
  if (!t || isCoordLabel(t)) return fallback
  return streetLabel(t)
}

const REVERSE_DEBOUNCE_MS = 500

type FocusField = 'from' | 'to'

/** Bitta oyna: Qayerdan + Qayerga + Shu yerdan. Pin manzilga boradi. */
function AddressMapFlow() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const insets = useSafeAreaInsets()
  const inDash = useInDash()
  const ride = useRide()
  const [focus, setFocusState] = useState<FocusField>(ride.to && !ride.fromPoint ? 'to' : 'from')
  // Reverse-geocode javobi qaysi maydonga yozilishini kechikkan callback ham bilishi kerak.
  const focusRef = useRef(focus)
  function setFocus(next: FocusField) {
    focusRef.current = next
    setFocusState(next)
  }
  const [from, setFrom] = useState(() => (ride.from && !isCoordLabel(ride.from) ? ride.from : ''))
  const [to, setTo] = useState(() => (ride.to && !isCoordLabel(ride.to) ? ride.to : ''))
  const [fromPt, setFromPt] = useState<GeoPoint | undefined>(ride.fromPoint)
  const [toPt, setToPt] = useState<GeoPoint | undefined>(ride.toPoint)
  const [camCenter, setCamCenter] = useState<LL | null>(
    ride.fromPoint ? toLL(ride.fromPoint) : ride.toPoint ? toLL(ride.toPoint) : null,
  )
  const [locating, setLocating] = useState(!ride.fromPoint)
  const [pinBusy, setPinBusy] = useState(false)
  const [routeRes, setRouteRes] = useState<{
    key: string
    line: LL[]
    meta: { distanceM: number; durationS: number; approx: boolean }
  } | null>(null)
  const [sheetH, setSheetH] = useState(0)
  const near = fromPt ?? toPt ?? DEFAULT_NEAR
  const { query, setQuery, hits, status } = useAddressSearch(near)
  const idlePt = useRef<GeoPoint | null>(fromPt ?? toPt ?? null)
  const reverseSeq = useRef(0)
  const skipIdle = useRef(0)
  const gpsPt = useRef<GeoPoint | null>(null)
  const reverseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tabPad = inDash ? 84 : Math.max(insets.bottom, 12)

  useEffect(() => () => {
    if (reverseTimer.current) clearTimeout(reverseTimer.current)
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        if (ride.fromPoint) {
          setFromPt(ride.fromPoint)
          setCamCenter(toLL(ride.fromPoint))
          idlePt.current = ride.fromPoint
          if (ride.from?.trim() && !isCoordLabel(ride.from)) setFrom(ride.from.trim())
          else {
            const hit = await reverseGeocode(ride.fromPoint)
            if (alive) setFrom(niceAddr(lang, hit?.address))
          }
          return
        }
        setLocating(true)
        const perm = await Location.requestForegroundPermissionsAsync()
        if (!alive || perm.status !== 'granted') return
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
        const point = { lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) }
        if (!alive) return
        gpsPt.current = point
        setFromPt(point)
        idlePt.current = point
        skipIdle.current = Date.now() + 1200
        setCamCenter(toLL(point))
        setFrom(hereLabel(lang))
        const hit = await reverseGeocode(point)
        if (alive) setFrom(niceAddr(lang, hit?.address, hereLabel(lang)))
      } catch {
        /* GPS yo‘q — foydalanuvchi xarita/qidiruv bilan belgilaydi */
      } finally {
        if (alive) setLocating(false)
      }
    })()
    return () => { alive = false }
  }, [])

  function onIdleCenter(ll: LL) {
    if (Date.now() < skipIdle.current) return
    const point = { lat: Number(ll.latitude.toFixed(6)), lng: Number(ll.longitude.toFixed(6)) }
    idlePt.current = point
    const field = focusRef.current
    const atGps = gpsPt.current !== null && haversineM(point, gpsPt.current) < 30
    const fallback = atGps ? hereLabel(lang) : pinLabel(lang)
    // Show loading immediately so the user waits before panning again; request waits for debounce.
    setPinBusy(true)
    if (reverseTimer.current) clearTimeout(reverseTimer.current)
    const seq = ++reverseSeq.current
    reverseTimer.current = setTimeout(() => {
      reverseGeocode(point)
        .then((hit) => {
          if (seq !== reverseSeq.current) return
          const label = niceAddr(lang, hit?.address, fallback)
          if (field === 'from') {
            setFrom(label)
            setFromPt(point)
          } else {
            setTo(label)
            setToPt(point)
          }
        })
        .catch(() => {
          if (seq !== reverseSeq.current) return
          if (field === 'from') {
            setFrom((prev) => (prev.trim() && !isCoordLabel(prev) ? prev : fallback))
            setFromPt(point)
          } else {
            setTo((prev) => (prev.trim() && !isCoordLabel(prev) ? prev : fallback))
            setToPt(point)
          }
        })
        .finally(() => {
          if (seq === reverseSeq.current) setPinBusy(false)
        })
    }, REVERSE_DEBOUNCE_MS)
  }

  const routeKey = fromPt && toPt ? `${fromPt.lat},${fromPt.lng}|${toPt.lat},${toPt.lng}` : ''
  useEffect(() => {
    if (!routeKey) return
    const [a, b] = routeKey.split('|').map((part) => {
      const [lat, lng] = part.split(',').map(Number)
      return { lat, lng }
    })
    const ctrl = new AbortController()
    getRoute(a, b, ctrl.signal)
      .then((route) => {
        setRouteRes({
          key: routeKey,
          line: route.points.map(toLL),
          meta: { distanceM: route.distanceM, durationS: route.durationSec, approx: route.approx },
        })
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || err?.code === 'ERR_CANCELED') return
        setRouteRes(null)
      })
    return () => ctrl.abort()
  }, [routeKey])
  const route = routeKey && routeRes?.key === routeKey ? routeRes : null
  const routeLine = route?.line
  const routeMeta = route?.meta ?? null

  function onType(field: FocusField, text: string) {
    setFocus(field)
    if (field === 'from') {
      setFrom(text)
      setFromPt(undefined)
    } else {
      setTo(text)
      setToPt(undefined)
    }
    setQuery(text)
  }

  function pick(hit: GeoHit) {
    const point = {
      lat: Number(hit.point.lat.toFixed(6)),
      lng: Number(hit.point.lng.toFixed(6)),
    }
    const label = niceAddr(lang, hit.address, pinLabel(lang))
    idlePt.current = point
    // Press handler (not render); the compiler misreads it because pick() is bound inside hits.map().
    // eslint-disable-next-line react-hooks/purity
    skipIdle.current = Date.now() + 900
    setCamCenter(toLL(point))
    setQuery('')
    if (focus === 'from') {
      setFrom(label)
      setFromPt(point)
      setFocus('to')
    } else {
      setTo(label)
      setToPt(point)
    }
  }

  function applyGps(ll: LL) {
    const point = {
      lat: Number(ll.latitude.toFixed(6)),
      lng: Number(ll.longitude.toFixed(6)),
    }
    gpsPt.current = point
    idlePt.current = point
    // Idle reverse GPS fly dan keyin eski pin nuqtasini yozib qo‘ymasligi uchun.
    skipIdle.current = Date.now() + 1200
    setCamCenter(ll)
    setFocus('from')
    setFromPt(point)
    setFrom(hereLabel(lang))
    setPinBusy(true)
    const seq = ++reverseSeq.current
    reverseGeocode(point)
      .then((hit) => {
        if (seq !== reverseSeq.current) return
        setFrom(niceAddr(lang, hit?.address, hereLabel(lang)))
      })
      .catch(() => {
        if (seq !== reverseSeq.current) return
        setFrom(hereLabel(lang))
      })
      .finally(() => {
        if (seq === reverseSeq.current) setPinBusy(false)
      })
  }

  /** Pin ostidagi joydan olib ketish (GPS emas). */
  function pinHere() {
    const point = idlePt.current ?? fromPt
    if (!point) return
    // Agar pin GPS atrofida bo‘lsa — haqiqiy GPS ni qayta o‘qiymiz (eski idle drift bo‘lmasin).
    if (gpsPt.current && haversineM(point, gpsPt.current) < 40) {
      void (async () => {
        try {
          const perm = await Location.requestForegroundPermissionsAsync()
          if (perm.status !== 'granted') return
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
          applyGps({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
          setFocus('to')
        } catch {
          setFromPt(point)
          setPinBusy(true)
          reverseGeocode(point)
            .then((hit) => setFrom(niceAddr(lang, hit?.address, hereLabel(lang))))
            .catch(() => setFrom(hereLabel(lang)))
            .finally(() => setPinBusy(false))
          setFocus('to')
        }
      })()
      return
    }
    setFromPt(point)
    setPinBusy(true)
    reverseGeocode(point)
      .then((hit) => setFrom(niceAddr(lang, hit?.address, pinLabel(lang))))
      .catch(() => setFrom(pinLabel(lang)))
      .finally(() => setPinBusy(false))
    setFocus('to')
  }

  function goTariff() {
    const fPt = fromPt ?? idlePt.current
    if (!fPt || !toPt) return
    const fromLabel = from.trim() && !isCoordLabel(from) ? from.trim() : niceAddr(lang, from)
    const toLabel = to.trim() && !isCoordLabel(to) ? to.trim() : niceAddr(lang, to, pinLabel(lang))
    navigation.navigate('t3', {
      ...ride,
      from: fromLabel,
      to: toLabel,
      fromPoint: fPt,
      toPoint: toPt,
      mode: 'fixed',
      tariff: ride.tariff,
    })
  }

  const canGo = Boolean(fromPt && toPt)
  const mapPad = tabPad + sheetH
  const showHits = query.trim().length >= 2
  const ctaLabel = pinBusy ? s(lang, 'loadingAddress') : canGo ? s(lang, 'callTaxi') : s(lang, 'selectAddress')

  return (
    <Shell map tabs={false}>
      <LiveMap
        bottomInset={mapPad}
        followUser={false}
        showCenterPin
        center={camCenter}
        pickup={focus === 'to' && fromPt ? toLL(fromPt) : null}
        destination={focus === 'from' && toPt ? toLL(toPt) : undefined}
        route={fromPt && toPt ? routeLine : undefined}
        onIdleCenter={onIdleCenter}
        onLocate={applyGps}
      />

      {!inDash ? (
        <MapChrome style={{ position: 'absolute', top: insets.top + 8, left: 16 }}>
          <BackBtn />
        </MapChrome>
      ) : null}

      <MapChrome
        onHeight={setSheetH}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: inDash ? tabPad : 0,
          backgroundColor: p.card,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: inDash ? 10 : Math.max(insets.bottom, 12) + 8,
          elevation: 10,
        }}
      >
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: p.line, marginBottom: 12 }} />

        <View style={{ borderRadius: 16, backgroundColor: p.field, paddingHorizontal: 12, paddingVertical: 4 }}>
          <Pressable
            onPress={() => setFocus('from')}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 10,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: p.line,
            }}
          >
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: focus === 'from' ? p.teal : p.muted }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.muted, fontSize: 11, fontWeight: '600' }}>{s(lang, 'fromPh')}</Text>
              <TextInput
                value={locating && !from ? '' : from}
                onFocus={() => setFocus('from')}
                onChangeText={(t) => onType('from', t)}
                placeholder={locating ? s(lang, 'searchingDots') : s(lang, 'fromHere')}
                placeholderTextColor={p.faint}
                multiline
                numberOfLines={2}
                style={{ color: p.ink, fontSize: 15, fontWeight: '700', padding: 0, marginTop: 2, maxHeight: 44 }}
              />
            </View>
          </Pressable>

          <Pressable
            onPress={() => setFocus('to')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}
          >
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: focus === 'to' ? p.tint : p.muted }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.muted, fontSize: 11, fontWeight: '600' }}>{s(lang, 'toPh')}</Text>
              <TextInput
                value={to}
                onFocus={() => setFocus('to')}
                onChangeText={(t) => onType('to', t)}
                placeholder={s(lang, 'where')}
                placeholderTextColor={p.faint}
                multiline
                numberOfLines={2}
                style={{ color: p.ink, fontSize: 15, fontWeight: '700', padding: 0, marginTop: 2, maxHeight: 44 }}
              />
            </View>
          </Pressable>
        </View>

        <Pressable
          onPress={pinHere}
          style={{
            alignSelf: 'flex-start',
            marginTop: 10,
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: 20,
            backgroundColor: p.field,
            borderWidth: 1,
            borderColor: p.line,
          }}
        >
          <Text style={{ color: p.ink, fontSize: 13, fontWeight: '700' }}>{s(lang, 'fromHere')}</Text>
        </Pressable>

        {routeMeta ? (
          <Text style={{ color: p.tint, fontSize: 13, fontWeight: '700', marginTop: 8 }}>
            {fmtRoute(lang, routeMeta.distanceM, routeMeta.durationS, routeMeta.approx)}
          </Text>
        ) : null}

        {showHits ? (
          <View style={{ marginTop: 8, maxHeight: 168 }}>
            {hits.map((hit, i) => (
              <Pressable
                key={`${hit.address}-${i}`}
                onPress={() => pick(hit)}
                style={{ paddingVertical: 11, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: p.line }}
              >
                <Text numberOfLines={2} style={{ color: p.ink, fontSize: 14, fontWeight: '600' }}>
                  {niceAddr(lang, hit.address, hit.address)}
                </Text>
              </Pressable>
            ))}
            {status === 'loading' ? <Text style={{ color: p.muted, fontSize: 13, paddingVertical: 8 }}>{s(lang, 'searchingDots')}</Text> : null}
            {status === 'error' ? <Text style={{ color: p.danger, fontSize: 13, paddingVertical: 8 }}>{s(lang, 'searchErr')}</Text> : null}
            {status === 'done' && !hits.length ? (
              <Text style={{ color: p.muted, fontSize: 13, paddingVertical: 8 }}>{s(lang, 'noResults')}</Text>
            ) : null}
          </View>
        ) : (
          <Text style={{ color: p.muted, fontSize: 12, marginTop: 10 }}>
            {pinBusy
              ? s(lang, 'loadingAddress')
              : lang === 'RU'
                ? 'Карту сдвиньте или адрес введите — пин туда перейдёт'
                : lang === 'EN'
                  ? 'Move the map or type an address — the pin follows'
                  : 'Xaritani suring yoki manzil yozing — pin o‘sha joyga boradi'}
          </Text>
        )}

        <Pressable
          onPress={goTariff}
          disabled={!canGo || pinBusy}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          style={{
            marginTop: 14,
            height: 52,
            borderRadius: 16,
            backgroundColor: p.teal,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: !canGo || pinBusy ? 0.45 : 1,
          }}
        >
          <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{ctaLabel}</Text>
        </Pressable>
      </MapChrome>
    </Shell>
  )
}

export function PickupScreen() {
  return <AddressMapFlow />
}

export function PinScreen() {
  return <AddressMapFlow />
}

const TARIFF_NAMES: Record<string, string> = {
  standard: 'Standart', comfort: 'Komfort', business: 'Biznes',
  minivan: 'Miniven', minivan_6: 'Miniven 6', minivan_vip: 'Miniven VIP',
  eco: 'Standart', comf: 'Komfort', biz: 'Biznes', test: 'Test tarif',
}

function tariffName(id?: string) {
  if (!id) return 'Standart'
  const canon = TARIFF_ALIASES[id.toLowerCase()] ?? id
  return TARIFF_NAMES[canon] || TARIFF_NAMES[id] || 'Standart'
}

function resolveTariffOption(quote: FareEstimate | null, id: string) {
  if (!quote) return undefined
  const want = TARIFF_ALIASES[id.toLowerCase()] ?? id.toLowerCase()
  return quote.options.find((option) => {
    const key = option.tariff.toLowerCase()
    return (TARIFF_ALIASES[key] ?? key) === want
  })
}

function quoteExpired(quote: FareEstimate) {
  return Date.parse(quote.expiresAt) <= Date.now()
}

function minutes(sec: number) {
  return Math.max(1, Math.round(sec / 60))
}

function etaText(lang: Lang, sec: number) {
  const m = minutes(sec)
  if (lang === 'RU') return `Будет через ${m} мин`
  if (lang === 'EN') return `Arrives in ${m} min`
  if (lang === 'CY') return `${m} дақиқада келади`
  return `${m} daqiqada keladi`
}

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase()
}

function pickupOf(ride: RideParams): PlaceInput | null {
  return ride.fromPoint ? { location: ride.fromPoint, landmark: ride.from?.slice(0, 200) } : null
}

function dropoffOf(ride: RideParams): PlaceInput | null {
  return ride.toPoint ? { location: ride.toPoint, landmark: ride.to?.slice(0, 200) } : null
}

/** Follows the server status: replaces the current ride screen when the order moves on. */
function useFollowOrder(order: Order | undefined, here: RideScreen) {
  const navigation = useNavigation<any>()
  const ride = useRide()
  const lang = usePrefs((st) => st.lang)
  const focused = useIsFocused()
  const status = order?.status
  const orderId = order?.id
  useEffect(() => {
    if (!focused || !status || !orderId) return
    const target = statusToScreen(status)
    if (target === here) return
    if (target === 'ended') {
      const title = status === 'cancelled' ? s(lang, 'cancelled') : status === 'expired' ? s(lang, 'expired') : s(lang, 'ended')
      Alert.alert(title, s(lang, 'endedSub'), [{ text: s(lang, 'ok') }])
      openTab(navigation, 'c1')
      return
    }
    navigation.replace(target, { ...ride, orderId })
  }, [focused, status, orderId])
}

/** Opens the screen of a live taxi order after an app restart (GET /v1/me/state). */
export function useResumeActiveOrder() {
  const navigation = useNavigation<any>()
  const token = useAuthStore((st) => st.token)
  const done = useRef(false)
  useEffect(() => {
    if (!token || done.current) return
    done.current = true
    fetchActiveOrder()
      .then((order) => {
        if (!order) return
        const target = statusToScreen(order.status)
        if (target === 'ended') return
        navigation.navigate(target, {
          orderId: order.id,
          from: order.pickup?.landmark,
          to: order.dropoff?.landmark,
          fromPoint: order.pickup?.location,
          toPoint: order.dropoff?.location,
        } satisfies RideParams)
      })
      // Resume is a convenience; without it the user still sees the order in history.
      .catch(() => undefined)
  }, [token, navigation])
}

function DriverCard({ order, demo }: { order?: Order; demo: boolean }) {
  const p = usePaint()
  const lang = usePrefs((st) => st.lang)
  const driver = order?.driver
  const name = driver?.firstName ?? (demo ? 'Sardor' : s(lang, 'driver'))
  const rating = driver?.rating ?? (demo ? 4.9 : null)
  const vehicle = driver?.vehicle
  const car = vehicle ? [vehicle.model, vehicle.color].filter(Boolean).join(' · ') : demo ? 'Chevrolet Cobalt · oq' : ''
  const plate = vehicle?.plate ?? (demo ? '01 A 777 BA' : '')
  return (
    <View style={{ marginTop: 14, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.onTeal, fontWeight: '700' }}>{initials(name)}</Text>
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{rating ? `${name} · ${rating.toFixed(1)}` : name}</Text>
        {car ? <Text style={{ color: p.muted, marginTop: 2 }}>{car}</Text> : null}
        {plate ? <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{plate}</Text> : null}
      </View>
    </View>
  )
}

function OrderLoadError({ onRetry }: { onRetry: () => void }) {
  const lang = usePrefs((st) => st.lang)
  return (
    <Shell>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <StateCard icon="🚕" tone="error" title={s(lang, 'loadFailed')} actionLabel={s(lang, 'tryAgain')} onAction={onRetry} />
      </View>
    </Shell>
  )
}

function classDisplayName(item: RideClassEstimate, lang: Lang) {
  if (lang === 'RU') return item.name.ru || item.name.uz || item.rideClass
  if (lang === 'EN') return item.name.en || item.name.uz || item.rideClass
  return item.name.uz || item.name.ru || item.rideClass
}

export function TariffScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const devSession = isDevSession(useAuthStore((st) => st.token))
  const [tariff, setTariff] = useState<string>(ride.tariff ?? '')
  const [note, setNote] = useState(ride.note || '')
  const [retry, setRetry] = useState(0)
  const [fare, setFare] = useState<{
    key: string
    classes: FareClassesResult | null
    legacy: FareEstimate | null
    serviceType?: string
    error: string
  } | null>(null)
  const fareKey = ride.fromPoint && ride.toPoint
    ? `${ride.fromPoint.lat},${ride.fromPoint.lng}|${ride.toPoint.lat},${ride.toPoint.lng}|${retry}`
    : ''
  const current = fareKey && fare?.key === fareKey ? fare : null
  const classes = current?.classes ?? null
  const quote = current?.legacy ?? null
  const loading = Boolean(fareKey) && !current

  useEffect(() => {
    const pickup = pickupOf(ride)
    const dropoff = dropoffOf(ride)
    if (!fareKey || !pickup || !dropoff) return
    let alive = true
    ;(async () => {
      try {
        const serviceType = ride.serviceType ?? (await getTaxiServiceCode(pickup.location))
        if (!serviceType) {
          if (alive) setFare({ key: fareKey, classes: null, legacy: null, error: s(lang, 'noService') })
          return
        }
        // Phase-7: klasslar bitta so‘rovda; eski estimate — fallback.
        try {
          const next = await estimateFareClasses({ serviceType, pickup, dropoff })
          if (alive) setFare({ key: fareKey, classes: next, legacy: null, serviceType, error: '' })
          return
        } catch {
          const legacy = await estimateFare({ serviceType, pickup, dropoff })
          if (alive) setFare({ key: fareKey, classes: null, legacy, serviceType, error: '' })
        }
      } catch (err) {
        if (alive) setFare({ key: fareKey, classes: null, legacy: null, error: apiError(err) })
      }
    })()
    return () => { alive = false }
  }, [fareKey])

  const rows = !loading && fareKey
    ? classes
      ? classes.classes.map((item) => ({
          id: item.rideClass,
          name: classDisplayName(item, lang),
          price: som(item.price.amount),
          amount: item.price.amount,
          eta: minutes(item.durationSec),
          seats: 4,
          mocked: false,
          quoteId: item.quoteId,
          expiresAt: item.expiresAt,
          surgeBp: item.surgeCoefficientBp,
        }))
      : TARIFFS.map((item) => {
          const option = resolveTariffOption(quote, item.id)
          if (option) {
            return {
              id: item.id,
              name: item.name,
              price: som(option.price.amount),
              amount: option.price.amount,
              eta: option.etaToPickupSec ? minutes(option.etaToPickupSec) : item.etaMin,
              seats: item.seats,
              mocked: false,
              quoteId: quote?.quoteId,
              expiresAt: quote?.expiresAt,
              surgeBp: undefined as number | undefined,
            }
          }
          const baseAmount = quote?.options[0]?.price.amount
          const amount = baseAmount
            ? Math.max(item.mockAmount, Math.round((baseAmount * item.mockAmount) / TARIFFS[0].mockAmount / 100) * 100)
            : item.mockAmount
          return {
            id: item.id,
            name: item.name,
            price: `~ ${som(amount)}`,
            amount,
            eta: item.etaMin,
            seats: item.seats,
            mocked: true,
            quoteId: undefined as string | undefined,
            expiresAt: undefined as string | undefined,
            surgeBp: undefined as number | undefined,
          }
        })
    : []
  const picked = rows.find((row) => row.id === tariff) ?? rows[0]
  const routeMeta = classes?.route ?? quote?.route
  const metaText = loading
    ? s(lang, 'calcPrice')
    : routeMeta
    ? fmtRoute(lang, routeMeta.distanceM, routeMeta.durationSec, Boolean(routeMeta.approx))
    : !loading && fareKey
    ? s(lang, 'noPrice')
    : null
  const usingMockOnly = Boolean(picked?.mocked && !picked.quoteId)

  function order() {
    if (!picked) return
    if (picked.expiresAt && Date.parse(picked.expiresAt) <= Date.now()) {
      setRetry((value) => value + 1)
      return
    }
    if (!picked.quoteId && !devSession) {
      setRetry((value) => value + 1)
      return
    }
    navigation.navigate('t4', {
      ...ride,
      tariff: picked.id,
      note,
      serviceType: current?.serviceType ?? ride.serviceType,
      quoteId: picked.quoteId,
      priceAmount: picked.amount,
    } satisfies RideParams)
  }

  return (
    <Shell>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
        <BackBtn />
        <Text style={{ color: p.muted, fontSize: 13, marginTop: 16 }}>{metaText ?? ' '}</Text>
        <Text numberOfLines={2} style={{ color: p.ink, fontSize: 16, fontWeight: '700', marginTop: 4 }}>{ride.from}</Text>
        <Text numberOfLines={2} style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{ride.to}</Text>
        {current?.error && !classes && !quote ? (
          <View style={{ marginTop: 14, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'noPrice')}</Text>
            <Text style={{ color: p.muted, marginTop: 4 }}>{current.error}</Text>
            <Pressable onPress={() => setRetry((value) => value + 1)} style={{ marginTop: 10, height: 44, borderRadius: 12, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'retryPrice')}</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={{ marginTop: 14, gap: 10 }}>
          {loading ? (
            <View style={{ backgroundColor: p.card, borderRadius: 16, padding: 16, minHeight: 88, justifyContent: 'center' }}>
              <Text style={{ color: p.muted, fontWeight: '600' }}>{s(lang, 'calcPrice')}</Text>
            </View>
          ) : null}
          {rows.map((row) => {
            const on = picked?.id === row.id
            return (
              <Pressable
                key={row.id}
                onPress={() => setTariff(row.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={{
                  backgroundColor: p.card,
                  borderRadius: 16,
                  paddingVertical: 12,
                  paddingHorizontal: 14,
                  borderWidth: on ? 1.5 : StyleSheet.hairlineWidth,
                  borderColor: on ? p.teal : p.line,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 76,
                }}
              >
                <Image source={tariffImage(row.id)} resizeMode="contain" style={{ width: 72, height: 44 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{row.name}</Text>
                  <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>
                    {row.eta} {s(lang, 'min')}
                    {row.surgeBp && row.surgeBp > 10000
                      ? ` · ×${(row.surgeBp / 10000).toFixed(1)}`
                      : ''}
                  </Text>
                </View>
                <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{row.price}</Text>
              </Pressable>
            )
          })}
        </View>
        <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14, flexDirection: 'row' }}>
          <Text style={{ flex: 1, color: p.ink, fontWeight: '700' }}>{s(lang, 'cash')}</Text>
          <Text style={{ color: p.muted }}>{s(lang, 'now')}</Text>
        </View>
        <TextInput value={note} onChangeText={setNote} maxLength={500} placeholder={s(lang, 'note')} placeholderTextColor={p.faint} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} />
        <View style={{ marginTop: 16 }}>
          <Primary
            label={picked ? `${s(lang, 'callTaxi')} · ${picked.price}` : loading ? s(lang, 'calcPrice') : s(lang, 'callTaxi')}
            disabled={!ride.to || loading || !picked || (usingMockOnly && !devSession)}
            onPress={order}
          />
        </View>
      </ScrollView>
    </Shell>
  )
}

export function SearchScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const online = useOnline()
  const ride = useRide()
  const [dots, setDots] = useState('')
  // One key per user action; network/5xx/429 retries reuse it so the server never creates two orders.
  const [idemKey, setIdemKey] = useState(() => newId())
  const [attempt, setAttempt] = useState(0)
  const [failure, setFailure] = useState<{ attempt: number; error: ApiError } | null>(null)
  const sentFor = useRef(-1)
  const alive = useRef(true)
  const orderId = ride.orderId
  const order = useOrder(orderId)
  useFollowOrder(order.data, 't4')

  useEffect(() => {
    const tick = setInterval(() => setDots((value) => (value.length >= 3 ? '' : `${value}.`)), 400)
    return () => {
      clearInterval(tick)
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (orderId || !online || sentFor.current === attempt) return
    if (!ride.quoteId) {
      if (!isDevSession(useAuthStore.getState().token)) return
      const timer = setTimeout(() => navigation.replace('t5', ride), 3200)
      return () => clearTimeout(timer)
    }
    const pickup = pickupOf(ride)
    const dropoff = dropoffOf(ride)
    if (!pickup || !dropoff) return
    sentFor.current = attempt
    createOrder(
      { quoteId: ride.quoteId, tariff: ride.tariff ?? 'standard', pickup, dropoff, payment: { method: 'cash', payer: 'passenger' }, comment: ride.note || undefined },
      idemKey,
    )
      .then((created) => {
        if (!alive.current) return
        putOrder(created)
        navigation.setParams({ orderId: created.id })
      })
      .catch((err: unknown) => {
        if (!alive.current) return
        const error = toApiError(err)
        if (error.code === 'ACTIVE_ORDER_EXISTS') {
          fetchActiveOrder()
            .then((active) => {
              if (active && alive.current) navigation.setParams({ orderId: active.id })
              else if (alive.current) setFailure({ attempt, error })
            })
            .catch(() => alive.current && setFailure({ attempt, error }))
          return
        }
        setFailure({ attempt, error })
      })
  }, [navigation, ride, online, attempt, orderId, idemKey])

  const failed = !orderId && failure?.attempt === attempt ? failure.error : null
  const errorText = !online && !orderId ? s(lang, 'noNet') : failed?.message ?? ''

  function retry() {
    if (failed && !failed.retryable) setIdemKey(newId())
    setAttempt((value) => value + 1)
  }

  if (orderId && order.isError && !order.data) return <OrderLoadError onRetry={() => order.refetch()} />

  if (errorText) {
    const requote = failed?.code === 'QUOTE_EXPIRED'
    return (
      <Shell>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <StateCard
            icon="🚕"
            tone="error"
            title={s(lang, 'orderFailed')}
            body={errorText}
            actionLabel={requote ? s(lang, 'retryPrice') : s(lang, 'tryAgain')}
            onAction={requote ? () => navigation.goBack() : retry}
          />
          <View style={{ paddingHorizontal: 20, marginTop: 4 }}>
            <Pressable onPress={() => openTab(navigation, 'c1')} style={{ height: 50, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'cancel')}</Text>
            </Pressable>
          </View>
        </View>
      </Shell>
    )
  }

  const price = order.data?.fare?.quoted.amount ?? ride.priceAmount
  return (
    <Shell>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 12 }}>{s(lang, 'searching')}{dots}</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, marginTop: 8 }}>{s(lang, 'sentToDrivers')}</Text>
        <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{tariffName(ride.tariff)} · {s(lang, 'cash')}</Text>
          <Text style={{ color: p.muted, marginTop: 4 }}>{ride.to}</Text>
          {price !== undefined ? <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>{som(price)}</Text> : null}
        </View>
        <View style={{ marginTop: 16 }}>
          <Pressable
            disabled={!orderId && Boolean(ride.quoteId)}
            onPress={() => navigation.navigate('t9', ride)}
            style={{ height: 54, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center', opacity: !orderId && ride.quoteId ? 0.5 : 1 }}
          >
            <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'cancel')}</Text>
          </Pressable>
        </View>
      </View>
    </Shell>
  )
}

export function FoundScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const demo = !ride.orderId
  const order = useOrder(ride.orderId)
  useFollowOrder(order.data, 't5')
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }, [])
  if (!demo && order.isError && !order.data) return <OrderLoadError onRetry={() => order.refetch()} />
  const driver = order.data?.driver
  const title = driver?.etaSec ? etaText(lang, driver.etaSec) : demo ? s(lang, 'eta') : s(lang, 'onWay')
  async function shareTrip() {
    const plate = driver?.vehicle?.plate ? `. ${driver.vehicle.plate}` : ''
    await Share.share({ message: `${ride.from || ''} → ${ride.to || ''}${plate}` })
  }
  const actions: [string, () => void][] = demo
    ? [
        [s(lang, 'call'), () => Linking.openURL('tel:+998901112233')],
        [s(lang, 'message'), () => setOpen(true)],
        [s(lang, 'share'), shareTrip],
      ]
    : [[s(lang, 'share'), shareTrip]]
  return (
    <Shell>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: p.muted, marginTop: 6 }}>{tariffName(ride.tariff)}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 2 }}>{ride.from}{ride.landmark ? ` — ${ride.landmark}` : ''}</Text>
        <DriverCard order={order.data} demo={demo} />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          {actions.map(([label, onPress]) => (
            <Pressable key={label} onPress={onPress} accessibilityRole="button" style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.ink, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {open ? (
          <View style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
            <TextInput value={text} onChangeText={setText} placeholder={s(lang, 'write')} placeholderTextColor={p.faint} style={{ color: p.ink, fontSize: 15, height: 40 }} />
            <Pressable
              onPress={() => {
                if (!text.trim()) return
                setSent(true)
                setText('')
              }}
              style={{ marginTop: 8, height: 40, borderRadius: 12, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: p.onTeal, fontWeight: '700' }}>{sent ? s(lang, 'sent') : s(lang, 'send')}</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={{ marginTop: 16, gap: 8 }}>
          {demo ? <Primary label={s(lang, 'here')} onPress={() => navigation.navigate('t6', ride)} /> : null}
          <Pressable onPress={() => navigation.navigate('t9', ride)} style={{ height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'cancel')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Shell>
  )
}

const FREE_WAIT_SEC = 180

export function ArrivedScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const demo = !ride.orderId
  const order = useOrder(ride.orderId)
  useFollowOrder(order.data, 't6')
  const [openedAt] = useState(() => Date.now())
  const [now, setNow] = useState(openedAt)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!demo && order.isError && !order.data) return <OrderLoadError onRetry={() => order.refetch()} />
  const since = order.data?.statusChangedAt ? Date.parse(order.data.statusChangedAt) : openedAt
  const left = Math.max(0, FREE_WAIT_SEC - Math.floor((now - (Number.isFinite(since) ? since : openedAt)) / 1000))
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
  return (
    <Shell>
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700' }}>{s(lang, 'arrived')}</Text>
        <Text style={{ color: p.ink, fontSize: 40, fontWeight: '700', marginTop: 8 }}>{clock}</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, marginTop: 6 }}>{s(lang, 'wait')}</Text>
        <DriverCard order={order.data} demo={demo} />
        <View style={{ marginTop: 16, gap: 8 }}>
          {demo ? <Primary label={s(lang, 'coming')} onPress={() => navigation.navigate('t7', ride)} /> : null}
          {!demo ? (
            <Pressable onPress={() => navigation.navigate('t9', ride)} style={{ height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.danger, fontWeight: '700' }}>{s(lang, 'cancel')}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Shell>
  )
}

// Dev demo without coordinates: Yangiyer points so the map has something to animate.
const DEMO_FROM: GeoPoint = { lat: 40.27451, lng: 68.82213 }
const DEMO_TO: GeoPoint = { lat: 40.26102, lng: 68.80977 }

export function RidingScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const demo = !ride.orderId
  const order = useOrder(ride.orderId)
  useFollowOrder(order.data, 't7')
  const [stopped, setStopped] = useState(false)
  const [sheetH, setSheetH] = useState(0)
  const from = ride.fromPoint ?? order.data?.pickup?.location ?? (demo ? DEMO_FROM : undefined)
  const to = ride.toPoint ?? order.data?.dropoff?.location ?? (demo ? DEMO_TO : undefined)
  // Simulated car only in the dev demo; a real order shows the position the server reports.
  const track = useDriverLocation(from, to, { active: demo })
  const position = order.data?.driver?.position
  const car = demo ? track.car : position ? { latitude: position.lat, longitude: position.lng } : null
  const heading = demo ? track.heading : position?.hdg ?? 0
  const etaSec = demo ? track.etaSec : order.data?.driver?.etaSec ?? null
  const price = order.data?.fare?.quoted.amount ?? ride.priceAmount
  function sos() {
    Alert.alert('SOS', s(lang, 'sosAsk'), [
      { text: s(lang, 'no'), style: 'cancel' },
      { text: '112', onPress: () => Linking.openURL('tel:112') },
    ])
  }
  return (
    <Shell map>
      <LiveMap
        bottomInset={84 + sheetH}
        followUser={false}
        route={track.route}
        car={car}
        carHeading={heading}
        destination={to ? { latitude: to.lat, longitude: to.lng } : undefined}
      />
      <MapChrome onHeight={setSheetH} style={{ position: 'absolute', left: 16, right: 16, bottom: 84, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
        <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700' }}>{etaSec ? `${minutes(etaSec)} ${s(lang, 'min')} ${s(lang, 'arriveAt')}` : sh(lang, 'meterOn')}</Text>
        <Text style={{ color: p.muted, marginTop: 4 }}>{demo ? `${ride.to} · ${(track.distanceM / 1000).toFixed(1)} km` : ride.to}</Text>
        <Text style={{ color: p.ink, fontWeight: '700', marginTop: 8 }}>
          {tariffName(ride.tariff)} · {s(lang, 'cash')}{price !== undefined ? ` · ${som(price)}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Pressable onPress={() => Share.share({ message: `${ride.from || ''} → ${ride.to || ''}` })} style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontWeight: '700', fontSize: 12 }}>{s(lang, 'shareTrip')}</Text>
          </Pressable>
          {demo ? (
            <Pressable onPress={() => setStopped(true)} style={{ flex: 1, height: 44, borderRadius: 12, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.ink, fontWeight: '700', fontSize: 12 }}>{stopped ? s(lang, 'stopped') : s(lang, 'stop')}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={sos} accessibilityRole="button" accessibilityLabel="SOS 112" style={{ width: 64, height: 44, borderRadius: 12, backgroundColor: p.danger, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>SOS</Text>
          </Pressable>
        </View>
        {demo ? (
          <View style={{ marginTop: 12 }}>
            <Primary label={s(lang, 'done')} onPress={() => navigation.navigate('t8', ride)} />
          </View>
        ) : null}
      </MapChrome>
    </Shell>
  )
}

export function RateScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const order = ride.orderId ? cachedOrder(ride.orderId) : undefined
  const [stars, setStars] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [tip, setTip] = useState<string>(s(lang, 'tipNone'))
  const [comment, setComment] = useState('')
  const tips = [s(lang, 'tipNone'), '2 000', '5 000', '10 000']
  const driver = order?.driver
  const amount = order?.fare?.final?.amount ?? order?.fare?.quoted.amount ?? ride.priceAmount
  const summary = ride.orderId
    ? [driver?.firstName, driver?.vehicle?.model, amount !== undefined ? som(amount) : undefined].filter(Boolean).join(' · ')
    : s(lang, 'tripSum')
  const name = driver?.firstName ?? (ride.orderId ? s(lang, 'driver') : 'Sardor')
  return (
    <Shell>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 8 }}>
          <Text style={{ color: p.onTeal, fontWeight: '700', fontSize: 18 }}>{initials(name)}</Text>
        </View>
        <Text style={{ color: p.ink, fontSize: 24, fontWeight: '700', textAlign: 'center', marginTop: 14 }}>{s(lang, 'rate')}</Text>
        {summary ? <Text style={{ color: p.muted, textAlign: 'center', marginTop: 6 }}>{summary}</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 12 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setStars(n)} accessibilityRole="button" accessibilityLabel={`${n}`} hitSlop={6}>
              <Text style={{ fontSize: 32, color: n <= stars ? '#F5C400' : p.track }}>★</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          {say[lang].tags.map((tag) => {
            const on = tags.includes(tag)
            return (
              <Pressable key={tag} onPress={() => setTags((list) => (on ? list.filter((item) => item !== tag) : [...list, tag]))} style={{ height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, justifyContent: 'center' }}>
                <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{tag}</Text>
              </Pressable>
            )
          })}
        </View>
        <Text style={{ color: p.muted, fontWeight: '700', marginTop: 16 }}>{s(lang, 'tip')}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {tips.map((item) => {
            const on = tip === item
            return (
              <Pressable key={item} onPress={() => setTip(item)} style={{ flex: 1, height: 40, borderRadius: 12, backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: on ? p.tealDeep : p.ink, fontWeight: '700' }}>{item}</Text>
              </Pressable>
            )
          })}
        </View>
        <TextInput value={comment} onChangeText={setComment} placeholder={s(lang, 'comment')} placeholderTextColor={p.faint} style={{ marginTop: 12, backgroundColor: p.card, borderRadius: 16, color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} />
        <View style={{ marginTop: 16 }}>
          <Primary label={s(lang, 'send')} disabled={stars === 0} onPress={() => openTab(navigation, 'c1')} />
        </View>
      </ScrollView>
    </Shell>
  )
}

// UI reasons (same order as say[lang].reasons) → contract CancelReason.
const CANCEL_REASONS: CancelReason[] = ['long_wait', 'changed_plans', 'other', 'other', 'other']

export function CancelScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((st) => st.lang)
  const ride = useRide()
  const orderId = ride.orderId
  const order = useOrder(orderId)
  const [reason, setReason] = useState(0)
  const [other, setOther] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Same id for a retried tap; a new one after a final answer (contract clientActionId).
  const [actionId, setActionId] = useState(() => newId())
  const last = reason === say[lang].reasons.length - 1

  async function confirmCancel() {
    if (!orderId) {
      openTab(navigation, 'c1')
      return
    }
    const version = order.data?.version ?? cachedOrder(orderId)?.version
    if (version === undefined || busy) return
    setBusy(true)
    setError('')
    try {
      const done = await cancelOrder({ orderId, reason: CANCEL_REASONS[reason] ?? 'other', expectedVersion: version, clientActionId: actionId })
      putOrder(done)
      openTab(navigation, 'c1')
    } catch (err) {
      const apiErr = toApiError(err)
      if (!apiErr.retryable) setActionId(newId())
      if (apiErr.code === 'VERSION_CONFLICT') await order.refetch()
      setError(apiErr.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell tabs={false}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}>
        <BackBtn />
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 16 }}>{s(lang, 'why')}</Text>
        <Text style={{ color: p.muted, marginTop: 6 }}>{s(lang, 'whySub')}</Text>
        <View style={{ marginTop: 14 }}>
          {say[lang].reasons.map((item, index) => {
            const on = reason === index
            return (
              <Pressable key={item} onPress={() => setReason(index)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ minHeight: 52, borderRadius: 14, backgroundColor: p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, paddingHorizontal: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: p.ink, fontWeight: '700' }}>{item}</Text>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: on ? p.tint : p.track, backgroundColor: on ? p.teal : p.card }} />
              </Pressable>
            )
          })}
        </View>
        {last ? <TextInput value={other} onChangeText={setOther} maxLength={300} placeholder={s(lang, 'other')} placeholderTextColor={p.faint} style={{ backgroundColor: p.card, borderRadius: 16, color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }} /> : null}
        {!orderId ? <Text style={{ color: p.muted, fontSize: 13, marginTop: 8 }}>{s(lang, 'free')}</Text> : null}
        {error ? <Text style={{ color: p.danger, fontSize: 13, marginTop: 8 }}>{error}</Text> : null}
        <View style={{ marginTop: 16, gap: 8 }}>
          <Primary label={busy ? s(lang, 'cancelling') : s(lang, 'cancelTrip')} disabled={busy || (last && !other.trim())} onPress={confirmCancel} />
          <Pressable onPress={() => navigation.goBack()} style={{ height: 48, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{s(lang, 'back')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Shell>
  )
}
