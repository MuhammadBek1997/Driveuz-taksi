# Zoomer: техническое задание на backend

**Для:** внешний backend-разработчик · **Подготовил:** Grok Bot для S.I.A (по задаче Мухаммада) · **Дата:** 21.10.2026 · **Статус:** черновик 1, на согласование

> **Как читать.** Это ТЗ, не код. **Источник истины по API — машиночитаемый контракт `contract/` v0.3.2** (`openapi.yaml`, `asyncapi.yaml`, `schemas/*.json`, `state-machine.json`). Пояснения к нему — `api-ws-contract-draft.md`. Если ТЗ и контракт расходятся, прав контракт, а расхождение заводится как вопрос (раздел 12). Всё, чего в контракте нет, помечено **`TODO 0.4`**: это предложение для следующей версии контракта, его оформляет Jarvis вместе с правкой markdown (правило README: спецификации и markdown меняются в одном PR).
>
> **Пометки:** **[ДОП]** — допущение, нужно подтвердить; **[ОТКР]** — решение не принято; **[Q-N]** — ссылка на вопрос из раздела 12; **№N** — вопрос из `voprosy-dlya-muhammada.md`.

Связанные документы: `zoomer-brief.md` (продукт, право, стек), `infra-devops-draft.md` (хостинг, бэкапы, CI), `security-review-draft.md` и `existing-code-review-security.md` (безопасность), `qa-contract-test-cases.md` и `qa-test-strategy-draft.md` (тесты), `existing-code-review.md` (монорепо, старый код), `mobile-architecture-draft.md` (клиенты), `zoomer_market_yangiyer_khavast.md` (рынок).

---

## 1. Цели и границы

### 1.1 Цель
Один backend для платформы-агрегатора Zoomer: городское такси, межгород, доставка посылок, в дальнейшем другие выездные услуги. Каналы заказа: приложение клиента, приложение исполнителя «Zoomer Partner», операторская (заказ по телефону), позже Telegram (фаза 1.5).

### 1.2 География
- По документам команды старт — **г. Янгиер и Хавастский район Сырдарьинской области**; г. Ташкент включается фича-флагом после заключения юриста (бриф §1, «Регион»). В постановке этой задачи сказано «Tashkent first». **Это расхождение, см. [Q-1].** Backend не должен зашивать регион: зоны, тарифы, маршруты и зона обслуживания — данные (PostGIS), а не код.

### 1.3 Что входит
| Блок | Состав |
|---|---|
| Ядро | Auth (OTP, JWT, ops-вход с TOTP), профили, устройства, `/v1/me/state`, единая модель заказа, машины состояний, диспетчеризация, WS-реалтайм, звонки/чат заказа, жалобы, споры, аудит |
| Услуги | **Такси** (контракт 0.3.2: фикс. цена) + **такси с торгом** (новое), **межгород-попутчики** (новое), **доставка** (контракт 0.3.2, без изменений), каркас для **трезвого водителя, шиномонтажа на выезд, вскрытия авто** (новое, только модель и конфиг) |
| Гео | `/v1/geo/*` поверх своих OSRM, Nominatim, справочника ориентиров и зон; раздача PMTiles через Caddy; **без Yandex Maps** (решение Мухаммада) |
| Деньги | Наличные, внутренний леджер (комиссия, баланс исполнителя), каркас под карту (Payme/Click) и фискализацию |
| Ops | API для админки: очередь заказов, назначение, исполнители, верификация, зоны, тарифы, ориентиры, жалобы, споры, аудит |

### 1.4 Что не входит (в этой версии ТЗ)
Мобильные приложения и админка (фронтенд); ресторанный маркетплейс и панель мерчанта (№99–100 не решены); автоматические выплаты; маскировка номеров у конкретного провайдера (каркас есть, провайдер №43, §9 п.1 контракта); биометрия и селфи (не храним, контракт §7).

### 1.5 Стек (обязателен)
Node.js **24.11+** (CI закреплён на 24.x, у Edit замер на 24.21.0), TypeScript, **NestJS 11** (модульный монолит: REST + WS-gateway `@nestjs/platform-ws`, чистый WebSocket RFC 6455), **PostgreSQL 16 + PostGIS**, **pg-boss** (очереди, таймеры, ретраи, outbox), монорепо **pnpm + Turborepo**, **Docker Compose** на **UzCloud**, **Caddy** (TLS, прокси, раздача PMTiles с Range), self-hosted **MapLibre/PMTiles, OSRM, Nominatim** (только за `/v1/geo/*`, наружу не публикуются), S3 UzCloud для фото. Redis в MVP не нужен (решение Jarvis); путь роста — Redis GEO и вынос WS/dispatch в отдельные процессы.

---

## 2. Роли

### 2.1 Аудитории токенов (контракт §1, §7)
`aud = client | executor | ops`. Токен чужой аудитории → `401 TOKEN_AUDIENCE_MISMATCH`; чужая роль в своей аудитории → `403 FORBIDDEN`; чужой объект → `404`.

| Роль | Кто | Источник в контракте | Новое |
|---|---|---|---|
| **client** | пассажир такси / межгорода, отправитель доставки, заказчик выездной услуги | `Role.client`; `Payer.passenger/sender` | для межгорода — «пассажир брони»; для услуг — «заказчик» (та же роль) |
| **recipient** | получатель посылки, без аккаунта, только SMS с кодом | `Payer.recipient`, `CallTarget.recipient` | — |
| **executor** | водитель / курьер, одно приложение, режимы задаёт админ | `Role.executor`, `ExecutorMode` | режимы `intercity_driver` и сервисные, навыки — `TODO 0.4` |
| **operator** | приём телефонных заказов, назначение, отмены, жалобы | `OpsRole` | — |
| **supervisor** | старший смены: принудительные переходы, споры, блокировки, аудит, evidence-export | `OpsRole` | модерация торга и попутных поездок |
| **landmark_editor** | справочник ориентиров | `OpsRole` | — |
| **tariff_admin** | зоны и тарифы | `OpsRole` | конфиги услуг, правила торга и цены за место |
| **driver_verifier** | очная верификация исполнителей | `OpsRole` | подтверждение навыков (skills) |
| **admin** | супер-администратор; = supervisor для операционных действий, но без аудита и evidence-export (Q-75) | `OpsRole` | — |
| **system** | таймеры, автопереходы | `Actor.system` | — |

Мерчант — вне скоупа.

---

## 3. Сущности и модель данных

