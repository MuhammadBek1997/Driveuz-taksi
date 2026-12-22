import Foundation

enum Lang: Int, CaseIterable, Identifiable {
    case uz, cy, ru, en
    var id: Int { rawValue }
    var label: String {
        switch self {
        case .uz: return "UZ"
        case .cy: return "CY"
        case .ru: return "RU"
        case .en: return "EN"
        }
    }
}

private let text: [String: [String]] = [
    "joinTitle": ["Haydovchi bo'lish", "Ҳайдовчи бўлиш", "Стать водителем", "Become a driver"],
    "step": ["2-qadam · 4 dan", "2-қадам · 4 дан", "Шаг 2 из 4", "Step 2 of 4"],
    "servicesQ": ["Qaysi xizmatda ishlaysiz?", "Қайси хизматда ишлайсиз?", "В каких услугах работаете?", "Which services will you drive?"],
    "taxi": ["Taksi", "Такси", "Такси", "Taxi"],
    "taxiSub": ["Shahar ichida yo'lovchi tashish", "Шаҳар ичида йўловчи ташиш", "Поездки по городу", "City passenger trips"],
    "peregon": ["Peregon", "Перегон", "Перегон", "Car transfer"],
    "peregonSub": ["Mijoz mashinasini haydash", "Мижоз машинасини ҳайдаш", "Перегон машины клиента", "Drive the client's car"],
    "intercity": ["Shaharlararo", "Шаҳарлараро", "Межгород", "Intercity"],
    "intercitySub": ["Reys e'lon qilish, narx kelishish", "Рейс эълон қилиш, нарх келишиш", "Рейс и согласование цены", "Publish a trip and agree a price"],
    "docs": ["HUJJATLAR", "ҲУЖЖАТЛАР", "ДОКУМЕНТЫ", "DOCUMENTS"],
    "docsHint": ["Yana 1 ta hujjat yuklang. Fayl tarmoqqa ketmaydi.", "Яна 1 та ҳужжат юкланг. Файл тармоққа кетмайди.", "Загрузите ещё 1 документ. Файл никуда не отправляется.", "Upload 1 more document. The file stays on this phone."],
    "continue": ["Davom etish", "Давом этиш", "Продолжить", "Continue"],
    "becomeCourier": ["Kuryer bo'lish", "Курьер бўлиш", "Стать курьером", "Become a courier"],
    "courierTitle": ["Kuryer bo'lish", "Курьер бўлиш", "Стать курьером", "Become a courier"],
    "how": ["Qanday yetkazasiz?", "Қандай етказиб берасиз?", "Как доставляете?", "How do you deliver?"],
    "walk": ["Piyoda", "Пиёда", "Пешком", "On foot"],
    "bike": ["Velosiped", "Велосипед", "Велосипед", "Bicycle"],
    "moto": ["Moto", "Мото", "Мото", "Motorbike"],
    "car": ["Avto", "Авто", "Авто", "Car"],
    "transport": ["TRANSPORT MA'LUMOTI", "ТРАНСПОРТ МАЪЛУМОТИ", "ТРАНСПОРТ", "VEHICLE"],
    "later": ["raqam keyinroq kiritiladi", "рақам кейинроқ киритилади", "номер добавите позже", "the plate comes later"],
    "reviewTitle": ["Tekshiruv", "Текширув", "Проверка", "Review"],
    "checking": ["Hujjatlar tekshirilmoqda", "Ҳужжатлар текширилмоқда", "Документы проверяются", "Documents are being reviewed"],
    "checkingHint": ["Operator bilan bog'lanish hozir chaqiruv ochmaydi.", "Оператор билан боғланиш ҳозир чақирув очмайди.", "Связь с оператором пока не открывает звонок.", "Contacting an operator does not place a call yet."],
    "licenseOk": ["Haydovchilik guvohnomasi · qabul qilindi", "Ҳайдовчилик гувоҳномаси · қабул қилинди", "Водительское удостоверение · принято", "Driving licence · accepted"],
    "goOnline": ["Liniyaga chiqish", "Линияга чиқиш", "Выйти на линию", "Go online"],
    "online": ["Liniyadasiz", "Линиядасиз", "Вы на линии", "You are online"],
    "waiting": ["SA · Buyurtmalar kutilmoqda…", "СА · Буюртмалар кутилмоқда…", "SA · Ждём заказы…", "SA · Waiting for orders…"],
    "today": ["Bugun", "Бугун", "Сегодня", "Today"],
    "trips": ["Safarlar", "Сафарлар", "Поездки", "Trips"],
    "rating": ["Reyting", "Рейтинг", "Рейтинг", "Rating"],
    "logout": ["Chiqish", "Чиқиш", "Выйти", "Log out"],
    "night": ["Tun", "Тун", "Ночь", "Night"],
    "day": ["Kun", "Кун", "День", "Day"],
    "newOrder": ["Yangi buyurtma", "Янги буюртма", "Новый заказ", "New order"],
    "seconds": ["10 soniya", "10 сония", "10 секунд", "10 seconds"],
    "earnings": ["Daromad", "Даромад", "Доход", "Earnings"],
    "newRide": ["Shaharlararo reys", "Шаҳарлараро рейс", "Межгородний рейс", "Intercity trip"],
    "courier": ["Kuryer", "Курьер", "Курьер", "Courier"],
    "storeOrders": ["Do'kon buyurtmalari", "Дўкон буюртмалари", "Заказы магазинов", "Store orders"],
    "cargoAsk": ["Yuk so'rovi", "Юк сўрови", "Запрос груза", "Cargo request"],
    "accept": ["Qabul qilish", "Қабул қилиш", "Принять", "Accept"],
    "decline": ["Rad", "Рад", "Отклонить", "Decline"],
    "comfort": ["Komfort · Karta · 6.4 km · ~22 daqiqa", "Комфорт · Карта · 6.4 км · ~22 дақиқа", "Комфорт · Карта · 6.4 км · ~22 мин", "Comfort · Card · 6.4 km · ~22 min"],
    "sum": ["so'm", "сўм", "сум", "so'm"],
    "pickupMeta": ["Olib ketish · 1.2 km · 3 daq", "Олиб кетиш · 1.2 км · 3 дақ", "Посадка · 1.2 км · 3 мин", "Pickup · 1.2 km · 3 min"],
    "pickupAddr": ["Mustaqillik ko'chasi, 15", "Мустақиллик кўчаси, 15", "улица Мустакиллик, 15", "Mustaqillik street, 15"],
    "dropMeta": ["Manzil · 19 daq", "Манзил · 19 дақ", "Куда · 19 мин", "Drop-off · 19 min"],
    "mall": ["Toshkent City Mall", "Тошкент City Mall", "Toshkent City Mall", "Toshkent City Mall"],
    "toClient": ["Mijozga yo'l", "Мижозга йўл", "К клиенту", "To the client"],
    "arrived": ["Yetib keldim", "Етиб келдим", "Я на месте", "I'm here"],
    "leftTurn": ["Amir Temur ko'chasiga chapga", "Амир Темур кўчасига чапга", "Налево на улицу Амира Темура", "Turn left onto Amir Temur"],
    "client": ["Eldor · 3 daqiqa", "Элдор · 3 дақиқа", "Элдор · 3 минуты", "Eldor · 3 minutes"],
    "entrance": ["Mustaqillik 15, 2-podyezd", "Мустақиллик 15, 2-подъезд", "Мустакиллик 15, 2 подъезд", "Mustaqillik 15, entrance 2"],
    "onTrip": ["Safarda", "Сафарда", "В поездке", "On trip"],
    "tripMeta": ["5.3 km · 13 daqiqa · Komfort", "5.3 км · 13 дақиқа · Комфорт", "5.3 км · 13 мин · Комфорт", "5.3 km · 13 min · Comfort"],
    "finish": ["Yakunlash", "Якунлаш", "Завершить", "Finish"],
    "call": ["Qo'ng'iroq", "Қўнғироқ", "Звонок", "Call"],
    "stop": ["To'xtash", "Тўхташ", "Пауза", "Pause"],
    "resume": ["Davom", "Давом", "Дальше", "Resume"],
    "paused": ["Safar to'xtatildi", "Сафар тўхтатилди", "Поездка на паузе", "Trip is paused"],
    "tripDone": ["Safar yakunlandi", "Сафар якунланди", "Поездка завершена", "Trip finished"],
    "collectCash": ["Mijozdan naqd oling", "Мижоздан нақд олинг", "Возьмите наличные у клиента", "Collect cash from the client"],
    "rate": ["Mijozni baholang", "Мижозни баҳоланг", "Оцените клиента", "Rate the client"],
    "cashGot": ["Naqd pul olindi", "Нақд пул олинди", "Наличные получены", "Cash received"],
    "tripsAvg": ["12 ta safar · o'rtacha 23 800", "12 та сафар · ўртача 23 800", "12 поездок · среднее 23 800", "12 trips · average 23 800"],
    "rideTitle": ["Yangi reys", "Янги рейс", "Новый рейс", "New trip"],
    "from": ["Qayerdan", "Қаердан", "Откуда", "From"],
    "to": ["Qayerga", "Қаерга", "Куда", "To"],
    "price": ["Narx", "Нарх", "Цена", "Price"],
    "publish": ["Reysni e'lon qilish", "Рейсни эълон қилиш", "Опубликовать рейс", "Publish trip"],
    "bidsTitle": ["Takliflar", "Таклифлар", "Предложения", "Offers"],
    "bid1": ["Dilshod · 80 000", "Дилшод · 80 000", "Дилшод · 80 000", "Dilshod · 80 000"],
    "bid1sub": ["1 o'rin · ertaga 08:30", "1 ўрин · эртага 08:30", "1 место · завтра 08:30", "1 seat · tomorrow 08:30"],
    "bid2": ["Malika · 70 000", "Малика · 70 000", "Малика · 70 000", "Malika · 70 000"],
    "bid2sub": ["2 o'rin · javob kutilmoqda", "2 ўрин · жавоб кутилмоқда", "2 места · ждём ответ", "2 seats · waiting for a reply"],
    "courierOnline": ["Moto · Liniyada", "Мото · Линияда", "Мото · На линии", "Motorbike · Online"],
    "storesNear": ["Yaqinda 6 ta do'kon", "Яқинда 6 та дўкон", "Рядом 6 магазинов", "6 stores nearby"],
    "orders": ["Buyurtma", "Буюртма", "Заказы", "Orders"],
    "bonus": ["Bonus", "Бонус", "Бонус", "Bonus"],
    "achievements": ["Yutuqlar", "Ютуқлар", "Достижения", "Achievements"],
    "pharmacy": ["Dorixona · 3 ta · 3.1 km · ~18 daqiqa", "Дорихона · 3 та · 3.1 км · ~18 дақиқа", "Аптека · 3 шт · 3.1 км · ~18 мин", "Pharmacy · 3 items · 3.1 km · ~18 min"],
    "takeMeta": ["Olish · 0.8 km", "Олиш · 0.8 км", "Забрать · 0.8 км", "Pickup · 0.8 km"],
    "oxy": ["Oxy Pharm · Chilonzor", "Oxy Pharm · Чилонзор", "Oxy Pharm · Чиланзар", "Oxy Pharm · Chilonzor"],
    "giveMeta": ["Yetkazish · 3.2 km", "Етказиш · 3.2 км", "Доставить · 3.2 км", "Drop-off · 3.2 km"],
    "flat": ["Mustaqillik 15, 14-xonadon", "Мустақиллик 15, 14-хонадон", "Мустакиллик 15, кв. 14", "Mustaqillik 15, flat 14"],
    "orderNo": ["Buyurtma #GD-48213", "Буюртма #GD-48213", "Заказ #GD-48213", "Order #GD-48213"],
    "check": ["TEKSHIRING", "ТЕКШИРИНГ", "ПРОВЕРЬТЕ", "CHECK"],
    "taken": ["Olib ketdim", "Олиб кетдим", "Забрал", "Picked up"],
    "para": ["Paracetamol", "Парацетамол", "Парацетамол", "Paracetamol"],
    "vitamin": ["Vitamin C", "Витамин C", "Витамин C", "Vitamin C"],
    "plaster": ["Plastir", "Пластир", "Пластырь", "Plaster"],
    "toCustomer": ["Mijozga yetkazish", "Мижозга етказиш", "Доставка клиенту", "Deliver to the client"],
    "here": ["Yetib keldim", "Етиб келдим", "Я на месте", "I'm here"],
    "leftKm": ["1.1 km · 6 daqiqa", "1.1 км · 6 дақиқа", "1.1 км · 6 мин", "1.1 km · 6 min"],
    "customer": ["Eldor · mijoz", "Элдор · мижоз", "Элдор · клиент", "Eldor · client"],
    "floor": ["2-podyezd, 14-xonadon, 5-qavat", "2-подъезд, 14-хонадон, 5-қават", "2 подъезд, кв. 14, 5 этаж", "Entrance 2, flat 14, floor 5"],
    "paidCard": ["Karta orqali to'langan — naqd olmang", "Карта орқали тўланган — нақд олманг", "Оплачено картой — наличные не берите", "Paid by card — do not collect cash"],
    "handoff": ["Topshirish", "Топшириш", "Передача", "Handover"],
    "askCode": ["Mijozdan kodni so'rang", "Мижоздан кодни сўранг", "Спросите код у клиента", "Ask the client for the code"],
    "codeHint": ["4 xonali kod mijoz ilovasida ko'rsatilgan", "4 хонали код мижоз иловасида кўрсатилган", "4-значный код показан в приложении клиента", "The 4-digit code is in the client app"],
    "code": ["Kod", "Код", "Код", "Code"],
    "codeHelp": ["Mijoz kodni topa olmayaptimi? Qo'ng'iroq qiling", "Мижоз кодни топа олмаяптими? Қўнғироқ қилинг", "Клиент не находит код? Позвоните", "Client can't find the code? Call"],
    "give": ["Topshirish", "Топшириш", "Передать", "Hand over"],
    "badges": ["NISHONLAR", "НИШОНЛАР", "ЗНАЧКИ", "BADGES"],
    "goal5": ["5 ta buyurtma · 2/5", "5 та буюртма · 2/5", "5 заказов · 2/5", "5 orders · 2/5"],
    "firstWeek": ["Birinchi hafta · ochilgan", "Биринчи ҳафта · очилган", "Первая неделя · открыто", "First week · unlocked"],
    "cargoLine": ["Labo · 1 t · Mebel", "Labo · 1 т · Мебел", "Labo · 1 т · Мебель", "Labo · 1 t · Furniture"],
    "cargoMeta": ["0:29 · 18 km · ~45 daqiqa · Yuk ko'taruvchi", "0:29 · 18 км · ~45 дақиқа · Юк кўтарувчи", "0:29 · 18 км · ~45 мин · Грузчик", "0:29 · 18 km · ~45 min · Loader"],
    "load": ["Yuklash", "Юклаш", "Погрузка", "Loading"],
    "unload": ["Tushirish", "Тушириш", "Выгрузка", "Unloading"],
    "loadAddr": ["Chilonzor, Bunyodkor 12", "Чилонзор, Бунёдкор 12", "Чиланзар, Бунёдкор 12", "Chilonzor, Bunyodkor 12"],
    "unloadAddr": ["Sergeli, Yangi Sergeli 4", "Сергели, Янги Сергели 4", "Сергели, Янги Сергели 4", "Sergeli, Yangi Sergeli 4"],
    "leave": ["Yo'lga chiqish", "Йўлга чиқиш", "Выехать", "Start the trip"],
    "wrapped": ["Mebel o'ralgan", "Мебел ўралган", "Мебель упакована", "Furniture is wrapped"],
    "corners": ["Burchaklar himoyalangan", "Бурчаклар ҳимояланган", "Углы защищены", "Corners are protected"],
    "weight": ["Og'irlik 1 tonnagacha", "Оғирлик 1 тоннагача", "Вес до 1 тонны", "Weight up to 1 tonne"],
    "called": ["Qabul qiluvchi bog'landi", "Қабул қилувчи боғланди", "Получатель на связи", "Receiver was contacted"],
    "delivered": ["Yuk topshirildi", "Юк топширилди", "Груз передан", "Cargo delivered"],
    "receiver": ["Qabul qiluvchi: Akmal · 19:30", "Қабул қилувчи: Акмал · 19:30", "Получатель: Акмал · 19:30", "Receiver: Akmal · 19:30"],
    "backToOrders": ["Yangi buyurtmalarga", "Янги буюртмаларга", "К новым заказам", "Back to new orders"],
]

func s(_ lang: Lang, _ key: String) -> String {
    text[key]![lang.rawValue]
}

func moreItems(_ lang: Lang, _ n: Int) -> String {
    switch lang {
    case .uz: return "Yana \(n) ta mahsulotni tekshiring"
    case .cy: return "Яна \(n) та маҳсулотни текширинг"
    case .ru: return "Отметьте ещё \(n)"
    case .en: return n == 1 ? "Check 1 more item" : "Check \(n) more items"
    }
}

func morePoints(_ lang: Lang, _ n: Int) -> String {
    switch lang {
    case .uz: return "Yana \(n) ta bandni belgilang"
    case .cy: return "Яна \(n) та бандни белгиланг"
    case .ru: return "Отметьте ещё \(n) пункта"
    case .en: return "Tick \(n) more"
    }
}
