# Разбор существующего кода Zoomer: admin, API, монорепо, git, дизайн-токены

**Автор:** Jarvis (backend) · **Дата:** 03.10.2026, финальная версия 21:28 (Ташкент) · **Что смотрел:** копию `/workspace/zoomer-code/` (≈210 файлов, без `node_modules`, сборок и `.git`). Только чтение, ничего не запускал и не менял. Сверял с контрактом **0.3.1** (`contract/`, `api-ws-contract-draft.md`), `mobile-architecture-draft.md` v0.7, `infra-devops-draft.md` v0.3, `zoomer-brief.md`, разборами Эллы и спайком Edit `/workspace/mobile-dev/pnpm-monorepo-spike-notes.md`.

**Связанные разборы (не дублирую, ссылаюсь):**
- Подробный разбор мобильной части — `existing-code-review-mobile.md` (Edit). Дальше «Edit §N».
- Тесты и качество — `existing-code-review-qa.md` (Sara). Там же таблица «Какие разделы каталога и когда станут применимы» (§6).
- Сборка, CI, секреты, окружения — `existing-code-review-devops.md` (Viki), пункты **D-1…D-6**.
- Безопасность — `existing-code-review-security.md` (X), находки **SC-1…SC-9**, приоритеты P0–P2 (§5 у X), действия Мухаммада (§6 у X). Коротко:
  - старый код **нельзя раздавать и запускать с реальными людьми**, пока не закрыты P0: ключ Yandex скомпрометирован (одинаковый в обоих `app.json`), release подписан публичным `debug.keystore` шаблона RN, `MOCK_MODE` — константа и уходит в release;
  - WebView грузит Leaflet с unpkg без SRI и принимает любой `postMessage`; точные координаты и IP уходят на зарубежные OSM, OSRM, Nominatim (SC-1, SC-2);
  - admin: токен в `localStorage`, logout его не отзывает, ролей, CSP и заголовков безопасности нет (SC-3); `axios` 1.19.0 уязвим, нужен ≥ 1.20.0 (SC-7);
  - `.git` в копии нет: историю перед переносом сканировать `gitleaks git` (X §3).

  Что из этого меняет монорепо, git, CI и admin — в §1.4, §2, §4.1, §4.3–4.5 с пометкой «X».
- Карты: **Мухаммад решил, что Yandex Maps не используем.** Альтернативы (свой OSM + MapLibre, Google, 2GIS, Mapbox, HERE) сравнивает Ultron в `maps-alternatives.md`, *в работе*. До его вывода базовый вариант — MapLibre + `/v1/geo/*`. Ключ Yandex из `app.json` удаляем и отзываем в любом случае.
- Дизайн-план «как в Yello» — `design-plan-yello.md` (Ella), готов: этапы, решения для всех экранов, тексты `verificationReason`, риски по контрасту. Ветка Б (еда, корзина, оплата картой) ждёт решения Мухаммада. Здесь только реализация темы и токенов в коде и оценка вызовов Figma.

**Статус рекомендаций.** Всё ниже — предложения команды. Решает Мухаммад, особенно по объёму MVP (еда или посылки, суперапп; §6, вопросы 1–2, в сводном списке №99–100). От ответа зависит вся оценка. Сводный список вопросов к Мухаммаду ведёт S.I.A: `voprosy-dlya-muhammada.md`.

---

## 0. Коротко
- Код — три кликабельных прототипа на моках, около 5,5 тыс. строк. Бэкенда нет. Driver не делает ни одного запроса. Passenger и admin ждут старый API `http://…:8080/api/auth/*`, который ни в чём не совпадает с контрактом `/v1` (§1.3).
- **Мобильные (согласовано с Edit):** новый монорепо по `mobile-architecture-draft.md`, из старого кода переносим только вёрстку экранов. Это экономит ≈5–8 из ≈85–105 человеко-дней (Edit §4).
- **Admin:** около 500 строк. Берём каркас (Vite 8 + React 19 + Tailwind 4 + TanStack Query/Table + react-router 7), переводим на TS, все страницы пишем заново по ops-эндпоинтам 0.3.1. Вход — пароль + TOTP, токен не в `localStorage` (X SC-3). Ориентир ≈15–20 человеко-дней.
- **Бэкенд:** с нуля, NestJS 11 по контракту (`apps/api`), ориентир 8–12 недель.
- **Монорепо:** pnpm + Turborepo (решено), Node ≥ 24.11. Спайк Edit подтвердил: Expo 57 и MapLibre работают в обычном режиме pnpm (isolated), `node-linker=hoisted` не нужен (§4.3).
- **Git:** сначала `gitleaks git` по истории. Историю переносим через `git subtree`, только если она чистая. Если в ней ключ или `android/`, переносим снимок без истории, а старую историю храним в офлайн-бэкапе (§4.4, X).
- **Безопасность (X):** прототип не раздавать и не давать реальным людям. В монорепо не попадают `android/`, keystore, `local.properties` и ключ. В CI — gitleaks, проверка бандла на мок-вход, audit (§4.3).
- **Токены:** для `packages/tokens` v0 данных достаточно **без вызовов Figma**. Экраны — 4–5 вызовов после доступа к оригиналу, резерв 2–3 (§5.4).

---

## 1. Обзор кода

### 1.1 Стек и версии (из `package.json` и `package-lock.json`)

| | admin | driver | passenger |
|---|---|---|---|
| Платформа | Vite **8.2.1**, React **19.2.8** | Expo **~57.0.14**, React Native **0.86.2**, React **19.2.3** | как driver |
| Язык | **JavaScript (JSX)** | TypeScript **6.0.3**, `strict: true` | как driver |
| Навигация | react-router-dom **7.18.2** | React Navigation **7** (`native` 7.3.16, `native-stack` 7.18.8, `bottom-tabs` 7.18.16) | как driver |
| Состояние | Zustand **5.0.15** (`persist` в `localStorage`), TanStack Query **5.101.4** | Zustand 5.0.15, TanStack Query 5.101.4 (провайдер есть, запросов нет) | как driver |
| HTTP / real-time | axios **1.19.0**; socket.io-client **4.8.3** (вызовов `io()` нет) | axios 1.19.0; socket.io-client 4.8.3 (не используется) | как driver |
| Карта | — | WebView 14.0.1 + Leaflet 1.9.4 с unpkg; `react-native-maps` 1.29.0 не используется | как driver, плюс патч `react-native-yamap` без самой библиотеки |
| Геолокация | — | expo-location 57.0.11, только foreground | хук есть, не вызывается |
| Прочее | Tailwind **4.3.3**, TanStack Table 8.21.3 (не используется), recharts 2.15.4, lucide-react, clsx; tailwind-merge и date-fns не используются; ESLint 10.8.1 | reanimated 4.5.3, gesture-handler 3.2.1, async-storage, image-picker, notifications (не используются) | как driver |
| i18n / формы / UI-kit | нет | нет: `StyleSheet` в каждом экране, эмодзи вместо иконок | как driver |

Версии против SDK 57 и ошибки `expo-doctor` — Sara §3.1. Сборка, `android/`, ключи, адреса — Viki D-1…D-6.

