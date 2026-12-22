# Разбор существующего кода Zoomer: QA-часть (качество и тестируемость)

**Автор:** Sara (QA) · **Дата:** 03.10.2026, 21:05 (Ташкент) · **Что смотрела:** `/workspace/zoomer-code/` (`admin`, `driver`, `passenger`). Оригинал не меняла. Всё, что запускала, запускала на копии `/tmp/zoomer-qa-copy/`: Node 24.21.0 (nvm), `npm ci --ignore-scripts`.
**Не дублирую:** сборка, CI, секреты, `android/`, публичные карт-сервисы, адреса API — у Viki (`existing-code-review-devops.md`, D-1…D-6). Архитектура admin, API и monorepo — у Jarvis (`existing-code-review.md`). Мобильный стек — у Edit (`existing-code-review-mobile.md`, на 21:05 файла ещё нет). Здесь только то, что важно для тестов: что есть, что проходит проверки, что можно тестировать и с чего начать.

## 0. Коротко
- **Тестов нет совсем:** ни одного файла с тестами, ни одного тестового фреймворка, нет `testID`. Покрытие 0.
- **Бэкенда нет.** Приложения в основном работают в мок-режиме: `MOCK_MODE = true` в 5 файлах, заказ, поиск водителя и поездка идут на таймерах. Из **367 кейсов каталога ни один нельзя прогнать** на этом коде: каталог black-box, ему нужен сервер по `contract/` 0.3.0.
- `tsc --noEmit`: driver — 1 ошибка, passenger — 1. Admin lint: 2 ошибки. Admin build проходит.
- `expo-doctor` в обоих мобильных приложениях: **3 из 21 проверки падают**. Не установлен обязательный peer `react-native-worklets` для reanimated (по словам самого expo-doctor, «may crash outside of Expo Go»). 13 пакетов не совпадают с версиями SDK 57, из них 3 расходятся на major-версию.
- Для наших приоритетов (дешёвые Android, плохая сеть) главные риски такие. Нет офлайна и повторов. Нет идемпотентности. Нет WS. Токен живёт только в памяти. Карта — WebView с CDN, и по коду она перезагружается при каждом обновлении координат. Нет фоновой геолокации. Оплата картой в UI, хотя контракт MVP — только `cash`. Нет i18n и русского языка.

## 1. Инвентаризация

| | admin | driver | passenger |
|---|---|---|---|
| Фреймворк | Vite 8.2.1 + React 19.2.8, **JS (не TS)**, Tailwind 4, react-router 7, TanStack Query 5, zustand 5, recharts 2.15 (deprecated) | Expo 57.0.14, RN 0.86.2, React 19.2.3, TS 6.0.3, React Navigation 7, zustand 5 | то же, что driver |
| Пакетный менеджер | npm, `package-lock.json` v3 (совпадает с `package.json`) | то же | то же |
| Объём кода | 7 страниц (269 строк, из них 5 страниц — заглушки «Tez orada...») | 9 экранов (1606 строк) | 19 экранов (2864 строки) |
| `test` | нет | нет | нет |
| `lint` | есть (`eslint .`, ESLint 10) | нет (нет и конфига ESLint) | нет |
| `typecheck` | — (JS) | нет (`tsconfig` strict есть, скрипта нет) | нет |
| `build` | есть (`vite build`) | нет (только `expo run:android`; `eas.json` нет) | нет |
| e2e | нет | нет | нет |
| Hermes / New Arch | — | включены (`android/gradle.properties`) | включены |

## 2. Существующие тесты
| Что искала | Результат |
|---|---|
| `*.test.*`, `*.spec.*`, `__tests__/`, `jest.config*`, `vitest.config*`, `playwright.config*`, `.detoxrc*`, `.maestro/`, `e2e/` | **ничего нет** |
| Тестовые зависимости (jest, vitest, @testing-library, detox, maestro, playwright) | **нет** ни в одном `package.json` |
| `testID` / `accessibilityLabel` / `accessibilityRole` в мобильных экранах | **0**: Maestro сможет искать элементы только по тексту, а тексты будут меняться при локализации |
| CI | нет (Viki, §1) |

Итог: тестов 0, проходить нечему, покрытие 0 %.

## 3. Статическое здоровье