### 3.1 Принцип расширяемости
Одна сущность **Order** для всех услуг + **ServiceType** с конфигом. Различия услуг живут в трёх подключаемых местах:
1. **PricingStrategy** — как получается цена: `fixed` (зона/маршрут/тариф, как в контракте), `bargaining` (торг), `per_seat` (цена за место).
2. **DispatchStrategy** — как находится исполнитель: `offer_sequential` (контракт: последовательные предложения, `T_offer`), `feed` (лента), `bids` (ставки исполнителей), `publish_and_book` (исполнитель публикует поездку, клиенты бронируют), `manual` (оператор).
3. **StateMachine** — набор статусов и переходов, описанный данными (как `state-machine.json`), с привязанными guard-проверками и side-effect-хуками.

Добавление новой услуги = новая запись ServiceType + (при необходимости) новый state-machine-описатель + payload-схема деталей, **без изменения ядра**. Код ядра (переходы, `version`, события `order.status`/`order.updated`, `allowedActions`, идемпотентность, аудит) общий.

> **Совместимость с контрактом.** В 0.3.2 `OrderType = taxi | delivery`, `ExecutorMode = taxi | delivery` — закрытые enum. Новые значения — изменение контракта (README, правило 2) → `TODO 0.4`. Существующие `taxi` и `delivery` сохраняют поведение 1:1.

### 3.2 Сущности (логическая модель)
| Сущность | Ключевые поля | Примечание |
|---|---|---|
| `users` | id (UUIDv7), phone (E.164), firstName, lastName?, language (`uz`/`ru`), hasApp, createdAt, blockedAt? | контракт `User` |
| `devices`, `sessions` | deviceId, platform, appVersion, pushToken(expo), refresh-hash, aud | ротация refresh, `REFRESH_REUSED` |
| `ops_users` | login, password-hash, TOTP-secret (шифр.), roles[] (`OpsRole`), IP-allowlist? | №64 |
| `executors` | userId, verificationStatus, verificationReason, allowedModes[], currentMode, online, block{reason}, rating, acceptance/completion rate, attributes (femaleDriver + согласие) | контракт `executor.json` |
| `vehicles` | executorId, марка, модель, цвет, госномер, seats (**новое**, для межгорода), лицензионная карточка (номер, регион, срок) | бриф: карточка и её регион |
| **`executor_skills`** (новое) | executorId, skill (`passenger_transport`, `intercity`, `parcel`, `sober_driver`, `tire_service`, `car_unlock`…), status (pending/approved/revoked), verifiedBy, verifiedAt, expiresAt?, evidenceNote | подтверждает `driver_verifier`; без фото документов (контракт §7) |
| `executor_positions` | executorId, geography, hdg, spd, ts (UPSERT, GiST) | контракт §7; «старше 2 мин недействительна» |
| `zones`, `landmarks`, `saved_places` | slug zoneId, polygon, kind; ориентиры; места пользователя | контракт `geo.json`, `places.json` |
| **`service_types`** (новое) | code, orderType, enabled, regions[], requiredSkills[], requiresVehicle (bool), pricingStrategy + params, dispatchStrategy + params, stateMachineId + version, detailsSchemaRef, timeouts (переопределяют `timeoutsSec`), лимиты, paymentMethods[], commission rule | редактирует `tariff_admin`, изменения в аудите; версия конфига фиксируется в заказе |
| `tariffs` | зона→зона матрица, маршруты, минималка, надбавки, округление | контракт `fares.json`; модель «ждёт Мухаммада» |
| `quotes` | quoteId (`q_…`), параметры, цена, expiresAt | контракт §4.3 |
| **`orders`** | id, shortNumber, type, serviceTypeCode + configVersion, status, version, source, createdBy, clientId, executorId?, pickup, dropoff, stops?, scheduledAt?, price (Money), pricingKind, payment{method, payer, status, cashChangeFrom}, options, dispute, timestamps, `details` (JSONB по схеме услуги) | контракт `order.json`; `details` для доставки = sender/recipient/parcel/handover |
| `order_events` | orderId, version, fromStatus, toStatus, actor, action, reason, at, clientActionId | журнал переходов (источник `order.status`) |
| `offers` | offerId, orderId, executorId, ttl, status, revokeReason | контракт `order.offer` |
| **`bids`** (новое) | см. §3.3 | торг |
| **`trips`** (новое) | см. §3.4 | межгород-попутчики |
| **`seat_bookings`** (новое) | см. §3.4 | бронь мест |
| `photos`, `handover_codes` (только хеш), `disputes`, `complaints`, `ratings`, `chat_messages`, `call_sessions` | | контракт §4.8–4.9, §4.6 |
| `ledger_accounts`, `ledger_entries` | двойная запись: счёт исполнителя, комиссия платформы, наличные «на руках», корректировки | контракт §9 п.14: леджер не описан → `TODO 0.4` |
| `payments`, `refunds` | provider (`payme`/`click`), сумма в UZS, статус, fiscal receipt id | каркас; провайдер не выбран |
| `idempotency_keys`, `client_actions` | 24 ч / 7 суток | контракт §2 |
| `outbox` | события для WS / push / SMS | pg-boss; источник `/v1/test/outbox` на staging |
| `audit_log` | неизменяемый (append-only, права БД только INSERT/SELECT) | контракт `AuditAction` |

Требования к данным: UUIDv7; деньги — целые сумы (`Money {amount, currency:"UZS"}`), перевод в тийины — только в адаптере провайдера; время — UTC в БД, ISO-8601 с `Z` в API; координаты WGS84, `geography(Point,4326)`.

### 3.3 Торг (inDrive-подобный такси) — `TODO 0.4`
**Заказ:** `type: taxi`, `serviceType: taxi_bargain`, `pricingKind: bargaining` (**новое значение `PricingKind`**). Клиент создаёт заказ с `proposedPrice`. Сервер даёт подсказку `recommendedPrice` и **нижний предел** `minPrice` из тарифа (через `POST /v1/fares/estimate`); цена ниже `minPrice` → `422` (новый код `PRICE_BELOW_MINIMUM`, `TODO 0.4`).

**Сущность `Bid`:**
| Поле | Тип | Смысл |
|---|---|---|
| id | UUIDv7 | |
| orderId, executorId | UUID | |
| price | Money | цена исполнителя; `= proposedPrice` означает «согласен на вашу» |
| etaToPickupSec, distanceToPickupM | int | считает сервер (OSRM) |
| vehicle snapshot, executor rating | | для показа клиенту (без телефона и фамилии — как в контракте) |
| status | enum | `active`, `accepted`, `rejected`, `withdrawn`, `expired`, `superseded`, `void` |
| expiresAt | timestamp | |
| createdAt, clientActionId | | |

**Статусы ставки:** `active` → `accepted` (клиент выбрал) | `rejected` (клиент отклонил явно) | `withdrawn` (исполнитель отозвал) | `expired` (TTL) | `superseded` (исполнитель подал новую цену) | `void` (заказ отменён/истёк/выбрана другая ставка).