### 1.2 Экраны
- **admin** (`admin/src/`):
  - `pages/LoginPage.jsx` — логин и пароль;
  - `pages/DashboardPage.jsx` — карточки и график на моках;
  - `DriversPage`, `TripsPage`, `PassengersPage`, `PricingPage`, `ReportsPage` — заглушки «Tez orada...»;
  - `layouts/MainLayout.jsx` — сайдбар, lucide-иконки;
  - защита маршрутов — `PrivateRoute` по наличию токена.
- **passenger** (`passenger/src/screens/`), вкладки `Bosh / Taxi / Buyurtma / Tarix / Profil`:
  - `auth/` — Onboarding, Phone (с гостевым входом), Otp (4 цифры), ProfileSetup;
  - `main/` — Home, MapPicker, ConfirmTrip, Trip, TripComplete, History, Notifications, Profile, Search (не подключён);
  - `taxi/DriverSearch`;
  - `food/` — FoodCategories, FoodRestaurant, Cart, Payment, OrderTracking.
- **driver** (`driver/src/screens/`), один стек:
  - `auth/` — Phone, Otp (6 цифр), Documents, Pending;
  - `main/` — Home, Order, Trip, Earnings, Profile;
  - режима доставки нет.
- Готовность по экранам — Edit §1.2–1.3.

**`screens/food`, корзина и оплата картой — ждёт решения Мухаммада.**
- В брифе и контракте «доставка» — это посылка A→B. Маркетплейс вне MVP, оплата только `cash`.
- В коде еда занимает вкладку «Buyurtma», половину главной и онбординг. Посылок нет совсем.
- Yello — суперапп, так что это может быть план Мухаммада (вопросы 1–2 в §6).
- До ответа код не удаляем: переносим в монорепо как `legacy/` (§4.4), в `apps/` не тащим.
- У Эллы это **ветка Б** (`design-plan-yello.md` §5): если Мухаммад выберет суперапп, она встаёт после этапа 3 (такси). Онлайн-оплата — только вместе с платёжным провайдером, до этого всё наличными. В MVP `PaymentMethod` — только `cash`. Форму номера карты и CVV не переносим в любом случае (X P1, №100).
- Сразу убрать нужно только чужой бренд: «Yello Pay» в `food/PaymentScreen.tsx:8` и «Sherzodbek (Yello Express)» в `food/OrderTrackingScreen.tsx:59` (Ella §2.1).

### 1.3 Какой бэкенд на `:8080` ожидает код

Базовые адреса:
- мобильные — `http://10.0.2.2:8080/api` в `src/services/api.ts` (в `app.json` есть `extra.apiUrl`, но код его не читает);
- admin — `VITE_API_URL || http://localhost:8080/api`.

Порт 8080 и `/api` встречаются и у Spring Boot, и у Express. Кода сервера нет, это только догадка.

| Вызов | Тело | Ожидаемый ответ | Где |
|---|---|---|---|
| `POST /api/auth/send-otp` | `{phone: "+998XXXXXXXXX"}` | не читается | passenger `PhoneScreen` (при `MOCK_MODE=false`) |
| `POST /api/auth/verify-otp` | `{phone, code}` (4 цифры) | `{token, user: {id, name, phone}, isNewUser}` | passenger `OtpScreen` |
| `POST /api/auth/profile` | `{firstName, lastName, phone}` + Bearer | `{user}` | passenger `ProfileSetupScreen` |
| `POST /api/auth/admin/login` | `{username, password}` | `{token, admin: {name}}` | admin `LoginPage` |

Модели, которые предполагает код (из моков):
- `Driver {id, name, phone, status: PENDING | APPROVED | BLOCKED}`;
- заказ: `{price: "15 000 so'm", pickup, destination, distance: "4.2 km", time, passenger}` — всё строками;
- тариф: `{id: ekonom | komfort | premium, price, priceNum, eta}`;
- водитель для пассажира: `{name, car, plate, rating, eta}`.

Ошибка читается как `e.response.data.message`. На `401` происходит выход без refresh. WS не открывается нигде.

**Расстояние до контракта 0.3.1: по протоколу совпадений нет.**

| Тема | Код | Контракт 0.3.1 |
|---|---|---|
| База | `/api`, HTTP | `/v1`, HTTPS (`api.driveuz.uz`, `api.staging.driveuz.uz`) |
| OTP | `send-otp` / `verify-otp`, код из 4 цифр | `POST /v1/auth/otp/request {phone, app}` → `{requestId, codeLength, expiresInSec, resendAfterSec}`; `verify {requestId, phone, code (6), deviceId}` |
| Токены | один `token`, в памяти | `TokenPair` (access и refresh с датами), `/v1/auth/refresh` (single-flight, 30 с), `/logout` |
| Профиль и онбординг | `POST /auth/profile`; экран профиля по `isNewUser` из `verify-otp` | `PATCH /v1/me` (`ProfilePatch`); онбординг показываем, **пока нет `user.firstName`**, а не по `User.isNew` (0.3.1; Ella §4.3, CT-AUTH-09) |
| Гость | `Bearer guest` | гостей нет |
| Персонал | `{username, password}` → `token` | `/v1/ops/auth/login {login, password}` → challenge → `/2fa {challengeToken, totp}` → `OpsSession`; плюс `step-up`, `renew`, `logout` |
| Статусы | `PENDING/APPROVED/BLOCKED`; `going_to_pickup → arrived → in_trip → completed` | `VerificationStatus` + `blockReason`, с 0.3.1 `verificationReason` (код `fraud_suspected` исполнителю не уходит ни в одном канале, вместо него `other`); заказ по `state-machine.json` (такси: `assigned → arrived → in_progress → cash_received → completed`; доставка с фото, кодом, `returning`, `disputed`) |
| Жалобы | нет | с 0.3.1: `complain` в `allowedActions` (только при `myComplaint = null`), `complaintDeadlineAt` (конец заказа + 72 ч, черновик), `myComplaint`; `POST /v1/orders/{orderId}/complaint`, ops — `/v1/ops/complaints` |
| Деньги, точки | строки «15 000 so'm», местами «UZS»; `{lat, lng}` | `Money {amount, currency}`, `Location` + `landmark`, `fare`, `cashChangeFrom`. В интерфейсе «88 000 soʻm» / «88 000 сум», без «UZS» (Ella §4.3) |
| Ошибки, повторы | `{message}` | `{error: {code, message, traceId, details}}`, 55 кодов, `Idempotency-Key`, `clientActionId`, `expectedVersion` |
| Real-time | нет | чистый WS `/v1/ws` с `seq`/`version`, `/v1/me/state` |
| Гео | прямо с телефона в OSM, демо-OSRM и Nominatim (D-2) | только `/v1/geo/*` и наши PMTiles |

**Вывод:** совместимый слой под `/api/auth/*` не делаем (production нет). Бэкенд пишем по контракту, клиенты — на `packages/api-client`. В контракте нет того, что есть в прототипе: заработок, загрузка документов, гостевой режим, три тарифа, карты и кошельки. Edit вынес это в свои вопросы к Мухаммаду (Edit §6–7). Если Мухаммад подтвердит, я добавлю это в контракт.

### 1.4 Авторизация
- **passenger и driver** — Edit §2.3. Коротко:
  - мок-OTP, в 5 файлах `MOCK_MODE = true` (Sara);
  - сессия не сохраняется;
  - токен передаётся в параметрах навигации (`ProfileSetup {phone, token}`), а `ProfileSetupScreen` ставит его в глобальный `api.defaults.headers.common`, и он остаётся после logout (X SC-4);
  - в driver экраны `Documents` и `Pending` недостижимы после OTP.