### 3.1 Проверки, которые я запустила (на копии)
| Проверка | admin | driver | passenger |
|---|---|---|---|
| `npm ci` (Node 24.21.0, `--ignore-scripts`) | ок, 230 пакетов | ок, 552 | ок, 552 |
| `tsc --noEmit` | — | **1 ошибка**: `src/screens/main/HomeScreen.tsx:85` TS2769, тип `ref` у `WebView` | **1 ошибка**: `src/navigation/AuthNavigator.tsx:15` TS2322, тип пропсов `ProfileSetupScreen` |
| `tsc --noEmit --noUnusedLocals --noUnusedParameters` (мёртвый код) | — | 3 неиспользуемых имени | 12 неиспользуемых имён |
| Lint | **2 ошибки** `no-unused-vars`: `src/pages/DashboardPage.jsx:1` (`useQuery`), `:4` (`api`) | конфига нет | конфига нет |
| Сборка | `vite build` ок; один чанк 689 КБ (gzip 202 КБ), предупреждение >500 КБ | `expo export --platform android` ок: 1415 модулей, Hermes-бандл **3,4 МБ** | ок: 1440 модулей, **3,5 МБ** |
| `npx expo-doctor` | — | **18/21**: нет peer `react-native-worklets`; app.json не синхронизируется с `android/` (не-CNG); 13 пакетов не совпадают с SDK 57 | то же самое |
| Нативная сборка APK (Gradle) | — | не запускала: на box нет Android SDK | не запускала |
| `any` в мобильном коде | — | всего 41 вхождение `: any` / `<any>` / `as any` в `driver/src` + `passenger/src` (навигация и `route.params` не типизированы) | |

Расхождения major-версий по expo-doctor (одинаковые в обоих приложениях): `@react-native-async-storage/async-storage` 3.1.1 при ожидаемой 2.2.0, `react-native-gesture-handler` 3.2.1 при ~2.32.0, `react-native-webview` 14.0.1 при 13.16.1. Это риск нативных падений, который проверяется только на реальном APK.

### 3.2 Мёртвый код и неиспользуемые зависимости
- **passenger:** `src/screens/main/SearchScreen.tsx` нет ни в одном навигаторе. `src/hooks/useLocation.ts` нигде не импортируется, поэтому **пассажирское приложение вообще не берёт геопозицию**: карта открывается на захардкоженных координатах Ташкента (`MapPickerScreen.tsx:13`).
- **driver:** экран `Order` зарегистрирован (`MainNavigator.tsx:14`), но на него никто не переходит: `HomeScreen` ведёт сразу в `Trip`, поэтому 30-секундный таймер предложения (`OrderScreen.tsx:11–25`) недостижим.
- **Захардкоженные координаты Ташкента** (41.29…, 69.24…): 10 мест в `.tsx`, а не Янгиер или Хаваст.
- **Зависимости, которые не импортируются нигде в коде.** driver и passenger: `react-native-maps` (нативный модуль, в манифесте заглушка ключа Google), `react-native-reanimated` (нативный), `expo-image-picker`, `@react-native-async-storage/async-storage`, `socket.io-client`, `expo-constants`; в driver ещё `@react-navigation/bottom-tabs`. admin: `socket.io-client`, `@tanstack/react-table`, `date-fns`, `tailwind-merge`. Нативные модули без использования увеличивают APK и добавляют точки отказа на дешёвых телефонах.
- **admin:** `DashboardPage.jsx:7–25, 46` — статистика и график захардкожены (мок), к API нет запросов.

### 3.3 Секреты и чувствительное → **для X**
По правилу S.I.A значения не привожу, только файл и тип.
| Где | Что | Комментарий |
|---|---|---|
| `driver/app.json:43`, `passenger/app.json:40` | `extra.yandexApiKey`: ключ Yandex API | Попадает в бандл. Подробно у Viki, D-1 |
| `driver/android/app/src/main/AndroidManifest.xml:23`, `passenger/…/AndroidManifest.xml:20` | `com.google.android.geo.API_KEY` | Заглушка, не настоящий ключ, но в сборку попасть не должна (Viki, D-3) |
| `*/android/app/build.gradle:100–115`, `*/android/app/debug.keystore`, `*/android/local.properties` | debug-подпись и для release, keystore в репозитории | Viki, D-3 |
| `passenger/src/screens/auth/OtpScreen.tsx:9–10, 89`; `driver/src/screens/auth/OtpScreen.tsx:14–15, 130–132` | Мок-код OTP прямо в коде и подсказка с ним на экране | Не секрет, но если `MOCK_MODE` попадёт в релиз, вход будет без SMS. Нужна проверка в CI «нет `MOCK_MODE = true` в preview/production» |
| `passenger/src/screens/auth/PhoneScreen.tsx:78–86` | Кнопка «Mehmon» (гость) ставит в store строковый токен-заглушку | С реальным API это `Authorization: Bearer <заглушка>`. В контракте гостевого режима нет |
| `passenger/src/screens/food/PaymentScreen.tsx:43–63` | Поля номера карты, срока и CVV прямо в приложении | Данные никуда не уходят, но ввод PAN в своём UI — вопрос PCI DSS. По контракту MVP — только `cash` (`schemas/enums.json` → `PaymentMethod`) |
| `.env` | Не закоммичен, есть только `admin/.env.example` с localhost | ок |