**Правила [ДОП, все значения — настройки ServiceType, Q-3]:**
- Видимость: **ставки видит только клиент заказа** (и персонал). Исполнитель видит свою ставку и факт «ставка принята / не принята», цены чужих ставок — никогда.
- Рассылка запроса: исполнителям с подходящим режимом и навыком в радиусе R (по умолчанию 3 км, расширение до 5 км через 60 с), онлайн, `approved`, без активного заказа. Запрос видит ограниченное число исполнителей одновременно (по умолчанию 20).
- TTL ставки: **60 с** (если клиент не выбрал — `expired`); TTL поиска (`T_bid_search`): **5 мин** в городе, затем `expired`, как `T_search` в контракте.
- Лимиты: исполнитель — **1 активная ставка на заказ**, до **3 ставок** на заказ всего (повтор = `superseded`), до **3 активных ставок** одновременно на разные заказы; цена ставки в коридоре `[minPrice; proposedPrice × 2]` с округлением как у тарифов (500 сум, контракт §1 **[ДОП]**); клиент видит не более **10 активных ставок** (лучшие по сочетанию цена/ETA/рейтинг).
- Клиент может **поднять** `proposedPrice` во время поиска (не чаще раза в 30 с, только вверх) — `order.updated` с `version+1` (это `price_change` по `versionRule`).
- Выбор: `accept` ставки — атомарно (одна транзакция с блокировкой заказа): заказ `bidding → assigned`, цена заказа = цена ставки, остальные ставки `void`, исполнителю — `order.status`, проигравшим — `bid.closed`. Если исполнитель уже занят/офлайн к моменту выбора → `409` (новый `details.rule: bid_not_available`), ставка `void`.
- Анти-фрод: частота ставок, ставки «на минималке» под много заказов, сговор (одни и те же пары клиент–исполнитель) — метрики и флаг для supervisor; автоблокировок нет (по аналогии с решением по жалобам, №108).
- Отказ исполнителя после принятия: как в контракте `assigned → searching` — здесь → обратно в `bidding` с исключением этого исполнителя; снижает рейтинг принятия.

### 3.4 Межгород-попутчики (BlaBlaCar-подобный) — `TODO 0.4`
> **Юридический риск (бриф §1):** продажа мест по фиксированному маршруту может быть квалифицирована как маршрутная перевозка; в брифе — «только после консультации», фаза 2. Модуль строится за фича-флагом `intercity_rideshare` и не включается в проде без решения [Q-4].

Это **отдельный режим**: не заказ, ищущий исполнителя, а поездка, которую публикует исполнитель.

**`Trip`** (поездка водителя): id, executorId, vehicleId, route (origin, destination, промежуточные остановки — опционально), `departureAt`, окно отправления (± мин), `seatsTotal` (≤ `vehicle.seats − 1`), `seatsAvailable` (вычисляемое), `pricePerSeat` (Money, в коридоре min/max по маршруту из тарифа), `confirmationMode` (`manual` | `auto`), опции (багаж, посылки, «только женщины» — [ОТКР]), status, version.

**Статусы `Trip`:** `draft` → `published` → `full` (мест нет) ⇄ `published` → `departed` → `completed`; `cancelled` (водителем/оператором) из `published`/`full`; `expired` (не отправилась в окно).

**`SeatBooking`** (бронь пассажира): id, tripId, clientId, seats (1..N, лимит [ДОП] 4), pickup/dropoff (точка или остановка поездки), price = seats × pricePerSeat, payment, status, version, `orderId` — **каждая бронь — это `Order` (`type: intercity_seat`)**, чтобы переиспользовать чат, звонки, жалобы, рейтинг, леджер.

**Статусы брони:** `requested` (при manual) → `confirmed` | `rejected` | `expired` (водитель не ответил за `T_confirm`, [ДОП] 15 мин, но не позже `departureAt − 60 мин`); при auto — сразу `confirmed`; `confirmed` → `boarded` → `completed`; `confirmed` → `cancelled_by_client` | `cancelled_by_driver` | `no_show`; `trip_cancelled` (каскад при отмене поездки).

**Правила [ДОП, Q-5]:**
- Места резервируются атомарно (`SELECT … FOR UPDATE` по trip, проверка `seatsAvailable`); при `requested` места держатся до решения водителя.
- Отмена клиентом: бесплатно до `departureAt − X ч` [Q-5], позже — по правилу (штраф/без возврата, решает Мухаммад). Отмена водителем: каскад `trip_cancelled` для всех броней, push+SMS, штраф/рейтинг водителю [Q-5].
- За `T_lead` (контракт: 60 мин для межгорода) — напоминание всем сторонам; посадка отмечается водителем по каждой брони (`boarded`/`no_show`, `no_show` не раньше `departureAt + T_noshow`).
- Поиск поездок: по городу/зоне отправления и прибытия, дате, числу мест; сортировка по времени и цене.
- Регион: точка подачи проверяется по региону лицензионной карточки водителя (бриф, ПКМ № 200).
- Связь с контрактом: существующий «межгород» (`RouteKind.intercity`, `pricing: fixed_route`, цена за машину) остаётся как вариант такси. Цена за машину или за место — контракт §9 п.7 [ОТКР], №18.

### 3.5 Будущие услуги (каркас, не MVP)
| ServiceType | Исполнитель | Навык | Авто исполнителя | Цена | Особенности деталей (`details`) |
|---|---|---|---|---|---|
| `sober_driver` (трезвый водитель) | водитель ведёт **машину клиента** | `sober_driver` | не нужно (`requiresVehicle: false`); исполнитель приезжает сам | fixed / bargaining [Q-7] | данные авто клиента (марка, номер, КПП), фото авто до/после (акт состояния), подтверждение передачи ключей; ответственность и страховка — [Q-7] |
| `tire_service` (вулканизатор на выезд) | мастер | `tire_service` | своё (с оборудованием) | fixed по прайсу + доп. работы с подтверждением клиента | тип авто/колеса, проблема, фото; «смета» как изменение цены через подтверждение клиента |
| `car_unlock` (вскрытие авто) | мастер | `car_unlock` | своё | fixed | **подтверждение права собственности** (техпаспорт на месте, фото — [Q-8]), повышенный аудит |

Общая машина для выездных услуг (`service_callout`): `searching → assigned → arrived → in_progress → completed`, плюс `cancelled`/`expired`, опционально `quote_pending` (мастер предлагает сумму после осмотра, клиент подтверждает). Это такси-машина с другими guard-ами — новая машина данными, не кодом.

---

## 4. API