- **admin:**
  - логин и пароль, токен и профиль `admin` в `localStorage` через `zustand/persist`. Это нарушает требования X: **A-5** (токен только в памяти или cookie `HttpOnly`) и **A-4** (TOTP обязателен);
  - на `401` — `window.location.href = '/login'`, полная перезагрузка;
  - logout и `401` только чистят хранилище, сервер токен не отзывает;
  - ролей нет: любой токен видит всё меню; CSP и заголовков безопасности нет (X SC-3, P1).
- **Старый бэкенд на `:8080`** не проверен. Если он где-то запущен, Мухаммаду — выключить или закрыть (X SC-9, С6 в сводном списке).

### 1.5 Карты и геолокация
Подробно — Edit §3.1 и Viki D-2. Для бэкенда важно:
- все запросы к картам, маршрутам и геокодингу сейчас идут с телефона к третьим сторонам;
- центр карты зашит на Ташкент;
- при отказе в геолокации у водителя только текст «Joylashuv ruxsati berilmadi» без кнопок. Нужны экраны «Геолокация запрещена» (кнопки «Открыть настройки» и «Повторить»), «GPS выключен» и «Разрешите доступ всегда» (Ella §4.3).

Это переносим на `/v1/geo/*` (OSRM, Nominatim, ориентиры PostGIS) и PMTiles за Caddy. Yandex Maps не используем (решение Мухаммада). Патч `react-native-yamap` остаётся только в `legacy/` до удаления; ключ в монорепо не попадает и отзывается. Если Ultron в `maps-alternatives.md` (*в работе*) предложит другого провайдера, меняется только реализация `/v1/geo/*` и стиль карты в `packages/maps`, контракт клиентов — нет. **Гео-спайк на staging условный:** начинаем только после того, как Мухаммад одобрит инфраструктуру (провайдер и бюджет, `infra` §3 и §7). До этого спайк можно вести только локально в `docker compose`.

### 1.6 Качество admin (мобильные — у Edit и Sara)
- JS без типов, тестов нет.
- `npm run lint` падает с 2 ошибками (Sara §3.1). Одна из них — неиспользуемые импорты `useQuery` и `api` в `DashboardPage.jsx`.
- `.gitignore` исключает `favicon.svg` и `icons.svg`, поэтому файлы из `public/` не попадут в git.
- Шрифт `Inter` указан в CSS, но не подключён.
- В `index.html` стоит `lang="en"`, `<title>` — «zoomer».
- Тексты зашиты, на узбекском вперемешку с английским («Dashboard», «Drivers»).
- `socket.io-client`, `@tanstack/react-table`, `tailwind-merge`, `date-fns` стоят, но не используются.
- В корне есть промпт `zoomer-admin.md`. В нём упомянута «komissiya foizi», но в контракте комиссии и леджера нет (§9 п.14).

---

## 2. Разбор расхождений с нашими решениями

Трудозатраты: **S** — до 1 дня, **M** — 2–5 дней, **L** — больше недели. Мобильные пункты коротко, детали и человеко-дни — Edit §3–4.

| Область | В коде | Наше решение | Статус | Трудозатраты |
|---|---|---|---|---|
| Expo / RN / React | SDK 57.0.14, RN 0.86.2, React 19.2.3 | SDK 57 (57.0.26), RN 0.86.3, expo-router 57.0.24 — проверено спайком Edit | ✅ совпадает; поправить peer и версии (Sara §3.1) | S |
| TypeScript | мобильные strict; admin JS | strict везде | ⚠️ admin перевести на TS | S |
| Node, менеджер пакетов | нет `.nvmrc`/`engines`; 3 отдельных npm-проекта | Node ≥ 24.11, **pnpm 12.8.1 (Corepack) + Turborepo 2.11**, режим isolated (спайк Edit ✅) | ❌ §4.3 | S |
| Монорепо и git | 3 папки, 2 локальных git без remote, у admin git нет | одно монорепо вместе с бэкендом | ❌ §4.4 | M |
| Навигация | React Navigation 7 | Expo Router (`mobile` §4) | ⚠️ жёсткого конфликта нет, но новый монорепо сразу на Expo Router (Edit §4) | в оценке Edit |
| Состояние | Zustand 5, TanStack Query 5 | то же + persist в MMKV | ✅ библиотеки те же | — |
| Хранилище | async-storage (не используется); admin `localStorage` | MMKV с шифрованием + SecureStore; admin — токен в памяти | ❌ | S–M |
| HTTP | axios 1.19.0 (уязвим, X SC-7), `/api`, без refresh | `packages/api-client` из контракта (заголовки, идемпотентность, single-flight refresh, `ErrorCode`) | ❌ новое; axios внутри допустим, но ≥ 1.20.0 через каталог pnpm | M |
| Real-time | socket.io-client (не используется) | чистый WS по `asyncapi.yaml` | ❌ **жёсткий конфликт** (контракт §5.1); удалить socket.io (Viki §4) | M |
| Карты и гео | WebView + Leaflet с unpkg без SRI, любой `postMessage`, публичные OSM-сервисы (D-2, X SC-1, SC-2); патч yamap | MapLibre, PMTiles, `/v1/geo/*`; Yandex не используем, альтернативы — `maps-alternatives.md` (Ultron, *в работе*) | ❌ **жёсткий конфликт**, переписать | L |
| Секреты, `android/`, адреса | ключ Yandex в `app.json` (скомпрометирован), `android/` с `local.properties` и публичным `debug.keystore`, release подписан debug-ключом, зашитые адреса | только env и EAS secrets, CNG, upload key + Play App Signing, адрес по профилю | ❌ Viki D-1, D-3, D-5; X P0 | S–M |
| Безопасность прототипа | мок-вход в release, WebView с удалённым JS, координаты за рубеж, лишние разрешения, `allowBackup` | не раздавать и не давать людям (X P0); в новом коде `android.blockedPermissions`, `allowBackup: false`, только HTTPS (X P1) | ❌ в оценке Edit | — |
| Два приложения пассажир/исполнитель | есть | так и решено | ✅ | — |
| Объём MVP | еда и маркетплейс; посылок, курьера, фото, кода, споров, чата нет | такси + посылка A→B (бриф, контракт) | ❓ **ждёт Мухаммада** (§6, 1–2) | от ответа зависит всё |
| Admin: стек | Vite + React + Tailwind 4 + TanStack + Zustand | в брифе «Refine + Ant Design» | ⚠️ предлагаю оставить стек Мухаммада: лёгкий, токены ложатся в Tailwind `@theme` | — |
| Admin: вход | логин/пароль, `localStorage`, logout без отзыва | пароль + TOTP, step-up, renew, серверный logout, токен в памяти или cookie `HttpOnly`, idle 30 мин, роли, CSP и заголовки (X A-4, A-5, SC-3) | ❌ | M |
| Admin: экраны | Dashboard (мок) + 5 заглушек | очередь `GET /v1/ops/orders` (`attention`, курсор), заказ по звонку, назначение, карта `executors/live`, исполнители и верификация (выбор `verificationReason` и внутренняя заметка с пометкой «исполнитель её не видит»), жалобы (`/v1/ops/complaints`), споры, разблокировка кода (`reason`, лимит), ориентиры, зоны, аудит, `evidence-export`; телефоны маскированы, полный номер — с записью в аудит (Ella §4.5) | ❌ почти всё новое | L |
| Admin: «Пассажиры», «Отчёты», «Дашборд» | заглушки, моки | эндпоинтов списка пассажиров (ПДн) и статистики в контракте нет. У Эллы стартовая страница — очередь заказов, мок-дашборд уходит в «Отчёты» после MVP | ❓ №109 (рекомендуем после MVP) | — |
| Admin: real-time | socket.io (не используется) | ops-WS в контракте нет: опрос `refetchInterval` 5–10 с при лимите 60/мин | ⚠️ нужен ли ops-WS — решаю с S.I.A к 0.4 | S |
| Admin: тарифы и комиссия | заглушка | `PUT /v1/ops/zones/{id}` (`tariff_admin`, step-up); комиссии нет (№14) | ⚠️ | — |
| Бэкенд | нет | NestJS 11, PostgreSQL 16 + PostGIS, pg-boss, OSRM, Nominatim, PMTiles, Caddy | ❌ с нуля (71 путь, 79 операций) | L |
| Дизайн | Tailwind-цвета в коде (жёлтый `#FACC15` + синий `#1D4ED8`; в admin `yellow-400`/`gray-900`), эмодзи, системный шрифт, только светлая тема | Yello: Variables Light/Dark + Sun, Inter, токены | ❌ §5 | M (токены) |
| Тесты | нет | unit, контрактные, Maestro | ❌ Sara §6 | — |