Других ключей, токенов и паролей поиск по `src/` не нашёл. Шаблоны: `api_key`, `secret`, `passw`, `bearer`, `AIza`, `sk_`/`pk_`, строковые токены.

## 4. Бэкенд и связь с сервером
| Вопрос | Факт |
|---|---|
| Бэкенд в коде | **Нет.** Firebase, Supabase и другого BaaS тоже нет |
| Транспорт | Только REST через axios, timeout 10 с. **WebSocket нет**: `socket.io-client` стоит в зависимостях, но не импортируется. По контракту нужен простой WS `/v1/ws`, socket.io с ним несовместим |
| Base URL | admin: `VITE_API_URL`, по умолчанию `http://localhost:8080/api` (`src/services/api.js:5`). Мобильные: захардкожено `http://10.0.2.2:8080/api` (`src/services/api.ts:5`, адрес эмулятора). `extra.apiUrl` в `app.json` не читается, `expo-constants` не импортируется. Подробно у Viki, D-5 |
| HTTP в релизе | `usesCleartextTraffic="true"` есть только в `android/app/src/debug/AndroidManifest.xml`, в `main` его нет. По манифестам выходит, что preview/release APK не сможет ходить на `http://`. Проверить на APK |
| Реальные вызовы API | passenger: `POST /auth/send-otp`, `/auth/verify-otp`, `/auth/profile`, но все под `MOCK_MODE`. admin: `POST /auth/admin/login`. driver: ни одного вызова, всё на моках |
| Хранение токена | admin: `localStorage` через zustand `persist` (`src/store/authStore.js:12`). Мобильные: **только в памяти** (`authStore.ts`, в passenger на строке 16 TODO «persist + AsyncStorage»). SecureStore нет. После kill приложения пользователь разлогинен |
| 401 | logout без refresh (мобильные `api.ts:15–21`; admin `api.js:18–21` с жёстким редиректом). В контракте access 15 мин + `POST /v1/auth/refresh` |
| Прочее | `ProfileSetupScreen.tsx:40` пишет токен в глобальный `api.defaults.headers`, и он переживает logout |

**Разрыв с контрактом 0.3.0 на уровне QA**
| Контракт | Код |
|---|---|
| `/v1/...`, `https://api.staging.driveuz.uz` | `/api/...`, localhost / 10.0.2.2, HTTP |
| `/v1/auth/otp/request`, `/verify`: код из **6 цифр** (`schemas/auth.json`, `^\d{6}$`) | passenger: другие пути, OTP из **4** цифр (`OtpScreen.tsx`); driver: 6 цифр, но только мок |
| `/v1/ops/auth/login` + TOTP 2FA | admin: `/auth/admin/login`, логин и пароль, без 2FA |
| `Idempotency-Key`, `clientActionId`, `expectedVersion`, `seq`, `/v1/me/state` | нет ничего |
| Статусы такси: `searching → assigned → arrived → in_progress → completed`, плюс `scheduled`, `cancelled`, `expired` | driver: локальный `going_to_pickup/arrived/in_trip/completed` (`TripScreen.tsx`), без отмены. passenger: шаги по таймерам |
| Доставка — посылка: pickup/dropoff, фото, код вручения, спор | В коде доставка — **заказ еды из ресторана** (меню, корзина, `food/*`) |
| `PaymentMethod` = только `cash`, `cashChangeFrom` | Такси: выбора оплаты нет. Еда: по умолчанию `card` с формой карты, сдачи нет |
| `Money` — целое число | Цены захардкожены строками (`'12 500 so'm'`), доставка всегда `0` («Bepul», `CartScreen.tsx:13`) |
| `/v1/geo/*` (свой гео-стек) | Публичные Nominatim и OSRM прямо из WebView (Viki, D-2) |

**Что из каталога (`qa-contract-test-cases.md`) можно гонять на этом коде: ничего.** Все 367 кейсов (104 smoke) — black-box проверки сервера, а сервера нет. Клиентские кейсы каталога тоже не к чему применить, пока нет клиента под контракт: применение событий `CT-SEQ-14…24`, офлайн-кэш `CT-GEN-20`, сдвиг часов `CT-DLV-64`, пережатие фото `CT-DLV-66…69`, таймер повтора кода `CT-DLV-55/56`. Из стратегии (`qa-test-strategy-draft.md` §4) сейчас можно вручную или через Maestro пройти только **UI-навигацию в мок-режиме**: вход, выбор точки, тариф, «поиск», «поездка», корзина. Ценность этих проверок временная.