### 4.1 Общие правила (из контракта, обязательны)
Все соглашения контракта §1–§3: `/v1`, camelCase, закрытые входящие DTO (`400 VALIDATION_FAILED`, `rule: unknown_field`), формат ошибки с `traceId`, приоритет ошибок, `Idempotency-Key` на создание (24 ч, отпечаток JCS), `clientActionId` на действия (7 суток), `expectedVersion` (`409 VERSION_CONFLICT`), курсорная пагинация, `426 UPGRADE_REQUIRED`, `429` с `Retry-After`, `x-roles`, `x-step-up`, `x-audit`, `x-rate-limit`. DTO NestJS сверяются со схемами контракта в CI (spec-first), `npm run validate` и `oasdiff`/`asyncapi diff` на PR.

### 4.2 Существующие эндпоинты (реализовать по 0.3.2 без изменений)
| Группа | Пути |
|---|---|
| Auth | `/v1/auth/otp/request`, `/otp/verify`, `/refresh`, `/logout`, `/telegram` (1.5); `/v1/ops/auth/login`, `/2fa`, `/step-up`, `/renew`, `/logout` |
| Профиль | `/v1/me`, `/v1/me/devices/{deviceId}/push-token`, `/v1/me/telegram`, `/v1/me/state`, `/v1/me/places[/{placeId}]` |
| Гео | `/v1/geo/search`, `/reverse`, `/route`, `/zones`, `/landmarks`, `/map-manifest` |
| Цена, заказы | `/v1/fares/estimate`, `/v1/orders`, `/v1/orders/{orderId}`, `/options`, `/cancel`, `/rating`, `/call`, `/messages`, `/photos`, `/handover-code/resend`, `/claim`, `/complaint`; `/v1/chat/templates`; `/v1/support/contact` |
| Исполнитель | `/v1/executor/me`, `/shift/online`, `/shift/offline`, `/mode`, `/offers/{offerId}/accept`, `/decline`, `/orders/{orderId}/actions`, `/locations` |
| Ops | `/v1/ops/orders[/{id}]`, `/assign`, `/cancel`, `/transition`, `/handover-code/unlock`, `/dispute`, `/dispute/resolve`, `/evidence-export`; `/v1/ops/executors[/{id}]`, `/live`, `/verification`, `/block`, `/unblock`; `/v1/ops/landmarks[/{id}]`, `/v1/ops/zones/{zoneId}`, `/v1/ops/complaints[/{id}]`, `/status`; `/v1/ops/audit` |
| Staging | `/v1/test/clock`, `/faults`, `/outbox`, `/config`, `/deps`, `/reset` (в проде отсутствуют физически, не только закрыты) |

### 4.3 Новое (`TODO 0.4`) — предложение путей
Принцип: те же соглашения, создание — через единый `POST /v1/orders` (новые ветки `oneOf` по `type`/`serviceType`), действия — через существующие `/actions` там, где это переход статуса.

| Метод и путь | Кто | Назначение |
|---|---|---|
| `GET /v1/services` | все | Список доступных ServiceType в точке (`near=`), с режимами цены, оплатами, лимитами (публичная часть конфига) |
| `POST /v1/fares/estimate` (расширение) | client, ops | + `serviceType`; для торга — `recommendedPrice`, `minPrice`; для межгорода — коридор `pricePerSeat` |
| `POST /v1/orders` (расширение) | client, ops | `type: taxi` + `pricing: bargaining` + `proposedPrice`; новые типы услуг |
| `PATCH /v1/orders/{id}/price` | client | Поднять `proposedPrice` (`expectedVersion`, `clientActionId`) |
| `GET /v1/orders/{id}/bids` | client (только автор), ops | Активные ставки |
| `POST /v1/orders/{id}/bids/{bidId}/accept` | client | Выбрать ставку → `{order}` |
| `POST /v1/orders/{id}/bids/{bidId}/reject` | client | Отклонить ставку |
| `GET /v1/executor/requests` | executor | Лента открытых запросов на торг рядом (без чужих ставок) |
| `POST /v1/executor/requests/{orderId}/bids` | executor | Подать/обновить ставку `{price, clientActionId}` → `{bid}` |
| `DELETE /v1/executor/bids/{bidId}` | executor | Отозвать ставку |
| `POST /v1/executor/trips`, `PATCH /v1/executor/trips/{id}`, `POST …/publish`, `POST …/cancel`, `POST …/depart`, `POST …/complete` | executor | Поездка-попутка |
| `GET /v1/executor/trips[/{id}]` | executor | Свои поездки и брони |
| `POST /v1/executor/trips/{id}/bookings/{bookingId}/confirm` / `reject` / `board` / `no-show` | executor | Решения по броням |
| `GET /v1/trips?from=&to=&date=&seats=` , `GET /v1/trips/{id}` | client | Поиск и карточка поездки |
| `POST /v1/trips/{id}/bookings` (Idempotency-Key) | client, ops | Бронь мест → создаёт `Order` `intercity_seat` |
| `POST /v1/bookings/{id}/cancel` (или `/v1/orders/{id}/cancel`) | client | Отмена брони |
| `GET /v1/executor/skills`, `POST /v1/ops/executors/{id}/skills` | executor / driver_verifier, supervisor | Навыки исполнителя |
| `GET/PUT /v1/ops/service-types/{code}` | tariff_admin, admin (step-up, аудит) | Конфиг услуги |
| `GET/PUT /v1/ops/tariffs…` | tariff_admin | Матрица тарифов, маршруты, коридоры цен (сейчас в контракте только `/v1/ops/zones/{id}`) |
| `GET /v1/ops/trips`, `POST /v1/ops/trips/{id}/cancel` | operator, supervisor | Модерация попуток |
| `GET /v1/executor/balance`, `GET /v1/executor/ledger` | executor | Баланс, комиссия, «наличные на руках» (№106) |
| `POST /v1/ops/executors/{id}/ledger/adjust` | supervisor (step-up, аудит) | Ручная корректировка/взаимозачёт |
| `POST /v1/payments/{provider}/callback` | провайдер | Вебхуки Payme/Click (подпись, IP-allowlist, идемпотентность) |

Новые enum-значения для 0.4: `OrderType` (+`intercity_seat`, `service_callout` или по услуге — [Q-2]), `OrderStatus` (+`bidding`), `PricingKind` (+`bargaining`, `per_seat`), `ExecutorMode` (+`intercity`, сервисные), `ExecutorAction` (+`board`, `no_show`…), `AllowedAction` (+`accept_bid`, `raise_price`, `confirm_booking`…), `AuditAction` (+`service_config_change`, `ledger_adjust`, `skill_change`), новые коды ошибок (`PRICE_BELOW_MINIMUM`, `BID_LIMIT_REACHED`, `SEATS_NOT_AVAILABLE`, `TRIP_NOT_BOOKABLE`). Добавление в закрытый enum — согласовать с Edit и Sara (README, правила 2–3).