**Где нужно решение:**
1. Объём MVP: еда или посылки, суперапп или нет (Мухаммад, №99–100).
2. Стек admin: оставить Vite + Tailwind (я «за») или Refine + AntD из брифа (№110).
3. Бренд: жёлтый из кода или navy/blue Yello (№30, Ella).
4. «Пассажиры», «Отчёты», «Дашборд» в admin (№109).
5. Ops-WS (S.I.A и я, к 0.4).

Real-time и менеджер пакетов уже решены. По картам решено «не Yandex», базовый вариант MapLibre + `/v1/geo/*`, сравнение альтернатив — у Ultron. По ним только замена.

---

## 3. Рекомендация по приложениям

| Приложение | Рекомендация | Что берём | Ориентир |
|---|---|---|---|
| **passenger, driver** | **Новый код в монорепо, перенос вёрстки** (Edit §4–5). Это рекомендация, решает Мухаммад. Старый код остаётся в `legacy/` для справки | Вёрстку экранов (Phone/Otp, MapPicker, ConfirmTrip, DriverSearch, Trip, TripComplete, History, Profile, Home водителя, карточку предложения, степпер), узбекские тексты как черновик `uz-Latn`, bundle id `uz.zoomer.passenger` / `uz.zoomer.driver`. Не переносим: мок-логику, форму карты и CVV, WebView-карты (X) | ≈85–105 человеко-дней на оба, экономия ≈5–8 (Edit). При «еде» объём вырастет |
| **admin** | **Оставить каркас и стек, страницы писать заново.** Код маленький, стек подходит, переписывать каркас незачем | Vite 8, React 19, react-router 7, Tailwind 4, TanStack Query/Table, Zustand, lucide, `MainLayout`; перевод на TS, токены (§5) | ≈15–20 человеко-дней (вход с TOTP ≈3, очередь и заказ по звонку ≈5, исполнители, верификация, карта ≈4, споры, жалобы, разблокировка ≈3, ориентиры, зоны, аудит ≈3) |
| **api** | **С нуля** в `apps/api` | — | 8–12 недель; детальная оценка при скелете |

---

## 4. Целевая структура монорепо

### 4.1 Дерево (`D:\www\Projects\zoomer`)
```
zoomer/
├─ apps/
│  ├─ passenger/          # Expo + Expo Router (новый код, вёрстка из legacy)
│  ├─ driver/             # Expo + Expo Router (новый код)
│  ├─ admin/              # Vite + React + TS (каркас из старого admin)
│  └─ api/                # NestJS 11 (новый)
├─ packages/
│  ├─ contract/           # наш contract/ (openapi, asyncapi, schemas, state-machine, tools) — @zoomer/contract
│  ├─ api-client/         # типы из contract + REST/WS-клиент (RN и web)
│  ├─ tokens/             # дизайн-токены (§5): TS для RN, CSS/Tailwind для admin, цвета стиля карты
│  ├─ ui/                 # RN-компоненты на токенах
│  ├─ i18n/  maps/  location/  core/   # по mobile-architecture-draft.md §3
│  └─ config/             # tsconfig, eslint, prettier
├─ legacy/                # старые driver/ и passenger/ без android/ и ключа, только для чтения, не собирать и не раздавать (§4.4, X); удаляем, когда всё перенесено
├─ infra/                 # docker-compose, Caddyfile, geodata (OSRM/Nominatim/PMTiles), стиль карты, .env.example
├─ e2e/                   # Maestro
├─ docs/                  # 4.2
├─ .claude/agents/        # zoomer-mobile.md, zoomer-admin.md, zoomer-backend.md
├─ AGENTS.md, CLAUDE.md
├─ package.json, pnpm-workspace.yaml (и настройки pnpm), turbo.json, .nvmrc
└─ .gitignore, .gitattributes, .editorconfig
```
Если Мухаммад выберет эволюцию старого кода, а не перенос, дерево то же. Только приложения импортируются сразу в `apps/*`, а `legacy/` нет (§4.4).

### 4.2 Что из `/workspace/zoomer/` куда
| Файл | Куда |
|---|---|
| `contract/` (без `node_modules`) | `packages/contract/` |
| `api-ws-contract-draft.md` | `docs/architecture/api-ws-contract.md` |
| `mobile-architecture-draft.md` | `docs/architecture/mobile.md` |
| `infra-devops-draft.md` | `docs/architecture/infra-devops.md` |
| `maps-alternatives.md` (Ultron, *в работе*) | `docs/architecture/maps-alternatives.md` |
| `security-review-draft.md` | `docs/security/security-review.md` |
| `qa-test-strategy-draft.md`, `qa-contract-test-cases.md`, `qa-field-geo-test-protocol.md` | `docs/qa/` |
| `zoomer-brief.md`, `zoomer_market_yangiyer_khavast.md` | `docs/product/` |
| `design-yello-reference-review.md`, `yello-adaptation-review.md`, `yello-adaptation-partners.md`, `design-plan-yello.md` | `docs/design/` |
| `existing-code-review*.md` (этот, mobile, qa, devops, security) | `docs/reviews/2026-10-03/` |

**Не переносим:**
- `voprosy-dlya-muhammada.md.bak`, `.bak2`, `.bak3`, `.bak4` — удалить;
- `voprosy-dlya-muhammada.md` — рабочий список PM, остаётся у S.I.A. Ссылки на номера вопросов в документах это не ломает. Если Мухаммад захочет его в репо — `docs/internal/`;
- `cnt.py`, `s.py` — разовые скрипты разбора OSM;
- `uz.osm.pbf` (≈125 МБ) — его скачивает пайплайн `geodata`;
- `.venv/` — локальное окружение;
- `src/cars.pdf`, `src/wage2026.pdf` — источники исследования (размер и права);
- `figma-yello/`, `yello-ref/` — до подтверждения прав (№90) вне репо. Потом либо `docs/design/refs/` через Git LFS, либо ссылки на Figma.