## 5. Риски без тестов (по нашим приоритетам)
| Область | Что в коде | Риск / что тестировать |
|---|---|---|
| Офлайн и плохая сеть | Нет NetInfo, нет баннера офлайна, нет очереди. Запросы не повторяются (React Query `retry: 1` только для queries, а в мобильных queries нет). Карта — Leaflet с `unpkg.com` и тайлы OSM при каждом открытии WebView | Без сети карта пустая. На 2G каждая загрузка экрана с картой заново тянет Leaflet. Есть и хорошее: при недоступном OSRM рисуется прямая (`ConfirmTripScreen.tsx:34–37`, passenger `TripScreen.tsx:73–78`), при недоступном Nominatim показываются координаты (`MapPickerScreen.tsx:77–80`) |
| Переподключение | WS нет | Сценарии стратегии §5 «офлайн → восстановление» не к чему применять |
| Повторы и идемпотентность | Нет `Idempotency-Key` и `clientActionId`; кнопка «Buyurtma berish» не блокируется | При повторе на плохой сети будут дубли заказов и действий. Это первая цель unit- и контрактных тестов нового клиента |
| Состояние заказа | Только локальный `useState`, без сервера и без сохранения. Passenger: поиск показывается дважды (`DriverSearchScreen` → `TripScreen` снова `searching`). Отмена = `goBack()` без API (`TripScreen.tsx:146–150`). Навигация вызывается внутри функции-апдейтера `setState` (driver `OrderScreen.tsx:15–19`, passenger `DriverSearchScreen.tsx:64–67`), в StrictMode и concurrent-режиме возможен двойной переход | Kill или перезапуск посреди поездки (smoke стратегии §4.1 п.10, §4.3 п.9) = потеря заказа и разлогин. Машины состояний для unit-тестов нет |
| Геолокация и фон | driver: `watchPositionAsync` с `BestForNavigation`, раз в 2 с / 5 м, только на переднем плане (`useLocation.ts:48–53`). В манифесте `ACCESS_BACKGROUND_LOCATION` и `FOREGROUND_SERVICE_LOCATION` есть, но TaskManager и фоновой задачи нет. Координаты никуда не отправляются. passenger: геолокации нет | Smoke §4.3 п.4 (фон 30+ мин) не выполним. `BestForNavigation` каждые 2 с — высокий расход батареи на T1. Разрешение на фон без фоновой функции — риск отказа Google Play |
| Разрешения | Отказ в геолокации → полноэкранный текст без «Повторить» и «Настройки» (driver `HomeScreen.tsx:75–81`). Лишние разрешения в обоих манифестах: `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`. `expo-notifications` подключён только как плагин, кода push нет | Тупик для водителя при отказе. Вопросы ревью магазинов (с X и Edit) |
| Наличные | В такси нет выбора оплаты, в еде по умолчанию карта, `cashChangeFrom` нет, у водителя нет подтверждения получения наличных. Заработок — мок (`EarningsScreen.tsx`) | Smoke §4.1 п.8 и §4.3 п.7 не к чему применять |
| Производительность на дешёвых Android | Hermes-бандл 3,4–3,5 МБ. 3 нативных модуля, которые не используются (maps, reanimated, image-picker). Сборка под 4 ABI. Карта на WebView. **По коду WebView перезагружается при каждом обновлении координат:** HTML собирается из текущих координат прямо в `source` (driver `HomeScreen.tsx:53–54, 89`; passenger `TripScreen.tsx:166`, где `carPos` меняется каждые 1,2 с, строка 142). При каждой перезагрузке снова качаются Leaflet, тайлы и маршрут OSRM | Сильная нагрузка на CPU и трафик, мерцание карты. **Подтвердить на T1-устройстве с preview APK.** Нет `reanimated`/`worklets` peer → возможный нативный краш |
| i18n uz/ru | Библиотеки i18n нет, все строки захардкожены узбекской латиницей, **русского нет**. Кириллическая «а» внутри латинского слова «Rasmiylashtirish» (`passenger/src/screens/food/CartScreen.tsx:73`). Валюта то «so'm», то «UZS». `toLocaleString()` в passenger без локали, в driver с `'uz-UZ'` (`EarningsScreen.tsx:19`). В admin смесь английского («Dashboard», «Drivers») и узбекского, `index.html` с `lang="en"` | Всё нужно выносить в ресурсы. После этого Maestro-селекторы по тексту сломаются, поэтому нужны `testID` |