### 4.4 WebSocket
Существующее (`asyncapi.yaml`, канал `/v1/ws`): конверт `{v, type, id, seq, ts, corrId, payload}`, `auth` → `hello`, `ping/pong`, `ack {upToSeq}`, `driver.location` (1–20 точек), события `order.status`, `order.updated`, `order.message`, `driver.location`, `order.offer`, `order.offer.revoked`, `executor.state`, `notice`, `sync.required`, коды закрытия `1012, 4400, 4401, 4403, 4408, 4409, 4426`; ops-канал `/v1/ops/ws` (`ops.complaint.created`). **Все команды — только REST** (`COMMAND_NOT_SUPPORTED_OVER_WS`); сервер не переигрывает пропуски, клиент ресинхронизируется через `/v1/me/state`.

Новое (`TODO 0.4`, все с `seq`):
| type | Кому | payload |
|---|---|---|
| `order.bid` | client-автор | `{orderId, bid}` — новая/обновлённая ставка |
| `order.bid.removed` | client-автор | `{orderId, bidId, reason: withdrawn\|expired\|superseded\|void}` |
| `bid.request` | executor (в радиусе) | `{orderId, pickup, dropoffZone, proposedPrice, distanceToPickupM, expiresAt}` — аналог `order.offer` без телефона |
| `bid.request.closed` | executor | `{orderId, reason: taken\|cancelled\|expired}` |
| `bid.status` | executor | `{bidId, orderId, status}` (accepted / not_selected) |
| `trip.updated` | executor-владелец, клиенты с бронью | `{tripId, version, changes}` (места, время, статус) |
| `booking.status` | обе стороны | статус брони (бронь = заказ → можно переиспользовать `order.status`, решение за Jarvis) |
| `executor.balance` | executor | изменение баланса (без `seq`-критичности — уточнить) |

В push по-прежнему не отправляем координаты, телефоны, тексты чата, коды и **цены чужих ставок** (контракт §5.6).

---

## 5. Статусы и переходы

Источник истины для `taxi` и `delivery` — `contract/state-machine.json` (переходы, роли, таймауты `timeoutsSec`, `allowedActions`, `deliveryAntiLoss`). Правило событий: каждая смена статуса → `order.status` с `version+1`; нестатусные изменения → `order.updated`. Любой переход вне машины → `409 INVALID_TRANSITION`. Новые машины описываются тем же форматом JSON и проверяются тем же `check-schemas.mjs`.

### 5.1 Такси с фиксированной ценой (контракт 0.3.2, без изменений)
```mermaid
stateDiagram-v2
    [*] --> searching
    [*] --> scheduled: scheduledAt
    scheduled --> searching: system, T_lead
    scheduled --> cancelled: client / operator
    searching --> assigned: executor accept / operator assign
    searching --> expired: T_search
    searching --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> searching: executor отказался / operator снял
    assigned --> cancelled: client / operator
    arrived --> in_progress: executor start
    arrived --> cancelled: client / executor no_show после T_noshow / operator
    in_progress --> completed: cash_received, затем complete / operator
    in_progress --> cancelled: только operator
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```

### 5.2 Доставка (контракт 0.3.2, без изменений)
Полная диаграмма — `api-ws-contract-draft.md` §6.2 (статусы `picked_up`, `arrived_dropoff`, `returning`, `returned`, `disputed`, фото, код вручения, спор). Реализовать строго по `state-machine.json#/machines` и `#/deliveryAntiLoss`.

### 5.3 Такси с торгом (`TODO 0.4`)
```mermaid
stateDiagram-v2
    [*] --> bidding: создан с proposedPrice
    [*] --> scheduled: scheduledAt [ОТКР: торг для предзаказа]
    scheduled --> bidding: system, T_lead
    bidding --> bidding: ставки, повышение цены (order.updated)
    bidding --> assigned: client accept_bid / operator assign
    bidding --> expired: T_bid_search без выбора
    bidding --> cancelled: client / operator
    assigned --> bidding: executor отказался (исключить его)
    assigned --> arrived: executor
    assigned --> cancelled: client / operator
    arrived --> in_progress: executor start
    arrived --> cancelled: client / executor no_show / operator
    in_progress --> completed: cash_received, complete
    in_progress --> cancelled: только operator
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```
Ставка (`Bid`):
```mermaid
stateDiagram-v2
    [*] --> active
    active --> accepted: client выбрал
    active --> rejected: client отклонил
    active --> withdrawn: executor отозвал
    active --> superseded: executor подал новую цену
    active --> expired: TTL
    active --> void: выбрана другая / заказ закрыт
    accepted --> [*]
    rejected --> [*]
    withdrawn --> [*]
    superseded --> [*]
    expired --> [*]
    void --> [*]
```

### 5.4 Межгород-попутчики (`TODO 0.4`)
Поездка (`Trip`):
```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> published: executor publish
    published --> full: мест не осталось
    full --> published: отмена брони
    published --> departed: executor depart
    full --> departed: executor depart
    published --> cancelled: executor / operator
    full --> cancelled: executor / operator
    published --> expired: system, окно отправления прошло
    departed --> completed: executor complete / system
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```
Бронь (`SeatBooking` = `Order intercity_seat`):
```mermaid
stateDiagram-v2
    [*] --> requested: confirmationMode manual
    [*] --> confirmed: confirmationMode auto
    requested --> confirmed: executor confirm
    requested --> rejected: executor reject
    requested --> expired: T_confirm
    requested --> cancelled: client
    confirmed --> cancelled: client (правило возврата) / executor / operator
    confirmed --> trip_cancelled: поездка отменена
    confirmed --> boarded: executor board
    confirmed --> no_show: executor, после departureAt + T_noshow
    boarded --> completed: поездка завершена
    completed --> [*]
    rejected --> [*]
    expired --> [*]
    cancelled --> [*]
    trip_cancelled --> [*]
    no_show --> [*]
```

### 5.5 Выездные услуги (каркас, `TODO 0.4`)
```mermaid
stateDiagram-v2
    [*] --> searching
    searching --> assigned: accept / assign / accept_bid
    searching --> expired: T_search
    searching --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> cancelled: client / operator
    arrived --> quote_pending: executor предлагает сумму (опционально)
    quote_pending --> in_progress: client подтвердил
    quote_pending --> cancelled: client отказался
    arrived --> in_progress: executor start
    in_progress --> completed: complete (+ cash_received)
    in_progress --> disputed: claim / ops (для sober_driver, car_unlock)
    disputed --> completed: resolve
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```

---

## 6. Оплата