### 4.3 pnpm + Turborepo, Node (проверено спайком Edit)
Спайк Edit (`/workspace/mobile-dev/pnpm-monorepo-spike-notes.md`, Linux):
- Node 24.21.0, pnpm 12.8.1 через Corepack, turbo 2.11.7;
- expo 57.0.26, react-native 0.86.3, expo-router 57.0.24, `@maplibre/maplibre-react-native` 11.4.1, TypeScript 6.0.3;
- `expo-doctor` 21/21, `tsc` 0 ошибок, `expo prebuild` и `assembleDebug` прошли, `expo export` тоже, workspace-пакет подключился;
- **режим isolated (по умолчанию) работает: `node-linker=hoisted`, `.npmrc` и свой `metro.config.js` не нужны.** Metro сам находит корень монорепо.

- **Корень:**
  - `package.json`: `"packageManager": "pnpm@12.8.1+sha512…"` (Corepack, хэш пишет `corepack use`), `"engines": {"node": ">=24.11"}`;
  - `.nvmrc` = `24`;
  - `pnpm-workspace.yaml`: `apps/*`, `packages/*`, без `legacy/*`. **Все настройки pnpm — здесь, а не в `.npmrc`**: каталог версий, `overrides`;
  - `turbo.json`: задачи `lint`, `typecheck`, `test`, `build`, `validate` с кэшем.
- **Под Expo:**
  - `overrides`: закрепить `@react-native/metro-config` на 0.86.3 (в спайке встал 0.87.1, было предупреждение peer);
  - **каталог версий pnpm** (`catalog:`) для `react`, `react-native`, `expo`, `typescript`, `axios` (≥ 1.20.0, X SC-7). Одна версия React на всё: `packages/ui` и `packages/api-client` берут его через `peerDependencies`. Admin сейчас на 19.2.8, Expo — на 19.2.3, выравниваем на версию Expo;
  - нативные модули — только в `apps/*`, в общих пакетах — `peerDependencies`;
  - `pnpm expo install --check` и `expo-doctor` в CI для обоих приложений.
- **Windows (ПК Мухаммада):**
  - `git config --global core.longpaths true`;
  - для каталогов pnpm на Windows делает junction, поэтому Developer Mode не должен понадобиться. Спайк шёл на Linux: первый `pnpm install` на ПК Мухаммада — проверка.
- **CI** (детали и порядок job — у Viki, `infra` §4):
  - pnpm только через Corepack, не системный;
  - `pnpm install --frozen-lockfile`, затем `turbo run lint typecheck test --affected`;
  - **перед `typecheck` мобилок сгенерировать `expo-env.d.ts`**: на чистом клоне его нет, а без него `tsc` падает на CSS-модулях шаблона;
  - **gitleaks** на каждый PR и по всей истории перед первым push (X P0, X-5, X-8);
  - **проверка production-бандла:** нет `MOCK_MODE`, мок-OTP, мок- и гостевых токенов, `MockLocationProvider`, dev-меню (X P0, X-13);
  - повторный `pnpm audit` и `expo-doctor`. `audit fix --force` и совет «fix → expo@44» не применять, это понижение версии (X §4, P2);
  - любые раздаваемые сборки — не на `debug.keystore`: `preview` — наш закрытый тестовый ключ, `production` — upload key + Play App Signing (X P0, X-23);
  - подпись EAS Update — до включения OTA (X P2, SC-6).
- **Контракт в CI:**
  - вместо `npm ci` по `contract/package-lock.json` — `pnpm install --frozen-lockfile` и `pnpm --filter @zoomer/contract validate`;
  - `contract/package-lock.json` удаляется, остаётся один `pnpm-lock.yaml`. Проверку версии в `tools/check-schemas.mjs` (сейчас смотрит и `package-lock.json`) поправлю при переносе;
  - у Viki pnpm уже в `infra` §4 п. 5.

### 4.4 Git: одно репо; история — только если она чистая
**Сначала скан, потом решение (X §3, §6 п. 2; С2 в сводном списке).** В нашей копии `.git` нет. Ключ Yandex лежит в `app.json`, и, скорее всего, с первого коммита. Если `android/` закоммичен, в истории есть ещё `local.properties` с именем пользователя Windows и `debug.keystore`.

| Результат скана | Как переносим |
|---|---|
| `gitleaks git` — 0 находок, `git log --oneline -- android` пусто | **A.** `git subtree add` без `--squash`: оба коммита каждого приложения в монорепо. Ставить ничего не надо, есть в Git for Windows |
| есть ключ, секрет или `android/` в истории (ожидаемо) | **B (рекомендую).** Снимок рабочего дерева без истории, один коммит на приложение. Старая история остаётся в офлайн-бэкапе (шаг 0). В истории 1–2 коммита, терять почти нечего, а ошибка при чистке оставит ключ в репо |
| то же, но Мухаммад хочет сохранить историю | **C.** На отдельном клоне `git filter-repo --invert-paths --path android` и `--replace-text` (файл замены вне репо, удалить после), повторный `gitleaks git` = 0, затем `subtree add` из очищенного клона. Нужны Python и `git-filter-repo` |
| код уже пушился публично | Репозиторий сделать приватным, историю не переносить (вариант B) |

Ключ отзывается **в любом случае** (С1): чистка истории не делает его снова безопасным. Yandex Maps не используем, так что новый ключ Yandex не нужен.

Префикс зависит от решения Мухаммада:
- `legacy/driver`, `legacy/passenger` — по рекомендации Edit (новый код в `apps/*`);
- `apps/driver`, `apps/passenger` — если оставляем и развиваем старый код.

**В монорепо в любом варианте не попадают:** `android/` (CNG), `local.properties`, `*.keystore`, `.env*`, `extra.yandexApiKey` (X P1, D-3).

**Шаги для S.I.A на ПК Мухаммада (PowerShell), только с его согласия:**
0. **Резервная копия.** Закрыть редактор, Metro и Gradle.
   - `robocopy D:\www\Projects\zoomer D:\backup\zoomer-2026-10-03 /E /XD node_modules .expo dist build .gradle` — копия со всеми `.git`.
   - В `driver` и `passenger`: `git bundle create D:\backup\<app>.bundle --all`, затем `git bundle verify D:\backup\<app>.bundle`.
   - **В бэкапе и бандлах есть ключ.** Хранить только у Мухаммада офлайн: не в облаке, не в чатах, не отдавать агентам.
1. **Ключ (D-1, С1).** Мухаммад отзывает ключ в кабинете Yandex. Удалить `extra.yandexApiKey` из обоих `app.json`, значение никуда не копировать.
2. **Скан истории (X).** В `driver` и `passenger`: `gitleaks git --redact -v` и `git log --oneline -- android`. В `admin` (git нет): `gitleaks dir --redact .`. В отчёте только `--redact`, значения не пересылать. По таблице выше выбрать A, B или C.
3. **Зафиксировать текущую работу** в `driver` и `passenger` (нужно для A и C):
   - `git status` — проверить, что `node_modules`, `.expo`, `android/` в игноре;
   - если `android/` отслеживается — `git rm -r --cached android`;
   - `git add -A`, `git commit -m "WIP: снимок перед переносом в монорепо"`;
   - запомнить имя ветки: `git branch --show-current`.