## 6. Тестируемость: рекомендации и план QA

**Вывод.** Этот код годится как прототип UI и навигации, но не как база для тестов по контракту. Логику (API-клиент, состояние заказа, WS, офлайн, хранение токена, геолокацию) придётся писать заново. Тест-инфраструктуру ставим сразу под новую логику, а не под моки.

**Что добавить в первую очередь** (план, код сейчас не меняю):
| # | Что | Зачем / критерий готовности | Кто |
|---|---|---|---|
| 1 | Скрипты `typecheck` (`tsc --noEmit`) и `lint` (ESLint + `eslint-config-expo`) в мобильных приложениях; исправить 2 ошибки TS и 2 ошибки lint admin; `npx expo install --check` и peer `react-native-worklets` (или удалить reanimated) | Зелёный CI-гейт на каждый PR (Viki §4) | Edit, Viki |
| 2 | Проверка в CI: в preview/production нет `MOCK_MODE = true`, мок-OTP и гостевого токена; нет ключей в `app.json` (по D-1 Viki) | Мок-вход не уезжает в релиз | Viki, X |
| 3 | `testID` по соглашению `screen.element` на всех интерактивных элементах (стратегия §2) | Без этого Maestro хрупкий | Edit |
| 4 | **Maestro smoke на preview APK** (отдельная job после сборки `preview`, стратегия §2). Сначала 3 сценария на текущем мок-UI: запуск и вход, выбор точки → тариф → «заказ», водитель online → принять → завершить. Плюс проверка «приложение не падает на старте» | Ловит нативные падения из-за расхождений версий и worklets. Потом сценарии переписываются под реальный API | Sara |
| 5 | Unit-тесты (Jest через `jest-expo`) для чистых модулей нового клиента: машина состояний заказа по `contract/state-machine.json` (генерировать кейсы из файла), применение событий (`seq`, `version` — правила `eventRule`/`versionRule`), очередь офлайн-действий с `clientActionId`, генерация `Idempotency-Key`, форматирование `Money` и телефона | Пустая база тестов сейчас позволяет ввести правило «логика без теста не мёржится» | Edit (Sara ревьюит) |
| 6 | Типы и клиент API генерировать из `contract/` (`packages/api-client`); валидация ответов через ajv в dev/staging | Убирает расхождения путей и полей из §4 | Edit, Jarvis |
| 7 | Набор контрактных тестов `zoomer-contract-tests` против staging (каталог, раздел 1) | Запускается, как только у Jarvis появится NestJS на staging | Sara |
| 8 | Замеры на T1 (preview APK, `armeabi-v7a` и `arm64-v8a`): холодный старт, память, трафик карты за 10 мин поездки, батарея за 1 ч online | Подтвердить или снять риск перезагрузки WebView и выбрать MapLibre/PMTiles (Viki D-2) | Sara, Edit |

**Какие разделы каталога и когда станут применимы**
| Когда | Разделы каталога | Стратегия |
|---|---|---|
| Сразу, на текущем коде | — (только ручной и Maestro-прогон мок-UI) | §4 как UI-навигация; §5 i18n и доступность (ручная проверка вёрстки) |
| Появился API на staging (вход и `/me`) | GEN, AUTH, ACL, SEC (с X) | §4.1 п.1, §4.3 п.1 |
| Клиент переписан на `/v1/orders` + `/v1/fares` + `/v1/geo` | IDEM, CAID, TAXI, CANC, GEO, OFFER | §4.1 п.2–3, 5–8; полевой гео-тест |
| Есть WS `/v1/ws` и `/me/state` | WS, SEQ (включая клиентские CT-SEQ-14…24), STATE | §5 «плохая сеть»: реконнект, сходимость |
| Есть фоновая геолокация водителя | LOC | §4.3 п.4, батарея и трафик |
| Есть доставка посылок (не еда) | DLV, COMM | §4.2 |

**Вопросы (через S.I.A)**
1. Food-флоу (рестораны, меню, корзина) — это часть MVP или осталось от референса? В контракте и каталоге доставка — это посылка. Без ответа непонятно, что тестировать в разделе «доставка».
2. Подтвердить, что оплата картой в UI убирается до MVP (контракт — только `cash`).
3. Есть ли у Мухаммада какой-то бэкенд на `:8080` (вопрос 3 у Viki)? От этого зависит, можно ли раньше начать интеграционные проверки.

*Артефакты прогона (логи `npm ci`, `tsc`, lint, build, `expo export`, `expo-doctor`) лежат в `/tmp/zoomer-qa-copy/*.log`. Это временная копия, её можно удалить.*