| Тема | Что известно | Статус |
|---|---|---|
| Методы | В контракте 0.3.2 `PaymentMethod = cash` (единственное значение); `PaymentProvider = payme \| click` заложен. Бриф: «наличные + карта Payme или Click как опция». Свой ввод карты запрещён (PCI DSS, №27) — только страница/SDK провайдера | карта — `TODO 0.4`, провайдер и сроки [Q-10] |
| Наличные | `cash_received` — платёжное действие исполнителя, без него `complete` такси → `409 PAYMENT_PENDING`; сдача `cashChangeFrom` (Money) | есть в контракте |
| Плательщик | `Payer`: `passenger`, `sender`, `recipient`; оплата при `payer: recipient` — «ждёт Мухаммада» (контракт §9 п.4) | [Q-11] |
| Цена | Фиксируется в квоте (`quoteId`, `QUOTE_EXPIRED`); округление 500 сум **[ДОП]**; при торге — цена выбранной ставки; межгород — `seats × pricePerSeat` | модель тарифов — [Q-6] |
| Комиссия | Не определена (бриф вопрос 1, №1, №28). Леджер должен поддерживать: % от заказа, фикс за заказ, подписку/смену, 0% для первых водителей (предложение Ultron), разные правила на ServiceType | [Q-9] |
| Баланс исполнителя | При наличных деньги у водителя → долг по комиссии на его счёте. Предоплата баланса или периодический взаимозачёт; что делать при долге (блок выхода на линию по порогу?) | [Q-9]; выплаты/взаимозачёт в MVP вручную по реестру (бриф) |
| Оплата за место | Каждая бронь — отдельный платёж пассажира водителю (наличные при посадке **[ДОП]**); комиссия начисляется по брони при `completed`; при `no_show` — [Q-5] | [Q-5] |
| Возвраты | Для наличных — только корректировка леджера оператором/supervisor (аудит). Для карт — refund через провайдера, частичный/полный; источники: отмена брони по правилам, спор `compensated`, ошибка суммы (спор решает диспетчер, №28) | правила — [Q-12] |
| Компенсации доставки | `DisputeOutcome.compensated/courier_liable`; предел `declaredValue` и компенсации — №85–86 | ждёт Мухаммада |
| Фискализация | Обязательна для агрегатора (ПКМ № 200), онлайн-оплаты — чеки через ОФД с ИКПУ (бриф). Для наличных у самозанятых — [Q-13]. Отправка — фоновые задачи pg-boss с ретраями; статус чека в `payments` | интеграция — [Q-13] |
| Платное ожидание, штрафы | 3 мин бесплатно, дальше [ОТКР]; штрафы за отмену [ОТКР] (контракт §9 п.9) | [Q-12] |

Требования: все денежные операции — проводки двойной записи в одной транзакции со сменой статуса; суммы только целые UZS; вебхуки провайдера идемпотентны по id транзакции провайдера; сверка с провайдером ежедневно (pg-boss job) с отчётом расхождений.

---

## 7. Уведомления

| Канал | Применение | Требования |
|---|---|---|
| **WS** | Все события заказа (§4.4), основной канал при живом соединении | `seq` по пользователю, `ack`; offer без `ack` за 3 с → дубль high-priority push (контракт §5.5) |
| **Push** (Expo → FCM/APNs) | Когда нет WS: список событий контракта §5.6; новое — ставка получена (клиенту), ставка принята/не выбрана (исполнителю), новая бронь/бронь подтверждена/отменена, поездка отменена, напоминание за `T_lead` | без ПД, координат, текста чата, кодов и цен чужих ставок; в данных `{type, orderId, version}`; push-токен — `PUT /v1/me/devices/{id}/push-token`, инвалидировать по ответам Expo |
| **SMS** (Eskiz, резерв Play Mobile) | OTP; код вручения получателю; статусы клиентам без приложения (`notifyBySms`); новое — подтверждение/отмена брони межгорода [ДОП] | лимиты OTP по контракту §7 (3/15 мин, 10/сутки, IP, deviceId); alpha-name; шаблоны uz/ru; кто платит за SMS телефонным клиентам — №53 |
| **Telegram** | Фаза 1.5 (бот/Mini App) | токен только на backend |
| **Ops** | `/v1/ops/ws`: жалобы, «внимание» по заказам (`OpsOrderAttention`) + новое: торг без ставок N мин, бронь без подтверждения, поездка без пассажиров/не отправилась | |

Все внешние отправки — через **outbox** (запись в одной транзакции с событием) и pg-boss с ретраями и дедупликацией; провайдер недоступен → ретраи с backoff, алерт. На staging сообщения не уходят наружу, а видны в `/v1/test/outbox`.

---

## 8. Нефункциональные требования

| Тема | Требование |
|---|---|
| Доступность (SLA) | 99,5% в месяц для API и WS (≈3,6 ч простоя) **[ДОП, Q-14]**; плановые обновления с коротким простоем допустимы (№36), WS-клиенты получают `1012` |
| Задержки | REST p95 ≤ 300 мс, p99 ≤ 800 мс (без внешних вызовов); `fares/estimate` p95 ≤ 700 мс (OSRM); доставка WS-события от коммита до отправки p95 ≤ 1 с; подбор исполнителя (PostGIS `ST_DWithin` + KNN) ≤ 100 мс **[ДОП]**; оценка «назначение за N мин» — №37 |
| Масштаб | Цель MVP **[ДОП, Q-15]**: до 500 исполнителей онлайн, 2 000 одновременных WS, 20 000 заказов/сутки, локации 1 точка/4 с с заказом — на 1 VM 4 vCPU/8 ГБ (infra §1). Нагрузочный тест ×3 от цели. Архитектура должна позволять вынести WS и dispatch и добавить Redis без смены контракта |
| Консистентность | Переходы статуса — транзакция + блокировка строки заказа + `version`; атомарный выбор ставки и резерв мест; таймеры — задачи pg-boss, идемпотентные (повторный запуск не ломает); outbox для событий |
| Безопасность | Всё из контракта §7 и ревью X: ES256 JWT, refresh хешем с ротацией, ops — пароль + TOTP + step-up, IP-allowlist для админки (№64), RBAC по `x-roles`, `404` за чужой объект, номера только маскированные/прокси, код вручения хешем, лимиты OTP, CORS/CSP для админки, секреты вне репозитория, `pnpm audit` в CI, внешний пентест перед релизом (№70) |
| Аудит | Неизменяемый журнал по `AuditAction` + новые (конфиг услуг, тарифы, леджер, навыки, модерация попуток); кто, когда, что, причина, IP; доступ — supervisor |
| Локализация данных | **Все** данные (БД, бэкапы, WAL, логи, файлы, S3) — в Узбекистане у местного провайдера (UzCloud, infra L-1), хотя закон (ЗРУ-1125) строго требует это только для биометрии; зарубежные сервисы (Sentry, Expo Push) — только без ПД и после решения №46 |
| ПД | Минимизация; сроки хранения: треки 90 дней (предложение X), точки «на линии без заказа» не хранить; итоговые сроки — юрист (№65, №80, №84); маскирование телефонов и координат в логах |
| Логи | Структурированный JSON, `traceId`/`requestId` сквозной (REST, WS, задачи), без токенов, кодов, текстов чата; хранение в РУз; уровень и ротация по конфигу |
| Мониторинг | Prometheus + Grafana, Sentry (backend), Uptime Kuma (`/health`, WS, OSRM, Nominatim, PMTiles); метрики: RPS/ошибки/латентность, WS-соединения и разрывы, очередь pg-boss, время поиска/назначения, доля `expired`, ставок на заказ, время до выбора ставки, заполненность поездок, ошибки SMS/push/платежей; алерты: заказ без назначения > N мин, рост 5xx, отставание очереди, недоступность OSRM/Nominatim, место на диске |
| Бэкапы | Ежедневный `pg_dump` + WAL-архив (PITR), хранение 14 дней, шифрование, копия в другом ДЦ того же провайдера (infra); RPO ≤ 15 мин, RTO ≤ 4 ч **[ДОП]**; проверка восстановления ежемесячно с протоколом |
| Гео | OSRM недоступен → прямая × 1,3, `route.approx: true` (контракт §4.3); кэш маршрутов 1 ч; Nominatim и OSRM не доступны из интернета; еженедельная пересборка геоданных (workflow `geodata`) без простоя API |
| Окружения | local (Compose), staging (тестовые номера, `/v1/test/*`, фейковые SMS/push/платежи), production; миграции БД версионированы, откат описан |
| Тесты | Контрактные тесты Sara (`qa-contract-test-cases.md`) — зелёные; юнит-тесты машин состояний генерируются из JSON (все пары статус × действие × роль); интеграционные на реальном PostGIS; e2e WS-сценарии из `examples/ws/scenarios.json` |
| Документация | OpenAPI/AsyncAPI обновляются в том же PR; README по запуску; runbook (рестарт, восстановление, ротация ключей) |