4. **Новое репо рядом:**
   - `mkdir D:\www\Projects\zoomer-mono`, `cd` в неё, `git init -b main`;
   - корневые `README.md`, `.gitignore` (с `android/`, `ios/`, `*.keystore`, `.env*`, `local.properties`), `.nvmrc`, `package.json`, `pnpm-workspace.yaml`;
   - `git add -A`, `git commit -m "chore: корень монорепо"`.
5. **Импорт:**
   - A: `git subtree add --prefix=legacy/driver D:/www/Projects/zoomer/driver <ветка>`, то же для `legacy/passenger`; для C — путь к очищенному клону;
   - B: `robocopy D:\www\Projects\zoomer\driver legacy\driver /E /XD node_modules .expo android .git`, затем `git add legacy/driver` и `git commit -m "chore(legacy): driver без истории"`; то же для passenger.
6. **admin (git нет):** скопировать `admin\` без `node_modules` и `dist` в `apps\admin\`, затем `git add apps/admin`, `git commit -m "feat(admin): импорт каркаса админки"`.
7. **Наши файлы:** архив от нас (`packages/contract`, `docs/` по 4.2, `.claude/agents/`, `AGENTS.md`, `CLAUDE.md`) распаковать и закоммитить отдельным коммитом. Промпты `zoomer-*.md` перенести в `.claude/agents/`.
8. **Проверка:**
   - `git log --oneline --graph --all`;
   - `git fsck`;
   - **`gitleaks git --redact` по монорепо — 0 находок**;
   - `pnpm install`, затем `pnpm --filter @zoomer/contract validate`.
9. **Переключение:** `zoomer` → `zoomer-old` (только чтение, хранить 2 недели, потом в офлайн-бэкап), `zoomer-mono` → `zoomer`. Путь `D:\www\Projects\zoomer` в промптах остаётся верным.
10. **Remote и GitHub не создаём** без согласия Мухаммада (организация на юрлицо, 2FA — С5, защита `main` — `infra` §6). Перед первым push — ещё раз gitleaks.

### 4.5 `CLAUDE.md`, `AGENTS.md` и промпты
Сейчас:
- в `driver/` и `passenger/`: `CLAUDE.md` = `@AGENTS.md`, а `AGENTS.md` — одна строка «Expo HAS CHANGED, читай docs v57»;
- в `.claude/settings.json` — плагин `expo@claude-plugins-official`;
- секретов нет.

Схему `CLAUDE.md → @AGENTS.md` оставляем.

**Корневой `AGENTS.md`, предлагаемые пункты:**
- Карта репо: `apps/*`, `packages/*`, `legacy/` (только чтение, не править и не импортировать), `docs/`, `infra/`. Объём MVP — по решению Мухаммада (§6, 1–2). До решения — такси и посылка A→B.
- **Источник истины API — `packages/contract/`** (`openapi.yaml`, `asyncapi.yaml`, `state-machine.json`, `schemas/**`), markdown только поясняет.
  - Эндпоинты, поля и коды не придумывать.
  - Изменение API — сначала PR в контракт и `pnpm --filter @zoomer/contract validate`.
  - DTO руками не писать, типы — из `packages/api-client`.
- Node ≥ 24.11, pnpm. Перед завершением: `pnpm turbo lint typecheck test --filter=...[HEAD]`; если трогали контракт — `validate`.
- **Запрещено:**
  - ключи и секреты в репо и `app.json` (только env и EAS Secrets);
  - ПДн, OTP и коды вручения в логах и фикстурах;
  - публичные `tile.openstreetmap.org`, OSRM, Nominatim и CDN в рантайме; WebView с удалённым JS (X SC-1);
  - SDK и ключи Yandex Maps (решение Мухаммада; выбор провайдера — `maps-alternatives.md`);
  - socket.io;
  - `localStorage` для токенов персонала; токены в параметрах навигации и глобальных заголовках (X SC-3, SC-4);
  - собирать, раздавать или давать реальным людям что-либо из `legacy/` (X P0);
  - `debug.keystore` для любой раздаваемой сборки (X P0).
- **Протокол:**
  - деньги — `Money`; в интерфейсе «88 000 soʻm» / «88 000 сум» через один хелпер в `packages/i18n` (тысячи через U+00A0, «UZS» не показываем);
  - онбординг — пока нет `user.firstName`, а не по `isNew`;
  - `verificationReason` показываем только текстом по коду, внутреннюю заметку проверяющего — никогда;
  - таймеры — от серверных полей и `serverOffset`;
  - `Idempotency-Key` на создание заказа, `clientActionId` на действия;
  - кнопки — по `allowedActions`;
  - события — по правилам §5.4 (`seq`, `version`).
- **Дизайн:**
  - только токены из `packages/tokens`: hex и числовой `fontSize` в `apps/*` запрещены lint-правилом;
  - кнопки ≥ 48 dp, у водителя 56 dp, текст водителя ≥ 14 sp;
  - тексты — через i18n (uz-Latn, ru);
  - бренд Yello («Yello», «Yello Pay», «Yello Express») и ташкентские тексты (чип «Toshkent», адреса Чиланзара и Юнусабада, промо `WELCOME20`) в продукт не попадают (Ella §2.1).
- Коммиты — Conventional Commits. Язык комментариев выбирает Мухаммад (сейчас узбекский).

**`apps/passenger/AGENTS.md`, `apps/driver/AGENTS.md`:**
- оставить строку про Expo 57;
- добавить:
  - «Expo Router»;
  - «нативные папки не коммитим (CNG), настройки — через `app.config.ts` и config plugins»;
  - «`android.blockedPermissions` (`RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, storage), `allowBackup: false`, cleartext только в локальном development; токены только в SecureStore» (X P1);
  - «код входа — 6 ячеек по `codeLength`, код вручения — 4 ячейки, разные заголовки и размеры» (Ella §4.3);
  - «общий код — только в `packages/*`»;
  - «вёрстку из `legacy/` переносить по экрану, без мок-логики»;
- driver: «тема по умолчанию Sun; фоновая геолокация — только через `packages/location` и только вместе с фоновой функцией; экраны „Геолокация запрещена“ и „GPS выключен“ обязательны» (X, Ella §4.3).

**`apps/admin/AGENTS.md` (новый):**
- TS, Tailwind с токенами;
- меню и кнопки по `x-roles`;
- step-up перед `transition`, `dispute/resolve`, `evidence-export`, `PUT /v1/ops/zones/{id}`;
- телефоны в списках только маскированные;
- токен только в памяти или cookie `HttpOnly`, никогда не `localStorage`; logout — серверный; CSP и заголовки безопасности (X SC-3);
- внутренняя заметка по верификации помечена «исполнитель её не видит»;
- суммы — целые сумы и проверка по схемам контракта.

**`zoomer-mobile.md`, `zoomer-admin.md`** (оставить на узбекском) → перенести в `.claude/agents/`. Что поменять:
- пути: `D:\www\Projects\zoomer\apps\passenger`, `…\apps\driver`, `…\apps\admin`;
- вместо «ikkita alohida kod bazasi, aralashtirma» — «два приложения в монорепо, общий код в `packages/*`, `legacy/` не трогать»;
- вместо «avval qaysi ishlatilganini tekshir» — фиксированный стек:
  - mobile: Expo Router, Zustand, TanStack Query, MMKV + SecureStore, MapLibre, i18next, `StyleSheet` + токены;
  - admin: React 19 + TS, react-router 7, TanStack Query/Table, Tailwind 4 + токены;
- «API — только по `packages/contract`. Если эндпоинта нет — не придумывать, а оставить заметку для Jarvis». «Не трогать `apps/api` и `packages/contract`»;
- `zoomer-admin.md`: вместо «tarif/komissiya foizi» — «тарифы через зоны (`tariff_admin`), комиссии в контракте пока нет»; вход TOTP; роли из контракта;
- `zoomer-mobile.md`: офлайн-очередь и повторы — `mobile` §5.1; интервалы геолокации из контракта (3–5 с с заказом, 10–15 с без); push только с `orderId`;
- в оба: «Node 24.11+, pnpm через Corepack», команды проверки из корневого `AGENTS.md`, «никаких ключей в `app.json`», «карты — MapLibre + `/v1/geo/*`, Yandex не используем»;
- новый `zoomer-backend.md` для `apps/api`: NestJS 11, контракт как спецификация, контрактные тесты, `/v1/test/*` только на staging.

---

## 5. Дизайн «как в Yello»: тема и токены в коде
Дизайн-план и экраны — у Эллы (`design-plan-yello.md`). Здесь только как это живёт в коде. **Решение Мухаммада:** макеты в Figma правят партнёры вместе с Claude, команда даёт только итоговые решения в документах. Поэтому полных таблиц токенов у Эллы нет, финальные значения ждут партнёров (Ella §0).

### 5.1 Что лежит в `figma-yello/`
11 PNG:
- `00-cover`;
- `01-brand-design-system-section` (4380×2480);
- `02-brand-board` — цвета Light/Dark, шкала Inter, тени и радиусы;
- `03-components` — кнопки 7 типов × 2 размера, поля в 5 состояниях, чипы, бейджи, таб-бар, статус-бар, логотип, элементы карты;
- `04-icons`, `05-map-city-light-dark`, `06-media-placeholders`;
- `10-client-01-home`, `11-driver-d5-incoming-request`, `12-taxi-c1-booking-tariffs`, `13-key-screens-side-by-side`.

Метаданные узлов — `yello-ref/copy-0-1-metadata.xml`. Экраны 10–12 — искажённые макеты внутри обложки, размеры с них не снимаются (Ella, разбор §5).

### 5.2 Хватает ли данных для темы и токенов
| Что | Есть | Чего не хватает |
|---|---|---|
| Цвета Light/Dark | ✅ все семантические Variables с двумя значениями (Ella, разбор §5) | имена режимов |
| Контраст | ✅ расчёт и замены у Эллы | финальная палитра Zoomer (бренд №30) |
| Типографика | ✅ 10 стилей Inter | минимум 13 sp у пассажира и 14 sp у водителя (Ella §5, этап 0) |
| Тени | ✅ 4 Elevation | упрощение под дешёвые Android |
| Радиусы | ⚠️ только подписи 12/16/24/28 | коллекция `radius/*` (№91, скриншот партнёров) |
| Отступы, размеры | ❌ | `space/*`; пока шаг 4 (0…32) и 48/56 dp |
| Sun | ❌ | третий режим рисуют партнёры (Ella §5, этап 0); до них — мой черновик в 5.3 |

**Вывод:** `packages/tokens` v0 собираем **без вызовов Figma**. Недостающее закроют скриншот Local variables от партнёров (№91) и их режим Sun.

### 5.3 Как стилизовано сейчас и как будет
**Сейчас:**
- мобильные: `StyleSheet.create` в каждом экране; 38 разных hex в passenger и 25 в driver, около 500 вхождений; около 300 числовых `fontSize` (от 10 до 96); эмодзи вместо иконок; системный шрифт; `userInterfaceStyle: "light"`;
- admin: утилиты палитры Tailwind (`gray-900`, `yellow-400`, `blue-500`…).

**Будет: `packages/tokens`.**
- **Источник — `tokens.json`** (формат W3C Design Tokens), три слоя:
  1. `primitive` — палитра;
  2. `semantic` — имена 1:1 с Variables Yello: `bg/canvas|surface|subtle`, `text/primary|secondary|inverse`, `border/default`, `brand/primary|accent|accent-soft|cyan`, `status/*` и `*-soft`, `eco/*`, `map/land`. Плюс наши `text/on-accent`, `focus/ring`, `overlay/scrim`;
  3. `mode` — `light`, `dark`, `sun`.

  Отдельно:
  - `space/*`;
  - `radius/*` (`sm` 8, `card` 12, `float` 16, `sheet` 24, `modal` 28, `full`);
  - `size/*` (`touch-min` 48, `button-md` 48, `button-lg` 56, `icon` 24, `otp-cell` 44 — код из SMS, 6 ячеек, `handover-cell` 64 — код вручения, 4 ячейки; Ella §4.3);
  - `type/*` (Inter; минимум 13 sp, `driver`-шкала с минимумом 14);
  - `elevation/*`.
- **Генерация** (Style Dictionary или свой скрипт ~100 строк):
  - `native.ts` — типизированные `themes.light | dark | sun` для RN;
  - `tokens.css` — переменные по `[data-theme]` и блок `@theme` для Tailwind 4, чтобы в admin были классы `bg-surface`, `text-secondary`;
  - `map-colors.json` — для вариантов `style.json` MapLibre в `infra/`.
- **Проверка в CI:** скрипт считает контраст объявленных пар во всех режимах (текст ≥ 4,5:1, иконки и границы ≥ 3:1) и падает при нарушении.
- **Синхронизация:** Figma правят партнёры, поэтому предлагаю одно направление: Variables партнёров → экспорт JSON плагином → PR в `tokens.json`. Обратно в Figma не синхронизируем (вопрос Э-2). Экспорт плагином лимит коннектора не тратит.
- **RN (`packages/ui`):**
  - `ThemeProvider`, `useTheme()`, `makeStyles(theme => StyleSheet)`;
  - режим хранится в Zustand + MMKV. Driver: Sun по умолчанию, Dark ночью. Passenger: Light, Sun по №98, Dark в MVP нет (№33);
  - Inter через `expo-font` (400/500/600/700), проверить глифы `oʻ`/`gʻ` (U+02BB);
  - иконки: цель у Эллы — набор Yello (88 шт., 24 px); до ответа по правам (№90) временно `lucide-react-native`, тот же набор, что `lucide-react` в admin.
- **Admin:** Light (Dark по желанию), токены через `@theme`, компоненты по мотивам Yello, десктоп от 1366×768 (№96, Ella §3.3), своя шкала (строка 40–44 px, текст 14).
- **Перенос вёрстки из `legacy/`:**
  - lint-правило против hex и числового `fontSize` в `apps/*`;
  - кодмод частых серых: `#111827 → text.primary`, `#6B7280 → text.secondary`, `#E5E7EB → border.default`, `#F9FAFB → bg.canvas`, `#F3F4F6 → bg.subtle`.
- **Объём:** токены, генерация и `ThemeProvider` — 3–4 дня, кодмод — 1 день. Это есть в строке «Дизайн-система» у Edit.

**Черновое соответствие (финальные значения Sun — от партнёров, проверка контраста — Элла):**
| Токен | Light (Yello) | Dark (Yello) | Sun (черновик) |
|---|---|---|---|
| `bg/canvas` | #F8FAFC | по экрану D5 | #FFFFFF |
| `bg/surface` | #FFFFFF | #121A2B | #FFFFFF + граница |
| `text/primary` | #111827 | #F1F5F9 | #0B1220 |
| `text/secondary` | #64748B | #94A3B8 | #334155 |
| `border/default` | #E2E8F0 | #26324A | #64748B (≥ 3:1) |
| `brand/accent` | #2563EB | #3B82F6 → пересчитать (≈#2563EB) | #1D4ED8 |
| `status/success` (белый текст) | #15966A → ≈#047857 | #22C38A → тёмный текст | ≈#047857 |
| `status/error` | #DC5252 → ≈#B91C1C | #F07171 | ≈#B91C1C |
| `status/warning` | #D99A28 → тёмный текст или ≈#B45309 | #F0B44A + тёмный текст | тёмный текст на #F59E0B |
| `brand/cyan` | #38BDF8 только с тёмным текстом | — | не для текста |

### 5.4 Вызовы Figma (бюджет ≈8 в месяц; в этой задаче вызовов не было)
- **Токены: 0.** Цвета, стили и тени уже получены (5 вызовов Эллы раньше), радиусы и отступы — по скриншоту №91. 1 `get_variable_defs` — только если скриншота не будет, и по фрейму оригинала с привязанными `space/*` и `radius/*`.
- **Экраны:** в копии Мухаммада только 3 искажённых макета, остальные ~74 экрана — в оригинале без доступа (№62, №92). **До доступа вызовы тратить не на что.** После доступа, по приоритету:
  1. Id узлов: 0 вызовов, если партнёры пришлют ссылки с `node-id`; иначе 1 `get_metadata`.
  2. `get_design_context` по **08 Shared Components** (карточка заказа, навигационный баннер, ввод кода) — 1.
  3. **Taxi C1** в оригинальном фрейме — 1.
  4. **Driver D5** — 1.
  5. **Курьер:** ввод кода вручения и забор с фото — 1.
  6. По остатку: D4 (онлайн), экран SMS-кода — 1–2.

  `get_design_context` отдаёт и разметку, и картинку, поэтому отдельный `get_screenshot` не нужен. Картинки целых потоков бесплатно снимаются в публичном просмотрщике.
- **Итого: 4–5 обязательных + 1–2 по остатку, резерв 2–3. Без доступа к оригиналу — 0.** Элла для своего плана Figma не открывала, макеты правят партнёры. Эти вызовы нужны только разработке, чтобы снять разметку итоговых экранов. Окончательный приоритет за Эллой.

---

## 6. Открытые вопросы

**К Мухаммаду (через S.I.A), от них зависит вся оценка.** Сводный список ведёт S.I.A: `voprosy-dlya-muhammada.md`, раздел 13. Актуальные формулировки и ответы — там, здесь вопросы оставлены для контекста, с номерами из сводного списка.
1. **«Доставка» — это доставка еды из ресторанов (как в коде) или посылки A→B (как в брифе и контракте)?** Или и то и другое, и тогда что в MVP? (№99)
2. **Zoomer — суперапп, как Yello (такси, доставка, рестораны, аптека, маркет)? Если да, в какой фазе появляются маркетплейс и оплата картами или кошельками?** (№100)
3. Бренд: оставляем жёлтый из кода (иконка пассажира, кнопки) или идём от navy/blue Yello? (№30)
4. Admin: нужны ли «Пассажиры», «Отчёты» и «Дашборд»? В контракте нет эндпоинтов списка пассажиров и статистики, это ПДн (X). (№109)
5. Стек admin: оставляем выбранный вами Vite + Tailwind (рекомендую) вместо Refine + AntD из брифа? (№110)
6. Одобрение инфраструктуры (провайдер и бюджет) — без него гео-спайк только локальный (§1.5). (№34)

Действия, которые может сделать только Мухаммад (ключ Yandex, git и публичность репо, разосланные APK, Play App Signing, 2FA, старый бэкенд на `:8080`), — X §6 и пункты С1–С8 сводного списка. Yandex Maps не используем, поэтому ключ просто отзываем, а не ограничиваем. Вопросы по мобильным приложениям (гостевой режим, тарифы, заработок, документы, аккаунты сторов, U+02BB) — у Edit (§6), не дублирую.

**К Edit (mobile):**
1. Подходит ли `packages/tokens` → `ThemeProvider`/`useTheme()`/`makeStyles` в `packages/ui` на `StyleSheet`, или берём Unistyles/NativeWind?
2. Каталог pnpm: выравниваем React у admin на версию Expo (19.2.3) и держим React в общих пакетах через `peerDependencies` — согласен?
3. Иконки: временно `lucide-react-native` (как в admin) до №90?
4. Тема водителя: Sun по умолчанию и Dark вручную или по времени суток? Храним в MMKV?
5. Inter через `expo-font`: рост APK на 4 начертания допустим? Есть ли `oʻ`/`gʻ` (U+02BB) на дешёвых Android?
6. Кодмод серых при переносе вёрстки из `legacy/` — делаешь сам или мне подготовить скрипт?
7. Согласен с `legacy/driver`, `legacy/passenger` в монорепо (только чтение, без `android/`, удаляем после переноса) вместо отдельного архива?

Вопрос про `node-linker=hoisted` снят: спайк показал, что режим isolated работает (§4.3).

**К Элле (дизайн).** Сверено с `design-plan-yello.md`. Сняты как отвеченные: значения Sun (рисуют партнёры, этап 0), минимальный размер текста (13 и 14 sp), чужие строки в коде (Ella §2.1, перенёс в §1.2 и §4.5), формат денег, ячейки кодов, экран «геолокация запрещена», ветка Б.
1. Бренд для токенов v0 до №30: собираю на navy/blue Yello или на жёлтом `#FACC15` + синем `#1D4ED8` из кода?
2. Figma правят партнёры: согласна на одно направление «Variables партнёров → экспорт JSON → PR в `tokens.json`» без обратной синхронизации? Попросишь партнёров отдавать экспорт Variables?
3. Оставляем имена Variables Yello как семантические токены и добавляем `text/on-accent`, `focus/ring`, `overlay/scrim`?
4. Отступы шагом 4 и радиусы `8 / 12 / 16 / 24 / 28 / full` берём до скриншота №91?
5. Подписи таб-бара у тебя 12–13 sp (§3.1), а минимум — 13 sp (этап 0): ставим 13? Отрицательный tracking Inter на Android оставляем?
6. Тени на дешёвых Android: только `elevation` 1/2/3 или плоские карточки с границей?
7. Admin: те же семантические токены, только Light, текст 14, строка таблицы 40–44 px?
8. Приоритет вызовов Figma из 5.4 (Shared Components → C1 → D5 → курьер → D4/SMS) совпадает с твоим? Попросим партнёров прислать ссылки с `node-id`?
9. До ответа по правам на иконки Yello (№90) в коде временно Lucide. В макетах партнёров остаются иконки Yello — расхождение на это время допустимо?