---

## 9. Этапы и MVP

| Этап | Состав | Зависимости |
|---|---|---|
| **0. Каркас** | Монорепо, NestJS-модули (`auth`, `orders`, `dispatch`, `pricing`, `geo`, `realtime`, `ops`, `delivery`, `communication`, `ledger`, `notifications`), Compose, CI с валидацией контракта, staging с `/v1/test/*`, геоданные (OSRM, Nominatim, PMTiles) | хостинг и бюджет (№34) |
| **1. MVP (контракт 0.3.2)** | Auth, профиль, `/me/state`, гео, фикс. цены, такси (в т.ч. межгород `fixed_route` за машину), доставка с антипотерей, предзаказ, автоподбор + ручное назначение, WS, push, SMS, звонки/чат, жалобы, споры, ops API, аудит, наличные + простой леджер комиссии. **Модель Order/ServiceType/Executor skills закладывается сразу**, даже если услуг две | ответы блока 1 (№1–6), №99–100 |
| **1.1 Торг** | Контракт 0.4 (торг), `taxi_bargain` как отдельный ServiceType за флагом; возможность запускать фикс и торг параллельно по регионам | [Q-3], решение: торг вместо фикса или рядом |
| **1.5** | Telegram, карта (Payme/Click) + фискализация онлайн-оплат, второй SMS-провайдер | договоры с провайдерами |
| **2. Попутчики** | Trip/SeatBooking, поиск, бронь, оплата за место | **заключение юриста** [Q-4] |
| **3. Выездные услуги** | `sober_driver`, `tire_service`, `car_unlock` через конфиг + навыки | [Q-7], [Q-8] |

Оценку трудоёмкости даёт исполнитель после ознакомления (в документах есть только оценки мобайла и админки).

---

## 10. Критерии приёмки

**Общие**
1. `npm run validate` в `contract/` зелёный; DTO совпадают со схемами (CI-проверка); `oasdiff`/`asyncapi diff` не показывают несогласованных ломающих изменений.
2. Контрактные тесты Sara по 0.3.2 проходят на staging на 100% (кроме помеченных «ждёт решения»).
3. Для каждой машины состояний: все разрешённые переходы работают с нужными ролями, все неразрешённые дают `409 INVALID_TRANSITION`/`403`/`404` по приоритету ошибок; `allowedActions` в ответах совпадает с матрицей.
4. Повтор любого создания/действия с тем же `Idempotency-Key`/`clientActionId` возвращает байт-в-байт тот же ответ + `Idempotent-Replayed: true`; параллельные запросы не создают дублей.
5. Каждая смена статуса даёт ровно одно `order.status` с `version+1`; разрыв `seq` воспроизводимо лечится `/me/state`; рестарт сервера → `1012` и корректная ресинхронизация.
6. Таймеры (`T_offer`, `T_search`, `T_lead`, `T_noshow`, TTL ставок, `T_confirm`) срабатывают с точностью ±2 с и проверяются через `/v1/test/clock`.
7. Нагрузочный тест на целевых цифрах §8: p95 в пределах, нет утечек памяти за 2 ч, WS-фан-аут без потерь.
8. Чек-лист безопасности X пройден; телефонов, кодов, токенов нет в логах, WS-кадрах контрагента и push; `/v1/test/*` отсутствует в проде.
9. Бэкап восстановлен на чистой VM по runbook, время зафиксировано; данные и бэкапы физически в РУз.
10. Добавление тестового ServiceType (например, «вскрытие» за флагом) делается конфигом + JSON-машиной + схемой деталей, без правок ядра `orders`.

**Торг**
11. Клиент видит все активные ставки (≤ лимита) в реальном времени; исполнитель не может получить чужую ставку ни через REST, ни через WS, ни через push (негативные тесты).
12. Одновременный выбор двух ставок / выбор ставки исполнителя, ушедшего в другой заказ, — ровно один успех, остальные `409`; ставки `void` с уведомлением.
13. Лимиты ставок и коридор цен соблюдаются, нарушения — документированные коды ошибок.

**Попутчики**
14. Параллельные брони не превышают `seatsTotal` (тест на гонку 50 запросов); отмена поездки каскадно отменяет брони и уведомляет всех; правила возврата/штрафа применяются по конфигу.

**Деньги**
15. Сумма проводок леджера по каждому заказу = 0 (двойная запись); комиссия считается по правилу ServiceType; ручная корректировка только supervisor со step-up и в аудите.

---

## 11. Расхождения и риски, найденные при подготовке ТЗ

1. **Регион:** постановка «Tashkent first» vs документы: старт Янгиер + Хаваст, Ташкент — после юриста (бриф, рынок, №49). [Q-1]
2. **Торг vs фиксированная цена:** контракт строит цену на квоте (`quoteId`, `QUOTE_EXPIRED`, `PricingKind` без торга) и последовательных предложениях одному исполнителю (`T_offer` 15 с). Торг — другая модель диспетчеризации; нужен контракт 0.4. Решить, торг вместо фикса или рядом. [Q-3]
3. **Межгород:** в контракте межгород — вид такси (`RouteKind.intercity`, цена за машину, вопрос «за машину или за место» открыт, §9 п.7). Попутчики с ценой за место — новый режим и **юридический риск** (бриф: «маршрутная перевозка», фаза 2 после юриста). [Q-4]
4. **Закрытые enum** `OrderType`, `ExecutorMode`, `PricingKind`, `PaymentMethod` (`cash` only) — новые услуги и карта требуют изменения контракта, согласованного с Edit и Sara.
5. **Карта:** бриф и MVP-список упоминают «карта Payme или Click как опция», а в контракте 0.3.2 метод только `cash`; S.I.A рекомендует онлайн-оплату отдельным этапом (№100). [Q-10]
6. **Версия markdown:** `api-ws-contract-draft.md` в заголовке — «черновик v0.3.1», а спецификации — 0.3.2; README говорит, что проверка версии сверяет и заголовок markdown. Нужно проверить `npm run validate` (в этой задаче не запускалось).
7. **Трезвый водитель** — исполнитель без своего авто: текущая модель исполнителя подразумевает авто; нужен `requiresVehicle: false` и другие правила верификации.
8. **Навигация:** бриф упоминает deeplink в Yandex Navigator. Это не Yandex Maps API, но с учётом решения «без Yandex Maps» — уточнить, оставлять ли этот deeplink в Partner (к backend относится только конфиг ссылок). [Q-16]

---

## 12. Вопросы к Мухаммаду

Только решения, которых нет в документах. Допущения ТЗ выше помечены **[ДОП]** и действуют до ответа. Вопросы из `voprosy-dlya-muhammada.md`, на которые ответа ещё нет (особенно №1–6, 85–86, 99–100), остаются в силе и здесь не повторяются, кроме случаев, когда новый скоуп их меняет.

1. **Регион старта:** в задаче сказано «Tashkent first», а в брифе и плане — Янгиер + Хавастский район, Ташкент только после юриста. Где запускаемся первыми? Если Ташкент, то с какими водителями (карточки на г. Ташкент) и остаётся ли Сырдарья вторым этапом?
2. **Модель услуг в API:** согласны, что торг и бронь мест — новые значения в контракте 0.4 (`OrderStatus.bidding`, `PricingKind.bargaining/per_seat`, новые `OrderType`) с согласованием Edit и Sara? Или предпочитаете отдельную версию `/v2`?
3. **Торг:** торг заменяет фиксированные цены или идёт рядом (клиент выбирает «фикс» или «предложить цену»)? Утвердите параметры: TTL ставки (60 с), время поиска (5 мин), радиус (3→5 км), лимиты (1 активная ставка на заказ, 3 ставки на заказ, 3 одновременные на исполнителя, клиент видит до 10), коридор цены (от минимума тарифа до ×2), можно ли клиенту поднимать цену. Нужен ли минимум цены вообще?
4. **Попутчики и юрист:** запускаем ли продажу мест до заключения юриста (бриф: риск «маршрутной перевозки»)? Если нет — делаем модуль за выключенным флагом. Какие направления первыми (Янгиер/Хаваст ↔ Гулистан ↔ Ташкент)?
5. **Правила брони:** подтверждение водителем или автоматически (кто выбирает: водитель для каждой поездки или платформа)? Время на подтверждение? Бесплатная отмена клиентом — до скольких часов до отправления, что после (штраф, предоплата)? Что при неявке пассажира и при отмене водителем (штраф, рейтинг, блок)? Сколько мест можно забронировать одному клиенту?
6. **Тарифы и цены** (повтор №14–15 с учётом нового): кто задаёт коридор цены за место на межгороде, водитель свободно или в пределах, которые задаёт админ?
7. **Трезвый водитель:** нужен ли и когда? Кто отвечает за ущерб машине клиента (водитель, платформа, страховка)? Какие требования к водителю (стаж, категория, документы), как он добирается до клиента и обратно? Цена фикс, по времени или торг?
8. **Вскрытие авто и шиномонтаж:** кто исполнители (частные мастера, СТО)? Как подтверждаем, что клиент — владелец машины при вскрытии (документ на месте, фото, только оператор)? Прайс фиксированный или мастер называет цену после осмотра?
9. **Комиссия и баланс** (уточнение №1, №28 для нового скоупа): одинаковая комиссия для всех услуг или своя для торга, попутчиков и выездных услуг? При торге — процент от итоговой цены ставки? Что делаем при долге водителя по комиссии (порог, после которого нельзя выйти на линию)?
10. **Оплата картой:** в MVP только наличные (как в контракте) или карта нужна сразу? Какой провайдер (Payme, Click, Uzum) и есть ли договор? Для попутчиков нужна ли предоплата места картой (это сильно снижает неявки, но требует провайдера)?
11. **Доставка, `payer: recipient`:** где и когда курьер принимает деньги получателя (контракт §9 п.4, без ответа)?
12. **Возвраты и штрафы:** кто решает спор по сумме (в документах предложен диспетчер, №28)? Нужны ли платное ожидание после 3 минут и штрафы за отмену в такси и торге? Кто утверждает возврат (operator или только supervisor)?
13. **Фискализация:** кто выдаёт чек при наличных — агрегатор или самозанятый водитель? Какой ОФД и есть ли договор? Без этого не определить интеграцию.
14. **SLA:** устраивает ли доступность 99,5% в месяц и восстановление после сбоя за 4 часа с потерей не более 15 минут данных? Нужен ли ночной дежурный (№36)?
15. **Нагрузка** (уточнение №5): подходят ли целевые цифры для нагрузочного теста (500 исполнителей онлайн, 2 000 WS, 20 000 заказов в сутки)? Если старт в Ташкенте, цифры нужны другие.
16. **Навигация:** оставляем ли водителям кнопку «открыть в Yandex Navigator» (это не карты Yandex в нашем приложении), или только Google Maps / 2GIS / OSM-навигаторы?
17. **Кто модерирует** торг и попутные поездки (подозрительные цены, фейковые поездки): обычные операторы или только supervisor? Нужна ли премодерация поездки до публикации?
18. **Исполнитель с несколькими услугами:** может ли один водитель одновременно быть на линии для такси-торга и иметь опубликованную попутку на завтра? Предлагаем: опубликованные поездки не мешают линии, но за `T_lead` до отправления новые заказы не приходят.
