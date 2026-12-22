# Zoomer: ТЗ на backend суперприложения (все услуги)

**Для:** backend-разработчик · **Подготовил:** Grok Bot для Мухаммада · **Дата:** 26.10.2026 · **Статус:** черновик 1 (расширение `tz-backend.md` черновик 2 до полного суперприложения).

> **Продукт и домен (05.12.2026, решение S.I.A по поручению Мухаммада):** продукт называется **DriveUz** (бывш. Zoomer). Базовый URL API — `https://api.driveuz.uz/v1`, WS — `wss://api.driveuz.uz/v1/ws`; staging — `api.staging.driveuz.uz`. Контракт 0.4.2-draft — источник истины, мобильные приложения и админка приводятся к нему (расхождения текущего staging с контрактом — `/workspace/driveuz/staging-vs-contract.md`).
>
> **Как читать.** Это ТЗ, а не код. Основа — `tz-backend.md` (далее **ТЗ-1**) и машиночитаемый контракт `contract/` **v0.4.2-draft**. Всё, что там решено (стек, именование, коды ошибок, модель лимитов, машины состояний, межгород/попутчики, пункт о согласии водителя), здесь **переиспользуется без изменений**, а не переизобретается. Если этот документ, ТЗ-1 и контракт расходятся — прав контракт, расхождение заводится вопросом (раздел 16).
>
> **Пометки:**
> - **[ДОП]** — допущение автора, требует подтверждения;
> - **[0.4]** — уже есть в контракте 0.4.x-draft; рядом указан `operationId`;
> - **новое (контракт 0.5)** — эндпоинта/поля/кода/enum в контракте нет, вносится в 0.5 одним PR вместе с markdown (README контракта, правило 1);
> - **[ОТКР]** — решение не принято; **[Q-N]** — вопрос из раздела 16 этого документа; **ТЗ-1 [Q-N]** — вопрос из ТЗ-1.
>
> Файл `tz-backend.md` этим документом **не меняется**. `contract/` меняется только пакетом **удаления аккаунта** (05.12.2026, контракт **0.5.0-draft**, §6.10): всё, что в этом документе помечено «новое (контракт 0.5)» и не относится к удалению аккаунта, по-прежнему только описано и в контракт не внесено. Пункты удаления аккаунта помечены **[в контракте 0.5.0-draft]** и имеют `operationId`.

---

## Содержание
1. Обзор продукта и решения владельца
2. Каталог услуг, модули, общие принципы
3. Сущности (модель данных)
4. Роли и матрица прав
5. Общие правила API (переиспользуются из 0.4)
6. API по услугам
7. Машины состояний по услугам
8. Модели цены
9. Платежи, комиссии, выплаты, расчёты с партнёрами
10. Уведомления (push / SMS / WS)
11. Приложения и панели: что backend отдаёт каждой
12. Нефункциональные требования
13. Этапы (MVP → фазы)
14. Критерии приёмки по услугам
15. Сводка изменений контракта 0.5
16. Вопросы к Мухаммаду

---

## 1. Обзор продукта и решения владельца

**Zoomer** = «улучшенный Yandex Go + BlaBlaCar»: одно клиентское приложение для такси, доставки, маркетплейса магазинов, выездных автоуслуг и попутчиков; одно приложение исполнителя с навыками; приложение партнёра; веб-админка.

| Решение Мухаммада | Следствие для backend |
|---|---|
| Старт — **Янгиер и Хавастский район** (Сырдарьинская обл.) | Регион — данные (`regions`, зоны, тарифы, включённые услуги). Ташкент и др. — настройкой |
| Расширяем API в **`/v1`, без `/v2`** | Только совместимые добавления (README контракта, правило 2). Новые значения enum — изменение контракта 0.5 |
| **Обычное такси — фиксированная цена** | `taxi` с `pricingMode: fixed` по умолчанию; квота `quoteId` (ТЗ-1 §7) |
| **Торг «как inDrive» для такси** — указан как отдельная услуга | **Конфликт** с решением 22.10 («торг только в межгороде»). Проектируем как отдельный режим `taxi` + `pricingMode: bargaining` за **региональным флагом** `taxiBargaining` (по умолчанию выключен). См. §6.6 и **[Q-1]** |
| Попутчики как BlaBlaCar: цена за место **или бесплатно**; пассажир может предложить **меньшую цену**, водитель принимает/отклоняет | Расширение 0.4: `pricingMode: free`, встречное предложение по опубликованной поездке (закрывает §9 п.22 контракта в части «торг в пути B»). §6.7 |
| Водитель, регулярно возящий пассажиров ради дохода, **сам получает лицензию**; согласие — галочка при публикации поездки; хранится дата, версия правил, `firstTripId`, IP, устройство | Без изменений из ТЗ-1 §3.6 / контракта 0.4 (`getRideshareDriverPolicy`, `acceptRideshareDriverPolicy`) |
| Стек: NestJS 11, PostgreSQL 16 + PostGIS, pg-boss, Docker Compose на UzCloud, Caddy, MapLibre/PMTiles, OSRM, Nominatim за `/v1/geo/*`, **без Yandex Maps** | Обязателен (ТЗ-1 §1.3). Redis в MVP не нужен |
| Лимиты: API — на пользователя/устройство/исполнителя; Caddy — только грубый per-IP | `429 RATE_LIMITED` + `Retry-After` + `retryAfterSec`; окна скользящие, «сутки» = 86 400 с; идемпотентные повторы не засчитываются (Q-96/Q-97 контракта) |

### 1.1 Границы
- **Входит:** backend всех услуг §2, API для четырёх фронтендов, леджер, выплаты по реестру, интеграции SMS/push/платёжных провайдеров (по фазам).
- **Не входит:** фронтенды (приложения, админка), дизайн экранов согласия, юридические тексты, сам договор с партнёрами и провайдерами, ресторанная доставка еды с кухней [ДОП: маркетплейс §6.4 покрывает магазины, аптеки, хозтовары, цветы; рестораны — та же модель позже, **[Q-12]**], биометрия.

---

## 2. Каталог услуг, модули, общие принципы

### 2.1 Каталог услуг

| # | Услуга | `ServiceType` (код) | Агрегат | Цена (`pricingMode`) | Подбор (`DispatchStrategy`) | Навык исполнителя | Контракт |
|---|---|---|---|---|---|---|---|
| 1 | Такси | `taxi` | `Order` | `fixed` | `offer_sequential` / `feed` / `manual` | `taxi` | [0.4] |
| 2a | Доставка легковым курьером | `delivery` + `vehicleClass: car` | `Order` | `fixed` | как такси | `courier_car` | [0.4] (класс — новое 0.5) |
| 2b | Доставка мото-курьером | `delivery` + `vehicleClass: moto` | `Order` | `fixed` | как такси | `courier_moto` | новое (контракт 0.5) |
| 2c | Грузовая доставка | `cargo` | `Order` | `fixed` (+ грузчики, ожидание) | `offer_sequential` / `manual` | `cargo` | новое (контракт 0.5) |
| 3 | Маркетплейс | `marketplace` | `MarketOrder` → дочерний `Order(delivery)` | `catalog` | партнёр собирает → курьер по `delivery` | партнёр + `courier_*` | новое (контракт 0.5) |
| 4 | Выездной шиномонтаж | `tire_service` | `Order` | `fixed` (выезд) + смета на месте | `offer_sequential` | `tire_master` | каркас в ТЗ-1 §3.7, новое (контракт 0.5) |
| 5 | Перегон / «трезвый водитель» | `car_ferry` [ДОП: код вместо `sober_driver` из ТЗ-1; см. [Q-9]] | `Order` | `fixed` | `offer_sequential` | `ferry_driver` | каркас ТЗ-1, новое (контракт 0.5) |
| 6 | Такси с торгом | `taxi` + `pricingMode: bargaining` | `Order` + `TaxiBid` | `bargaining` | `bids` | `taxi` | новое (контракт 0.5), флаг региона, [Q-1] |
| 7a | Межгород: запрос с торгом | `intercity` | `IntercityRequest`/`Bid` | `bargaining` | `bids` | `rideshare` (не режим) | [0.4] |
| 7b | Межгород: поездка водителя | `intercity` | `Trip`/`SeatBooking` (+ `BookingProposal`) | `per_seat` / `free` | `publish_and_book` | `rideshare` | [0.4]; `free` и встречная цена — новое (контракт 0.5) |

Публичная часть — `GET /v1/services?near=` (`listServices`) [0.4]; в 0.5 `ServiceConfig` расширяется вариантами для новых услуг и полем `pricingModes[]` (см. §8).

### 2.2 Модули backend (NestJS, модульный монолит)
Все модули ТЗ-1 §2.2 сохраняются (`auth`, `users`, `catalog`, `geo`, `pricing`, `orders`, `dispatch`, `intercity`, `delivery`, `executors`, `realtime`, `communication`, `ratings`, `complaints`, `support`, `ledger`, `payments`, `fiscal`, `notifications`, `ops`, `promo`, `test`). **Добавляются:**

| Модуль | Ответственность |
|---|---|
| `skills` | Навыки исполнителя, требования к документам по навыку, верификация по навыку, допуск к услуге |
| `documents` | Загрузка документов исполнителей и партнёров (S3 UzCloud, шифрование, сроки действия, напоминания об истечении) |
| `partners` | Партнёры (магазины, аптеки, хозтовары, цветы), точки продаж (`stores`), сотрудники партнёра, график работы, онбординг, договор/реквизиты |
| `catalog_market` | Категории, товары, варианты, цены, остатки, фото, импорт CSV/XLSX, модерация карточек |
| `cart` | Корзина клиента (одна точка продаж на корзину [ДОП]) |
| `market_orders` | Заказ маркетплейса, приём/сборка партнёром, замены/отсутствие, связь с доставкой |
| `cargo` | Параметры груза, класс кузова, грузчики, ожидание погрузки |
| `field_services` | Общая машина выездных услуг (шиномонтаж, перегон): смета на месте, акты, фото до/после |
| `bargaining` | Ставки водителей на заказ такси в режиме торга (переиспользует механику `intercity` ставок) |
| `settlements` | Расчёты с партнёрами и исполнителями: периоды, реестры выплат, акты сверки |
| `disputes` | Единые споры по всем агрегатам (расширение спора доставки) |
| `reports` | Отчёты админки (выгрузки CSV/XLSX через фоновые задачи pg-boss) |

### 2.3 Общие принципы (из ТЗ-1, без изменений)
- **Городские услуги — один агрегат `Order`** + `ServiceType` с конфигом; различия — `PricingStrategy`, `DispatchStrategy`, машина состояний из данных (формат `state-machine.json`), схема `details` (JSONB) на услугу. Новая городская услуга = запись + JSON-машина + схема `details` + значение enum; ядро `orders` не меняется (ТЗ-1 критерий 10).
- **Межгород — отдельный агрегат** (`IntercityRequest`/`Bid`/`Trip`/`SeatBooking`), как в 0.4.
- **Маркетплейс — отдельный агрегат `MarketOrder`** [ДОП]: у него корзина, позиции, сборка и расчёт с партнёром, которых нет у `Order`. Доставка заказа — обычный дочерний `Order(type=delivery, details.marketOrderId)`, чтобы курьеры, фото, код вручения, споры и деньги курьера работали без дублирования.
- **Торг такси** — тот же `Order(taxi)` с `pricingMode: bargaining`: до выбора ставки заказ в статусе `bidding`, после — обычная машина такси с `assigned`.
- Деньги — только проводки двойной записи (ТЗ-1 §8), целые сумы, `Money {amount, currency: "UZS"}`.
- id — UUIDv7; время — UTC ISO-8601 с `Z` и мс; координаты WGS84, `geography(Point,4326)`.

---

## 3. Сущности (модель данных)

Логическая модель. Таблицы из ТЗ-1 §3.2 сохраняются; ниже — полный перечень с новыми полями. «Новое» = новая таблица/поле в 0.5.

### 3.1 Идентичность и доступ
| Сущность | Ключевые поля | Примечание |
|---|---|---|
| `users` | id, phone (E.164, уникальный), firstName, lastName?, lang (`uz`/`ru`), hasApp, status (`active`/`blocked`/`pending_deletion`/`deleted`), createdAt | [0.4]; `pending_deletion` и `deleted` — удаление аккаунта (§6.10, в контракте 0.5.0-draft). Один человек = один `users`; роли клиента, исполнителя и сотрудника партнёра — отдельные профили на нём |
| `devices`, `sessions` | deviceId, platform, appVersion, pushToken; refresh-хеш, `aud` | [0.4]. Новое `aud: partner` (контракт 0.5) |
| `ops_users` | логин, хеш пароля, TOTP (шифр.), `OpsRole[]`, IP-allowlist, regionScope[] | [0.4] + `regionScope` новое [ДОП] |
| `saved_places` | | [0.4] |
| `account_deletion_requests` (новое, §6.10) | id, userId (после очистки — tombstone), source (`app`/`web`), status (`scheduled`/`on_hold`/`purging`/`completed`/`cancelled`), requestedAt, scheduledPurgeAt, reminderAt, cancelledAt, completedAt, expedited, legalRequestRef, reason, progress (шаги очистки), timeline | Один активный запрос на пользователя (уникальный индекс по `userId` для `scheduled`/`on_hold`/`purging`). `phone_hash` — только в обезличенных записях |
| `user_tombstones` (новое) | tombstoneId, deletedAt | Идентификатор вместо удалённого `userId` в заказах, платежах, ledger, согласиях, аудите; обратной связи с исходным `id` не хранится |

### 3.2 Регионы и гео
| Сущность | Поля |
|---|---|
| `regions` (новое) | code (`yangiyer`, `khavast`), name uz/ru, polygon, timezone (`Asia/Tashkent`), enabled, `featureFlags` JSONB (`taxiBargaining`, `marketplace`, `cargo`, `tireService`, `carFerry`, `rideshareFree`, `rideshareCounterOffer`…) |
| `zones`, `landmarks` | [0.4], + `regionId` |
| `route_cache` | OSRM-ответы (1 ч) |

### 3.3 Каталог услуг и тарифы
| Сущность | Поля |
|---|---|
| `service_types` | code, regionId, enabled, `pricingModes[]` (новое: вместо одной стратегии — разрешённые режимы), dispatchStrategy + параметры, stateMachineId+версия, `requiredSkills[]`, requiresVehicle, `vehicleClasses[]` (новое), requiresPolicy, timeouts, limits, paymentMethods, commissionRuleId |
| `tariffs` | матрица зона→зона, маршруты, минималка, надбавки (ночь, праздник), округление 500 сум [ДОП, ТЗ-1], коридоры цены за место; **новое:** тарифы по `vehicleClass`, тариф грузовых (подача + км + мин ожидания + грузчик/час), прайс выезда шиномонтажа и прайс-лист работ, тариф перегона (подача + км + ожидание) |
| `price_corridors` | regionId, serviceType, routeId?, min/max/recommended — для `intercity` и **такси с торгом** (новое) |
| `commission_rules` (новое) | serviceType, regionId, тип (`percent`/`fixed_per_order`/`fixed_per_seat`/`subscription`/`zero`), значение, действует с/по, промо-период для новых исполнителей |

### 3.4 Исполнители, навыки, документы
| Сущность | Поля |
|---|---|
| `executors` | [0.4] verificationStatus/Reason, `allowedModes`, currentMode, online, block, rating, acceptance/completion; **новое:** `skills` (вычисляемое из `executor_skills`), payoutDetails (шифр.), balance (из леджера) |
| `executor_skills` (новое, было `TODO 0.5`) | executorId, skill (`taxi`, `courier_car`, `courier_moto`, `cargo`, `tire_master`, `ferry_driver`, `rideshare`), status (`pending`/`approved`/`rejected`/`suspended`/`expired`), reason, verifiedBy, verifiedAt, expiresAt (по самому раннему сроку документа) |
| `executor_documents` (новое) | executorId, kind (`driver_license`, `license_card`, `vehicle_registration`, `insurance`, `medical`, `passport`, `moto_license`, `tire_cert`?, `cargo_permit`?), номер (шифр.), срок, файлы (S3), статус проверки |
| `vehicles` | [ТЗ-1] модель, цвет, номер, места, лицензионная карточка; **новое:** `class` (`car`, `moto`, `cargo_s`, `cargo_m`, `cargo_l`), грузоподъёмность кг, объём м³, длина кузова, тент/борт, наличие инструмента (шиномонтаж) |
| `executor_positions` | [0.4] |
| `skill_requirements` (новое) | skill → список обязательных документов, требования к ТС, мин. возраст/стаж — **данные, не код** |

Соответствие навыков и режимов смены: `ExecutorMode` расширяется в 0.5 значениями `cargo`, `tire_service`, `car_ferry` (новое (контракт 0.5)); `courier_car`/`courier_moto` → режим `delivery` с `vehicleClass`; `rideshare` — **не режим** (как межгород в 0.4.1). Режим можно включить, только если навык `approved` (`403 MODE_NOT_ALLOWED` — существующий код), иначе `403 SKILL_NOT_APPROVED` — новое (контракт 0.5) [ДОП: можно обойтись `MODE_NOT_ALLOWED` с `details.skill`, [Q-20]].

### 3.5 Заказы городских услуг (`Order`)
| Сущность | Поля |
|---|---|
| `orders` | [0.4] + `serviceType`, `pricingMode` (новое), `vehicleClass` (новое), `details` JSONB по схеме услуги, `parentId` (новое: дочерний заказ доставки маркетплейса) |
| `quotes` | [0.4]; новое: `breakdown[]` (подача, км, ожидание, грузчики, выезд мастера) |
| `order_events`, `offers` | [0.4] |
| `order_bids` (новое) | ставки водителей на заказ такси с торгом: orderId, executorId, price, etaSec, status (`active`/`accepted`/`rejected`/`withdrawn`/`expired`/`void`), expiresAt, version |
| `field_quotes` (новое) | смета на месте (шиномонтаж; доп. работы перегона): orderId, позиции (код работы, кол-во, цена), итог, status (`proposed`/`accepted`/`declined`/`superseded`), фото |
| `vehicle_acts` (новое) | акт состояния машины клиента (перегон): пробег, топливо, повреждения, фото до/после, подписи (подтверждение в приложении), время |
| `photos`, `handover_codes` (хеш), `disputes`, `complaints`, `ratings`, `chat_messages`, `call_sessions` | [0.4]; `disputes` обобщаются на `subjectType` (`order`/`market_order`/`booking`) |

Схемы `details` по услугам (новое (контракт 0.5)):
- **taxi:** опции [0.4] (`driverPreference` и т.п.).
- **delivery:** [0.4] + `vehicleClass`, `parcel {size: S/M/L, weightKg, fragile}`; мото — лимиты размера/веса из конфига [ДОП: до 10 кг, 40×40×40 см].
- **cargo:** `bodyClass`, `weightKg`, `volumeM3`, `loadersCount 0–4`, `floorsFrom/To`, `elevator`, `itemsDescription`, фото груза (опц.), `waitIncludedMin`.
- **tire_service:** `vehicle {make, model, plate}`, `wheelSize`, `problem` (`puncture`/`replace`/`balance`/`seasonal_change`/`other`), `wheelsCount`, `hasSpare`, фото; точка = место машины.
- **car_ferry:** `vehicle {make, model, plate, transmission: manual/auto}`, `pickup` (где машина), `dropoff`, `stopsAllowed`, `clientRidesAlong: bool`, `keysHandover` (`in_person`/`other`), согласие клиента с условиями перегона (версия правил, как `policy_consents`, kind `car_ferry_client`) [ДОП].
- **marketplace (дочерняя доставка):** `marketOrderId`, `storeId`, состав для курьера (кол-во мест, без цен), `cashToCollect` при наличных.

### 3.6 Межгород и попутчики (из 0.4, плюс расширения)
| Сущность | Поля |
|---|---|
| `intercity_requests`, `bids`, `trips`, `seat_bookings` | [0.4] без изменений полей |
| `trips.pricingMode` (новое) | `per_seat` (по умолчанию) / `free`; при `free` `pricePerSeat = 0`, коридор не проверяется |
| `trips.acceptsCounterOffers` (новое) | водитель разрешает встречные цены (по умолчанию `true` [ДОП]) |
| `booking_proposals` (новое) | встречная цена пассажира по опубликованной поездке: tripId, clientId, seats, proposedPricePerSeat (≥ коридор.min и < trip.pricePerSeat), message?, status (`pending`/`accepted`/`declined`/`withdrawn`/`expired`/`void`), expiresAt, bookingId? |
| `policies`, `policy_consents` | [0.4], **без изменений**: executorId, policyKind (`rideshare_driver`), policyVersion, acceptedAt, IP, deviceId, appVersion, `firstTripId` (сервер ставит сам при первой публикации после принятия версии). Неизменяемо + аудит `policy_consent` |

### 3.7 Маркетплейс (новое)
| Сущность | Поля |
|---|---|
| `partners` | юр. название, ИНН, тип (`shop`/`pharmacy`/`hardware`/`florist`/`other`), статус (`draft`/`pending_review`/`active`/`suspended`/`terminated`), договор (номер, дата, версия оферты), реквизиты для выплат (шифр.), commissionRuleId, контакт |
| `partner_documents` | свидетельство, лицензия аптеки (обязательна для `pharmacy`), договор; срок; статус проверки |
| `stores` | partnerId, название, адрес, точка, зона доставки (полигон или радиус), график (по дням + исключения), `acceptingOrders`, `pauseUntil`, минимальная сумма заказа, время сборки по умолчанию, `rating` |
| `partner_staff` | userId, partnerId, storeIds[], роль (`partner_owner`/`partner_manager`/`partner_picker`) |
| `categories` | дерево, глобальное (модерируется ops), иконка, ограничения (`age18`, `rx_required`) |
| `products` | partnerId, categoryId, название uz/ru, описание, бренд, ИКПУ (для фискализации), единица (`pcs`/`kg`/`l`/`pack`), весовой (bool), фото[], статус модерации (`draft`/`pending`/`approved`/`rejected`/`hidden`), флаги (`rx_required`, `age18`, `fragile`, `oversize`) |
| `store_offers` | storeId, productId, цена, старая цена?, остаток (число или `in_stock/out_of_stock` [ДОП]), maxPerOrder, updatedAt |
| `carts` | userId, storeId, позиции (offerId, qty, снимок цены), `version`, expiresAt (24 ч) |
| `market_orders` | номер, userId, storeId, позиции (снимок: название, цена, qty, ИКПУ), subtotal, deliveryFee, serviceFee?, discount, total, paymentMethod, status, `assemblyDeadlineAt`, `substitutionPolicy` (`call_me`/`replace_similar`/`remove`), deliveryOrderId, version |
| `market_order_items` | qty заказано / собрано, замена (offerId), причина отсутствия |
| `partner_settlements` | см. §9 |

### 3.8 Деньги
| Сущность | Поля |
|---|---|
| `ledger_accounts` | владелец (`platform`, `executor:{id}`, `partner:{id}`, `client:{id}`, `provider:{payme|click}`, `cash_in_transit:{executorId}`), тип, валюта UZS |
| `ledger_entries` | транзакция, счёт, дебет/кредит, сумма, ссылка (orderId/marketOrderId/bookingId/payoutId), createdAt; сумма по транзакции = 0 |
| `payments`, `refunds`, `fiscal_receipts` | ТЗ-1 §8, + ссылки на `market_orders` |
| `payouts` (новое) | получатель (executor/partner), период, сумма, реквизиты-снимок, статус (`draft`/`approved`/`paid`/`failed`), утвердил, оплачено (номер п/п) |
| `payout_batches` (новое) | реестр выплат на дату |

### 3.9 Служебное
`idempotency_keys` (24 ч), `client_actions` (7 суток), `outbox`, `audit_log` (append-only), `notifications_log`, `rate_limit_counters` (Postgres, скользящее окно) [ДОП: в MVP в Postgres, путь роста — Redis], `feature_flags` (по региону), `reports_jobs`.

### 3.10 Связи (обзор)
```mermaid
erDiagram
  USERS ||--o| EXECUTORS : "профиль исполнителя"
  USERS ||--o{ PARTNER_STAFF : "сотрудник"
  PARTNERS ||--o{ STORES : ""
  PARTNERS ||--o{ PRODUCTS : ""
  STORES ||--o{ STORE_OFFERS : ""
  PRODUCTS ||--o{ STORE_OFFERS : ""
  USERS ||--o{ CARTS : ""
  USERS ||--o{ MARKET_ORDERS : ""
  MARKET_ORDERS ||--o| ORDERS : "дочерняя доставка"
  USERS ||--o{ ORDERS : "клиент"
  EXECUTORS ||--o{ ORDERS : "исполнитель"
  ORDERS ||--o{ ORDER_BIDS : "торг такси"
  ORDERS ||--o{ FIELD_QUOTES : "смета"
  ORDERS ||--o{ VEHICLE_ACTS : "перегон"
  EXECUTORS ||--o{ EXECUTOR_SKILLS : ""
  EXECUTORS ||--o{ VEHICLES : ""
  EXECUTORS ||--o{ TRIPS : ""
  TRIPS ||--o{ SEAT_BOOKINGS : ""
  TRIPS ||--o{ BOOKING_PROPOSALS : ""
  EXECUTORS ||--o{ POLICY_CONSENTS : ""
  LEDGER_ACCOUNTS ||--o{ LEDGER_ENTRIES : ""
```

---

## 4. Роли и матрица прав

### 4.1 Аудитории токенов и роли
Аудитории: `client | executor | ops` [0.4] + **`partner`** (новое (контракт 0.5)). Токен чужой аудитории → `401 TOKEN_AUDIENCE_MISMATCH`, чужая роль → `403 FORBIDDEN`, чужой объект → `404 NOT_FOUND` (как в 0.4).

| Роль | Аудитория | Кто |
|---|---|---|
| client | client | Пассажир, отправитель, покупатель, заказчик услуги, пассажир-попутчик |
| recipient | — (SMS) | Получатель без аккаунта |
| executor (+ навыки) | executor | Водитель такси, курьер авто/мото, грузовой, шиномонтажник, перегонщик, водитель-попутчик |
| partner_owner | partner | Владелец партнёра: всё по партнёру, реквизиты, выплаты, сотрудники |
| partner_manager | partner | Каталог, цены, остатки, заказы, график точек |
| partner_picker | partner | Только заказы своих точек: приём, сборка, передача курьеру |
| operator | ops | Телефонные заказы, назначение, отмены, жалобы, модерация попуток (`intercity_moderation`, phase 0.5) |
| supervisor | ops | Принудительные переходы, споры, блокировки, аудит, evidence-export, согласия, корректировки леджера (step-up) |
| driver_verifier | ops | Верификация исполнителей и навыков |
| partner_manager_ops (новое) [ДОП: имя роли `partner_onboarding`] | ops | Онбординг и модерация партнёров и карточек товаров |
| tariff_admin | ops | Зоны, тарифы, коридоры, конфиг услуг, комиссии (step-up) |
| finance (новое) | ops | Реестры выплат, сверки, отчёты по деньгам (step-up на утверждение) |
| landmark_editor | ops | Ориентиры |
| admin | ops | Супер-администратор (как в 0.4: без аудита и evidence-export) |
| system | — | Таймеры pg-boss |

`OpsRole` расширяется: `partner_onboarding`, `finance` — новое (контракт 0.5).

### 4.2 Матрица прав (С — создать, Ч — читать, И — изменить/действие, — нет; «свои» — только свои объекты)

| Объект / действие | client | executor | partner_owner | partner_manager | partner_picker | operator | supervisor | driver_verifier | partner_onboarding | tariff_admin | finance | admin |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Заказ такси/доставки/грузовой/выездной | С, Ч, отмена (свои) | Ч, действия (назначенные) | — | — | — | С (по телефону), Ч, назначить, отменить | + принуд. переход (step-up) | — | — | — | Ч | как supervisor |
| Ставки торга такси | Ч, выбрать (свой заказ) | С, отозвать (свои) | — | — | — | Ч | Ч | — | — | — | — | Ч |
| Межгород запрос/ставки/поездки/брони | как 0.4 | как 0.4 | — | — | — | Ч, отмена поездки (0.5) | Ч, отмена, согласия | — | — | — | — | Ч |
| Встречная цена по поездке | С, отозвать (свои) | принять/отклонить (своя поездка) | — | — | — | Ч | Ч | — | — | — | — | Ч |
| Корзина, заказ маркетплейса | С, Ч, отмена до сборки (свои) | — (видит только дочернюю доставку) | Ч, И (свои точки) | Ч, И | Ч, И (свои точки) | Ч, отмена | + возвраты, споры | — | — | — | Ч | Ч |
| Каталог товаров/офферы | Ч (публичный) | — | С, Ч, И | С, Ч, И | Ч, остатки | Ч | Ч | — | модерация карточек | — | — | Ч |
| Точки продаж, график, пауза | Ч (публичный) | — | С, Ч, И | Ч, И (пауза, график) | пауза своей точки | Ч, пауза | И | — | И | — | — | И |
| Сотрудники партнёра | — | — | С, Ч, И | Ч | — | — | Ч | — | Ч | — | — | Ч |
| Реквизиты и выплаты партнёра | — | — | Ч, И (реквизиты — step-up SMS [ДОП]) | Ч (суммы) | — | — | Ч | — | Ч | — | Ч, утвердить | Ч |
| Онбординг партнёра (статус) | — | — | подать заявку | — | — | — | Ч | — | И | — | — | И |
| Профиль, навыки, документы исполнителя | — | Ч, подать (свои) | — | — | — | Ч (маска) | Ч, блок | И (верификация) | — | — | — | И |
| Баланс и выплаты исполнителя | — | Ч (свои) | — | — | — | — | Ч, корректировка (step-up) | — | — | — | Ч, реестр, утвердить | Ч |
| Тарифы, коридоры, комиссии, конфиг услуг, флаги региона | — | — | — | — | — | Ч | Ч | — | — | И (step-up) | Ч | И (step-up) |
| Споры | открыть (свои) | открыть (свои) | открыть/ответить (свои заказы) | ответить | — | Ч, открыть | решить | — | — | — | Ч | решить |
| Отчёты | — | свои | свои | свои | — | операционные | все | — | по партнёрам | — | финансовые | все |
| Аудит, evidence-export | — | — | — | — | — | — | Ч | — | — | — | — | — (как 0.4) |
| Согласия водителей | — | Ч (свои) | — | — | — | — | Ч | Ч [ДОП] | — | — | — | — (как 0.4) |

Правила:
- Партнёрские роли ограничены `partnerId`, а picker — ещё и `storeIds`. Чужая точка/заказ → `404`.
- Исполнитель не видит телефон клиента и наоборот — только прокси-звонки и чат [0.4]. Партнёр видит имя клиента и номер заказа, **не телефон** [ДОП]; связь с клиентом — через прокси-звонок по заказу.
- Все ops-действия с деньгами, тарифами, блокировками, принудительными переходами — `x-step-up` и `x-audit`.

---

## 5. Общие правила API (переиспользуются из 0.4)

Без изменений (контракт §1–§3, ТЗ-1 §5.1):
- `/v1`, camelCase, закрытые входящие DTO (`400 VALIDATION_FAILED`), единый формат ошибки `{code, message, details?, traceId}`, приоритет ошибок 401 → 403 → 404 → 400/422 → 409.
- `Idempotency-Key` на все создания (24 ч, `IDEMPOTENCY_KEY_REUSED`, `IDEMPOTENCY_IN_PROGRESS`, заголовок ответа `Idempotent-Replayed: true`); `clientActionId` на все действия (7 суток); `expectedVersion` → `409 VERSION_CONFLICT`.
- Курсорная пагинация (`cursor`, `limit` ≤ 50, `CURSOR_INVALID`), `426 UPGRADE_REQUIRED`.
- Расширения спецификации `x-roles`, `x-step-up`, `x-audit`, `x-rate-limit`, `x-feature`, `x-error-codes`, `x-phase`.
- **Лимиты частоты:** `429 RATE_LIMITED`, заголовок `Retry-After` (секунды) и `details.retryAfterSec`; окна скользящие; «в сутки» = `windowSec: 86400`; идемпотентный повтор с сохранённым ответом не засчитывается; любой другой запрос, дошедший до лимитера, засчитывается (включая 4xx); сами `429` не засчитываются. Scope: `user`, `device`, `executor`, `partner`, `phone`, `ip` (ip — только flood). Все действующие значения видны в `GET /v1/test/config.rateLimits` (`testGetConfig`); переопределение только `.env` через PR. **Caddy** — только грубый per-IP лимит, намного выше пользовательских (NAT мобильных операторов). Лимиты OTP и SMS удаления аккаунта, CAPTCHA, `sharedOtpSms`, `perSubnet`, lockout и глобальный бюджет — §6.10.1 / §6.10.7 и контракт §7 (ревью X 05.12.2026).
- Офлайн-действия исполнителя несут `at` (окна как в 0.4: заказы `[−24 ч; +30 с]`, `board`/`no_show` `[−24 ч; +2 мин]`, `ACTION_TIME_OUT_OF_RANGE`).
- Каждое изменение статуса → ровно одно WS-событие с `version+1`; пропуски лечатся `GET /v1/me/state` (`getMeState`).
- Spec-first: DTO сверяются со схемами в CI; `npm run validate`, `oasdiff`, `asyncapi diff` на каждом PR.

**Новые коды ошибок** (все — новое (контракт 0.5)):

| Код | HTTP | Когда |
|---|---|---|
| `SKILL_NOT_APPROVED` | 403 | Режим/услуга требует навыка, который не `approved` (или вместо него `MODE_NOT_ALLOWED`, [Q-20]) |
| `FEATURE_DISABLED` | 403 [ДОП: или 422] | Режим/услуга выключены флагом региона (например, торг такси) |
| `PRICING_MODE_NOT_ALLOWED` | 422 | `pricingMode` не разрешён для услуги в регионе |
| `STORE_CLOSED` | 409 | Точка закрыта/на паузе/вне графика |
| `OUT_OF_STOCK` | 409 | Позиция закончилась (`details.items[]`) |
| `CART_CHANGED` | 409 | Цены/наличие изменились с момента расчёта (`details.cart`) |
| `MIN_ORDER_AMOUNT` | 422 | Сумма ниже минимальной для точки (`details.min`) |
| `ITEM_RESTRICTED` | 422 | Товар требует рецепта / 18+ и не может быть заказан так |
| `ORDER_NOT_EDITABLE` | 409 | Изменение заказа маркетплейса после начала сборки |
| `QUOTE_PENDING` | 409 | Нельзя начать работу до подтверждения сметы |
| `QUOTE_REQUIRED` | 409 | Завершение выездной услуги без принятой сметы, если смета обязательна |
| `VEHICLE_ACT_REQUIRED` | 409 | Перегон: старт/завершение без акта |
| `PROPOSAL_NOT_AVAILABLE` | 409 | Встречная цена уже не активна (гонка) |
| `PROPOSAL_LIMIT_REACHED` | 409 | Лимит встречных предложений |
| `CARGO_SPEC_UNSUPPORTED` | 422 | Вес/объём/габариты не подходят ни одному классу кузова |
| `PAYOUT_DETAILS_MISSING` | 409 | Выплата без реквизитов |
| `DEBT_LIMIT_EXCEEDED` | 409 | Исполнитель превысил порог долга по комиссии — нельзя выйти на линию |
| `PARTNER_NOT_ACTIVE` | 403 | Партнёр не прошёл онбординг или приостановлен |
| `ACCOUNT_DELETION_PENDING` | 403 | **[в контракте 0.5.0-draft]** Аккаунт в льготном периоде удаления: сессия ограничена (разрешены просмотр и отмена удаления) |
| `DELETION_BLOCKED_ACTIVE_ORDER` | 409 | **[в контракте 0.5.0-draft]** Удаление невозможно: активный заказ, поездка или бронь (`details.blockers[]`) |
| `DELETION_BLOCKED_DEBT` | 409 | **[в контракте 0.5.0-draft]** Любой долг исполнителя > 0 (`unpaid_debt`; решено S.I.A 05.12.2026) |
| `DELETION_BLOCKED_PENDING_PAYOUT` | 409 | **[в контракте 0.5.0-draft]** Невыплаченный остаток / выплата `draft`/`approved` — сначала выплатить (`pending_payout`; решено S.I.A 05.12.2026) |
| `DELETION_BLOCKED_FRAUD_HOLD` | 409 | **[в контракте 0.5.0-draft]** Очистка или expedite при открытом расследовании мошенничества (на подаче запроса этого кода нет: 201 + `on_hold`) |
| `DELETION_BLOCKED_DISPUTE` | 409 | **[в контракте 0.5.0-draft]** Открытый спор |
| `DELETION_BLOCKED_PARTNER_OWNER` | 409 | **[в контракте 0.5.0-draft]** Единственный владелец активного партнёра |
| `DELETION_ALREADY_REQUESTED` | 409 | **[в контракте 0.5.0-draft]** Запрос на удаление уже есть (`details.deletion`) |
| `DELETION_NOT_PENDING` | 409 | **[в контракте 0.5.0-draft]** Отменять или ускорять нечего: нет запроса или уже идёт очистка |
| `CAPTCHA_INVALID` | 400 | **[в контракте 0.5.0-draft, ревью X 05.12.2026]** Токен CAPTCHA публичной формы удаления отсутствует в смысле «не прошёл проверку», неверен, истёк или отклонён провайдером (нет поля — также `400 VALIDATION_FAILED`) |

Существующие коды используются повсеместно: `QUOTE_EXPIRED`, `OUT_OF_SERVICE_AREA`, `ROUTE_NOT_FOUND`, `INVALID_TRANSITION`, `ACTIVE_ORDER_EXISTS`, `PAYMENT_PENDING`, `CASH_AMOUNT_MISMATCH`, `PHOTO_REQUIRED`, `PRICE_OUT_OF_RANGE`, `BID_LIMIT_REACHED`, `BID_NOT_AVAILABLE`, `SEATS_NOT_AVAILABLE`, `POLICY_CONSENT_REQUIRED`, `EXECUTOR_NOT_VERIFIED`, `EXECUTOR_BLOCKED`, `MODE_NOT_ALLOWED`, `RATE_LIMITED`.

---

## 6. API по услугам

Формат таблиц: метод и путь · кто · назначение · `operationId` (если есть в 0.4) или **новое (контракт 0.5)** · лимит [ДОП]. Все создания — с `Idempotency-Key`, все действия — с `clientActionId` и `expectedVersion`, если не сказано иное.

### 6.0 Общие (все услуги)
| Метод и путь | Кто | Назначение | Контракт |
|---|---|---|---|
| `POST /v1/auth/otp/request`, `/otp/verify`, `/refresh`, `/logout` | все приложения | Вход по SMS | `requestOtp`, `verifyOtp`, `refreshTokens`, `logout` [0.4] |
| `POST /v1/partner/auth/otp/request`, `/verify` [ДОП: или общий `/v1/auth/*` с `aud: partner`] | partner | Вход сотрудника партнёра | новое (контракт 0.5) |
| `/v1/ops/auth/*` | ops | Пароль + TOTP + step-up | `opsLogin`, `opsTwoFactor`, `opsStepUp`, `opsRenew`, `opsLogout` [0.4] |
| `GET`/`PATCH /v1/me`, push-токен, места | client, executor | Профиль | `getProfile`, `updateProfile`, `putPushToken`, `listSavedPlaces`… [0.4] |
| `GET /v1/me/state` | client, executor | Снимок активного: заказы, межгород; **новое:** `marketOrders[]`, `orderBids` (для заказа в `bidding`), `bookingProposals[]` | `getMeState` [0.4] + поля новое (контракт 0.5) |
| `GET /v1/services?near=` | client, executor | Каталог услуг в точке, режимы цены, флаги | `listServices` [0.4], расширение новое (контракт 0.5) |
| `/v1/geo/search`, `/reverse`, `/route`, `/zones`, `/landmarks`, `/map-manifest` | все | Гео только через backend | `geoSearch`, `geoReverse`, `geoRoute`, `geoZones`, `geoLandmarks`, `getMapManifest` [0.4] |
| `POST /v1/fares/estimate` | client | Квота для городских услуг; **новое:** `serviceType`, `vehicleClass`, `details` (груз, шиномонтаж, перегон) | `estimateFare` [0.4] + поля новое (контракт 0.5) |
| `POST /v1/orders`, `GET /v1/orders[/{id}]`, `/cancel`, `/options`, `/rating`, `/call`, `/messages`, `/photos`, `/complaint`, `/claim` | client | Общий жизненный цикл городского заказа | `createOrder`, `listOrders`, `getOrder`, `cancelOrder`, `updateOrderOptions`, `rateOrder`, `createOrderCall`, `listOrderMessages`/`sendOrderMessage`, `uploadOrderPhoto`, `complainOrder`, `claimOrder` [0.4] |
| `GET /v1/support/contact`, `GET /v1/chat/templates` | все | Поддержка, шаблоны | `getSupportContact`, `listChatTemplates` [0.4] |

### 6.1 Такси (фиксированная цена)
Без изменений от 0.4: `estimateFare` → `createOrder {type: taxi, quoteId, pricingMode: fixed}` → подбор `offer_sequential` (`T_offer` 15 с) / лента / оператор → `acceptOffer`/`declineOffer` → `executorOrderAction` (`arrive`, `start`, `cash_received`, `complete`, `no_show`) → `rateOrder`. Межгород «за машину» — `RouteKind.intercity`, `fixed_route`. Предзаказ — `scheduledAt` (`SCHEDULE_OUT_OF_RANGE`).

Новое: поле `pricingMode` в `createOrder` (необязательное, по умолчанию `fixed`) — новое (контракт 0.5).

Лимиты [ДОП]: `estimateFare` 30/мин на пользователя; `createOrder` 10/10 мин на пользователя; одновременно активных городских заказов — 1 на клиента в MVP (`409 ACTIVE_ORDER_EXISTS`), маркетплейс считается отдельно.

### 6.2 Доставка: авто- и мото-курьер
| Метод и путь | Кто | Назначение | Контракт |
|---|---|---|---|
| `POST /v1/fares/estimate {serviceType: delivery, vehicleClass: car|moto, parcel}` | client | Квота; мото недоступно, если посылка не проходит лимиты → `422 VALIDATION_FAILED` с `details.rule: parcel_too_large_for_moto` | `estimateFare` + поля новое (контракт 0.5) |
| `POST /v1/orders {type: delivery, vehicleClass, ...}` | client | Создание | `createOrder` [0.4] + `vehicleClass` новое |
| фото, код вручения, `resend`, `claim`, споры | client, executor, recipient, ops | Как в 0.4 | `uploadOrderPhoto`, `resendHandoverCode`, `claimOrder`, `opsOpenDispute`, `opsResolveDispute`, `opsUnlockHandoverCode` [0.4] |

Подбор: исполнитель в режиме `delivery` с навыком `courier_car` или `courier_moto`, совпадающим с `vehicleClass`. Если `vehicleClass` не задан [ДОП] — система выбирает мото, если посылка проходит лимиты и мото онлайн рядом, иначе авто; цена — по выбранному классу и фиксируется квотой (клиент видит, какой класс).

### 6.3 Грузовая доставка (`cargo`) — новое (контракт 0.5)
| Метод и путь | Кто | Назначение | Контракт |
|---|---|---|---|
| `GET /v1/cargo/body-classes?near=` | client | Классы кузова в регионе: грузоподъёмность, объём, габариты, фото, базовый тариф | новое (контракт 0.5) [ДОП: можно встроить в `listServices`] |
| `POST /v1/fares/estimate {serviceType: cargo, details}` | client | Квота: подача + км + включённое ожидание + грузчики; `breakdown[]`; `422 CARGO_SPEC_UNSUPPORTED` | `estimateFare` + новое |
| `POST /v1/orders {type: cargo, quoteId, details, scheduledAt?}` | client | Создание (сразу или на время) | `createOrder` + `OrderType.cargo` новое |
| `POST /v1/executor/orders/{id}/actions` `loading_started`, `loading_finished`, `unloading_started`, `unloading_finished` | executor | Учёт платного ожидания погрузки/разгрузки сверх включённого | `executorOrderAction` + новые действия (контракт 0.5) |
| `POST /v1/orders/{id}/photos` | executor | Фото груза при погрузке (обязательно [ДОП]) и выгрузке | `uploadOrderPhoto` [0.4] |

Правила: итог = квота + платное ожидание (по минутам, по тарифу) — доплата вне квоты допускается **только** за ожидание и только по зафиксированным событиям с временем; клиент видит таймер. Подбор: только `vehicles.class` ≥ требуемого, `T_search` для грузовых — 15 мин [ДОП], далее оператор.

### 6.4 Маркетплейс — новое (контракт 0.5)

#### 6.4.1 Клиент
| Метод и путь | Назначение | Лимит [ДОП] |
|---|---|---|
| `GET /v1/market/stores?near=&category=&q=&cursor=` | Точки, которые доставляют в точку клиента, открыты/закрыты, ETA, мин. сумма, стоимость доставки | 60/мин |
| `GET /v1/market/stores/{storeId}` | Карточка точки, график, категории | |
| `GET /v1/market/stores/{storeId}/products?category=&q=&cursor=` | Каталог с ценами и наличием | 120/мин |
| `GET /v1/market/search?q=&near=` | Поиск товара по всем точкам (сгруппировано по точкам) | 60/мин |
| `GET /v1/market/products/{productId}?storeId=` | Карточка товара | |
| `GET /v1/market/cart`, `PUT /v1/market/cart {storeId, items[], expectedVersion}`, `DELETE /v1/market/cart` | Корзина (одна точка; смена точки — очистка с подтверждением на клиенте) | 60/мин |
| `POST /v1/market/checkout/estimate {cartVersion, dropoff, paymentMethod}` | Итог: товары, доставка, сервисный сбор, скидка, `quoteId`, ETA; ошибки `STORE_CLOSED`, `OUT_OF_STOCK`, `CART_CHANGED`, `MIN_ORDER_AMOUNT`, `OUT_OF_SERVICE_AREA` | 30/мин |
| `POST /v1/market/orders {quoteId, dropoff, substitutionPolicy, comment, paymentMethod, cashChangeFrom?}` (Idempotency-Key) | Создание заказа; `QUOTE_EXPIRED`; `ITEM_RESTRICTED` | 10/10 мин |
| `GET /v1/market/orders[/{id}]` | Свои заказы, статус, позиции, замены, ссылка на доставку | |
| `POST /v1/market/orders/{id}/cancel` | Отмена — бесплатно до `accepted` (или до начала сборки [ДОП]), позже — через поддержку | |
| `POST /v1/market/orders/{id}/substitutions/{itemId}/decision {accept|reject}` | Ответ на замену, предложенную сборщиком (таймаут `T_substitution` 5 мин [ДОП] → действует `substitutionPolicy`) | |
| `POST /v1/market/orders/{id}/rating`, `/complaint` | Оценка точки и курьера раздельно; жалоба | |

#### 6.4.2 Партнёр (аудитория `partner`)
| Метод и путь | Роль | Назначение |
|---|---|---|
| `POST /v1/partner/applications` | будущий owner | Заявка на подключение (данные компании, точки, документы) |
| `GET`/`PATCH /v1/partner/me` | owner | Профиль, реквизиты (step-up по SMS [ДОП]) |
| `GET`/`POST`/`PATCH /v1/partner/stores[/{id}]` | owner, manager | Точки, адрес, зона доставки, график, исключения, мин. сумма, время сборки |
| `POST /v1/partner/stores/{id}/pause {until, reason}`, `/resume` | owner, manager, picker | Пауза приёма заказов |
| `GET`/`POST`/`PATCH /v1/partner/products[/{id}]` | owner, manager | Карточки товаров (уходят на модерацию, если меняются название/фото/категория) |
| `POST /v1/partner/products/import` (файл CSV/XLSX) → `GET /v1/partner/imports/{id}` | owner, manager | Массовый импорт; фоновая задача, отчёт по строкам |
| `PUT /v1/partner/stores/{id}/offers` (пакет до 500 позиций) | owner, manager, picker (только остатки) | Цены и остатки |
| `GET /v1/partner/orders?storeId=&status=` | все роли | Очередь заказов |
| `POST /v1/partner/orders/{id}/actions {accept, reject(reason), start_assembly, item_picked, item_missing, propose_substitution, assembled, handed_to_courier(code?)}` | все роли | Действия по машине §7.4 |
| `GET /v1/partner/settlements`, `/settlements/{id}`, `/payouts` | owner, manager (суммы) | Расчёты, акты, выплаты |
| `GET`/`POST`/`DELETE /v1/partner/staff` | owner | Сотрудники и роли |
| `GET /v1/partner/reports/sales?from=&to=` | owner, manager | Продажи, отказы, время сборки |

Таймауты [ДОП]: `T_partner_accept` 3 мин (иначе автоотмена + алерт ops + метрика партнёру), `T_assembly` по точке (по умолчанию 20 мин), курьер вызывается в момент `accepted` с задержкой «время сборки − время подачи курьера» (поздний вызов), чтобы курьер не ждал.

#### 6.4.3 Курьер (без новых эндпоинтов)
Доставка маркетплейса — дочерний `Order(delivery)`; курьер работает через `acceptOffer`, `executorOrderAction`. Новые действия: `arrived_store`, `picked_up_from_store` (с кодом выдачи от партнёра или фото чека [ДОП]) — новое (контракт 0.5). При наличных курьер принимает **полную сумму заказа** (товары + доставка), см. §9.

#### 6.4.4 Ops
`GET`/`PATCH /v1/ops/partners[/{id}]`, `POST /v1/ops/partners/{id}/status {activate|suspend|terminate, reason}` (step-up, аудит `partner_status`), `GET /v1/ops/partner-applications`, `POST /v1/ops/products/{id}/moderation {approve|reject, reason}`, `GET`/`PUT /v1/ops/market/categories`, `GET /v1/ops/market/orders`, `POST /v1/ops/market/orders/{id}/cancel|refund` — всё новое (контракт 0.5).

### 6.5 Выездные услуги: шиномонтаж и перегон — новое (контракт 0.5)

Общий агрегат `Order` с машиной `field_service` (§7.5); подбор `offer_sequential` по навыку.

| Метод и путь | Кто | Назначение |
|---|---|---|
| `POST /v1/fares/estimate {serviceType: tire_service|car_ferry, details}` | client | Шиномонтаж: цена **выезда** + ориентировочный прайс работ; перегон: фиксированная цена (подача + маршрут) |
| `POST /v1/orders {type: tire_service|car_ferry, ...}` | client | `createOrder` + новые `OrderType` |
| `POST /v1/executor/orders/{id}/quote {items[], photos[]}` | executor (`tire_master`) | Смета на месте → `quote_pending`; позиции только из прайс-листа региона ± допуск [ДОП: цена позиции ≤ прайс × 1,0, работа вне прайса — `other` с лимитом суммы] |
| `POST /v1/orders/{id}/quote/{quoteId}/accept|decline` | client | Подтверждение сметы; `decline` → оплачивается только выезд [ДОП] |
| `POST /v1/executor/orders/{id}/vehicle-act {phase: before|after, odometer, fuel, damages[], photos[] (≥ 4)}` | executor (`ferry_driver`) | Акт состояния машины до/после |
| `POST /v1/orders/{id}/vehicle-act/{actId}/confirm|dispute` | client | Клиент подтверждает акт (или оспаривает) |
| `executorOrderAction`: `arrive`, `start` (`QUOTE_PENDING` / `VEHICLE_ACT_REQUIRED`), `cash_received`, `complete` | executor | Как у такси |

Перегон — особые правила: при `clientRidesAlong=false` [ДОП] — точка сдачи и получатель (имя, телефон для SMS) обязательны, вручение по коду (как доставка, `handover_codes`); трек сохраняется весь (для споров); превышение скорости/остановки вне маршрута — флаг для supervisor [ДОП].

### 6.6 Такси с торгом (`pricingMode: bargaining`) — новое (контракт 0.5), за флагом региона

> **Конфликт решений:** 22.10.2026 «торг только в межгороде», сейчас — «торг для такси как отдельная услуга». Проектируем как **выключенный по умолчанию режим** такси; включение — `regions.featureFlags.taxiBargaining = true` (tariff_admin, step-up, аудит). Без флага → `403 FEATURE_DISABLED`. Ограничение ТЗ-1 «`bargaining` только для `intercity`» и схема `CityServiceConfig` (только `fixed`) **меняются в 0.5** только если Мухаммад подтвердит [Q-1]; до этого разработка модуля не блокирует MVP.

| Метод и путь | Кто | Назначение |
|---|---|---|
| `POST /v1/orders {type: taxi, pricingMode: bargaining, pickup, dropoff, proposedPrice}` | client | Заказ без квоты; `proposedPrice` в коридоре (`price_corridors` по расстоянию OSRM: `min = k_min × тариф`, `max = k_max × тариф` [ДОП: 0,7 и 2,0]) → `422 PRICE_OUT_OF_RANGE` (`details.min/max/recommended`) |
| `GET /v1/orders/{id}/bids` | client (автор) | Ставки: цена, ETA, имя, рейтинг, авто; без телефонов; исполнитель → `403`, чужой клиент → `404` (как `listRequestBids`) |
| `POST /v1/orders/{id}/bids/{bidId}/accept` (`clientActionId`) | client | Выбор → заказ `assigned`, остальные ставки `void`; гонка → `409 BID_NOT_AVAILABLE` |
| `POST /v1/orders/{id}/bids/{bidId}/reject` | client | Отклонить |
| `PATCH /v1/orders/{id}/price {proposedPrice, expectedVersion}` | client | Поднять цену (только вверх [ДОП], до 3 раз) → ставки ниже новой цены `void`, повторная рассылка |
| `GET /v1/executor/orders/feed?mode=bargaining` | executor (`taxi`, онлайн) | Лента открытых заказов с торгом рядом (точка посадки точная — ТЗ-1 приватность к городу не применялась [ДОП: город — точка до 100 м, конечная — точно]) |
| `POST /v1/executor/orders/{id}/bids {price | accept_as_is: true, etaSec}` | executor | Ставка или «согласен на цену клиента» (тогда сразу `assigned`? — нет, клиент всё равно выбирает [ДОП]) |
| `POST /v1/executor/order-bids/{bidId}/withdraw` | executor | Отозвать |

Параметры [ДОП]: окно торга `T_bargain` 3 мин (после → `expired`, клиенту предлагается поднять цену); TTL ставки 60 с; у водителя 1 активная ставка на заказ и до 3 активных ставок всего; ставка ≥ цены клиента и ≤ коридор.max; клиент видит до 10 ставок, сортировка по цене и ETA. Лимиты: ставки 20/мин на исполнителя; `createOrder(bargaining)` 5/10 мин на клиента. Антифрод — как у межгорода (частота, пары клиент–водитель).

WS: `order.bid`, `order.bid.removed` → клиенту; `order.bid.status` → водителю; `order.feed.new`, `order.feed.closed` → водителям рядом — всё новое (контракт 0.5); приватность чужих ставок закрепить негативными примерами, как `server-intercity-request-with-other-bids.json`.

### 6.7 Попутчики (BlaBlaCar) — [0.4] + расширения

Без изменений из 0.4 (не переописываем, см. ТЗ-1 §3.3–3.6, §5.3):

| Группа | operationId [0.4] |
|---|---|
| Запрос пассажира с торгом и ставки | `createIntercityRequest`, `getIntercityRequest`, `cancelIntercityRequest`, `listRequestBids`, `acceptBid`, `rejectBid`, `listIntercityRequestFeed`, `createBid`, `withdrawBid` |
| Правила и согласие водителя | `getRideshareDriverPolicy`, `acceptRideshareDriverPolicy` |
| Поездки водителя | `createTrip`, `listMyTrips`, `getMyTrip`, `patchTrip`, `tripAction` (publish, depart, complete, cancel) |
| Брони | `searchTrips`, `getTrip`, `createSeatBooking`, `getSeatBooking`, `cancelSeatBooking`, `bookingAction` (confirm, reject, board, no_show с `at`) |

**Пункт о согласии (без изменений):** водитель, регулярно перевозящий пассажиров ради дохода, сам получает лицензию; галочка при публикации поездки (UI — Ella); `createBid`, `createTrip {publish: true}`, `tripAction publish` без согласия с текущей версией → `409 POLICY_CONSENT_REQUIRED` (`details.policyKind`, `details.policyVersion`); хранится `acceptedAt`, `policyVersion`, `firstTripId`, IP, `deviceId`, `appVersion`; запись неизменяема, аудит `policy_consent`; новая версия текста аннулирует прежнее согласие.

**Расширения (новое (контракт 0.5)):**
1. **Бесплатная поездка:** `createTrip {pricingMode: free}` → `pricePerSeat = 0`, коридор не проверяется, комиссия 0, встречные предложения запрещены. Флаг региона `rideshareFree` (по умолчанию включён [ДОП]). Согласие всё равно обязательно. Антифрод: бесплатные поездки с регулярной «оплатой вне приложения» не отслеживаемы — [Q-14].
2. **Встречная цена пассажира по опубликованной поездке** (закрывает §9 п.22 «торг в пути B»):

| Метод и путь | Кто | Назначение |
|---|---|---|
| `POST /v1/trips/{tripId}/proposals {seats, proposedPricePerSeat, message?}` (Idempotency-Key) | client | Встречная цена: `коридор.min ≤ цена < trip.pricePerSeat`, иначе `422 PRICE_OUT_OF_RANGE`; поездка с `acceptsCounterOffers=false` или `free` → `409 INVALID_TRANSITION` (`details.rule: counter_offer_disabled`); **места не держит** до принятия [ДОП] |
| `GET /v1/proposals/{id}`, `POST /v1/proposals/{id}/withdraw` | client | Своё предложение |
| `GET /v1/executor/trips/{tripId}/proposals` | executor (владелец) | Список предложений; видит имя, рейтинг пассажира; без телефона |
| `POST /v1/executor/proposals/{id}/accept|decline` | executor | `accept` → в одной транзакции с `FOR UPDATE` поездки создаётся `SeatBooking {origin: proposal, status: confirmed, pricePerSeat: proposed}`; мест нет → `409 SEATS_NOT_AVAILABLE`; гонка → `409 PROPOSAL_NOT_AVAILABLE` |

   Параметры [ДОП]: TTL предложения 30 мин, но не позже `departureAt − 60 мин`; у пассажира 1 активное предложение на поездку, до 5 активных всего (`409 PROPOSAL_LIMIT_REACHED`); 10/10 мин на пользователя (`429`). `SeatBookingOrigin` += `proposal`. WS: `trip.proposal` (водителю), `proposal.status` (пассажиру). Пассажир не видит чужих предложений; другие пассажиры не видят, кто сколько платит (`TripChanges` закрыт, как в 0.4.2).
3. **Ops межгорода** (было `TODO 0.5` ТЗ-1 §5.4): `GET /v1/ops/intercity/requests|trips|bookings`, `POST /v1/ops/trips/{id}/cancel` (аудит `trip_cancel_by_ops`), `GET /v1/ops/executors/{id}/policy-consents`.
4. **Связь и оценки для броней:** `/v1/bookings/{id}/call`, `/messages`, `/rating`, `/complaint` — по образцу заказов [ДОП: отдельные пути, бронь не становится Order].

### 6.8 Исполнитель: навыки, верификация, смены, деньги
| Метод и путь | Назначение | Контракт |
|---|---|---|
| `GET /v1/executor/me` | Профиль, режимы, навыки, `verificationReason` (без `fraud_suspected`) | `getExecutorProfile` [0.4] + `skills[]` новое |
| `GET /v1/executor/skills/requirements` | Что нужно для каждого навыка в регионе | новое (контракт 0.5) |
| `POST /v1/executor/skills/{skill}/apply {vehicleId?, documentIds[]}` | Заявка на навык | новое |
| `POST /v1/executor/documents` (multipart, ≤ 10 МБ, jpeg/png/pdf; `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`) | Документ | новое |
| `GET`/`POST`/`PATCH /v1/executor/vehicles` | ТС с классом | новое |
| `POST /v1/executor/shift/online|offline`, `PUT /v1/executor/mode` | Смена, режим (только по `approved`-навыку; `DEBT_LIMIT_EXCEEDED`) | `goOnline`, `goOffline`, `switchMode` [0.4] |
| `POST /v1/executor/locations` | Координаты | `uploadLocations` [0.4] |
| `GET /v1/executor/balance`, `/ledger?cursor=`, `/payouts` | Баланс, долг комиссии, выплаты | новое (контракт 0.5, было `TODO 0.5`) |
| `PATCH /v1/executor/payout-details` | Карта/счёт для выплат (step-up OTP [ДОП]) | новое |

### 6.9 Ops / админка (сводка)
Существующие [0.4]: `opsListOrders`, `opsAssignOrder`, `opsCancelOrder`, `opsTransitionOrder`, `opsLiveExecutors`, `opsListExecutors`, `opsGetExecutor`, `opsSetExecutorVerification`, `opsBlockExecutor`, `opsUnblockExecutor`, `opsOpenDispute`, `opsResolveDispute`, `opsUnlockHandoverCode`, `opsEvidenceExport`, `opsAuditLog`, `opsListComplaints`, `opsGetComplaint`, `opsSetComplaintStatus`, `opsListLandmarks`…, `opsGetZone`, `opsUpdateZone`.

Новое (контракт 0.5):
- **Навыки:** `GET /v1/ops/executors/{id}/skills`, `POST /v1/ops/executors/{id}/skills/{skill}/decision {approve|reject|suspend, reason}` (driver_verifier, аудит `executor_skill`), `GET /v1/ops/documents/{id}` (просмотр файла — аудит `document_view`), очередь `GET /v1/ops/verification-queue`.
- **Партнёры, каталог:** §6.4.4.
- **Тарифы, коридоры, конфиг услуг, флаги:** `GET`/`PUT /v1/ops/service-types/{code}?region=`, `/v1/ops/tariffs…`, `/v1/ops/price-corridors…`, `/v1/ops/regions/{code}/flags` (tariff_admin, step-up, аудит `config_change` с diff).
- **Комиссии:** `GET`/`POST /v1/ops/commission-rules` (tariff_admin + finance, step-up).
- **Деньги:** `POST /v1/ops/executors/{id}/ledger/adjust`, `/v1/ops/partners/{id}/ledger/adjust` (supervisor, step-up, аудит `ledger_adjust`); `GET`/`POST /v1/ops/payout-batches`, `POST …/{id}/approve` (finance, step-up), `POST …/{id}/mark-paid`; `GET /v1/ops/settlements`.
- **Споры (единые):** `GET /v1/ops/disputes`, `POST /v1/ops/disputes/{id}/resolve {outcome, amounts}` — обобщение `opsResolveDispute` на маркетплейс и брони.
- **Отчёты:** `POST /v1/ops/reports {kind, from, to, region}` → фоновая задача → `GET /v1/ops/reports/{id}` (ссылка на файл, 24 ч). Виды: заказы по услугам, выручка и комиссии, долги исполнителей, продажи партнёров, отмены и причины, время подачи/сборки, жалобы и споры, SLA партнёров, попутчики (заполняемость, no_show).

### 6.10 Удаление аккаунта (Google Play, App Store) — [в контракте 0.5.0-draft]

**Зачем.** Обязательное условие публикации: Google Play требует удаление аккаунта и данных **в приложении** и **по веб-ссылке без приложения**; App Store — удаление внутри приложения (не «деактивация»). Это задача этапа 1 (MVP), без неё приложения не пройдут проверку. Машиночитаемая часть — `contract/` 0.5.0-draft (`openapi.yaml`, `schemas/account.json`, `state-machine.json#/accountDeletion`, `asyncapi.yaml`), пояснения — `api-ws-contract-draft.md` §4.14. Если этот раздел и контракт расходятся — прав контракт.

#### 6.10.1 Эндпоинты
| Метод и путь | `operationId` | Кто | Назначение | Лимит |
|---|---|---|---|---|
| `POST /v1/me/deletion/otp` | `requestDeletionOtp` | client, executor | SMS-код на номер из токена; одноразовый, годится только для удаления; новый код инвалидирует предыдущий (цель `deletion_app`) | `perPhone` 3/15min, `sharedOtpSms` 10/86400s, `perUser` 5/86400s, `perDevice` 5/15min, `perIp` 300/10min; `resendAfterSec` 60→120→240→900 |
| `POST /v1/me/deletion` | `requestAccountDeletion` | client, executor | `{otp: {requestId, code}, reason?, comment?}`, `Idempotency-Key` → `201 {deletion}` | `perUser`/`perPhone`/`perDevice` 10/86400s, `perRequestId` 5 попыток, `perPhone` 10 неверных/15min (цель `deletion_app`) |
| `GET /v1/me/deletion` | `getAccountDeletion` | client, executor | `{deletion | null, blockers[]}` — статус и предпросмотр блокеров (экран «Удалить аккаунт» показывает их до ввода кода) | `perUser` 30/min |
| `DELETE /v1/me/deletion` | `cancelAccountDeletion` | client, executor | Отмена в льготный период → `204`; пользователю — push, WS и SMS об отмене | `perUser` 10/15min |
| `POST /v1/public/deletion-requests` | `startPublicDeletionRequest` | без токена | Страница `https://driveuz.uz/account/delete`, шаг 1: `{phone, captchaToken, captchaProvider?}` → `OtpRequestResult` (CAPTCHA обязательна) | `perPhone` 3/15min и 5/86400s, `sharedOtpSms` 10/86400s, `perDevice` 5/86400s (не защита), `perIp` 30/10min, `perSubnet` 60/10min |
| `POST /v1/public/deletion-requests/{requestId}/confirm` | `confirmPublicDeletionRequest` | без токена | Шаг 2: `{phone, code, reason?}`, `Idempotency-Key` → `201 {status, scheduledPurgeAt}`; 409 — только после верного кода | `perRequestId` 5 попыток, `perPhone` 10 неверных/15min (цель `deletion_web`), `perIp` 60/10min |
| `GET /v1/ops/deletion-requests`, `GET /v1/ops/deletion-requests/{id}` | `opsListDeletionRequests`, `opsGetDeletionRequest` | supervisor, admin | Очередь, карточка, блокеры, хронология | `perStaff` 60/min |
| `POST /v1/ops/deletion-requests/{id}/expedite` | `opsExpediteDeletionRequest` | supervisor, admin | Досрочная очистка **только по юридическому запросу** (step-up, аудит) | `perStaff` 10/min |
| `POST /v1/ops/deletion-requests/{id}/cancel` | `opsCancelDeletionRequest` | supervisor, admin | Отмена только по просьбе пользователя после проверки личности `{verificationMethod, note}` (step-up, аудит `account_deletion_cancelled_by_support`; решено S.I.A 05.12.2026) | `perStaff` 10/min |

Окна скользящие, «в сутки» — `windowSec: 86400`; идемпотентный повтор в лимит не засчитывается (правила модели лимитов 0.4.2). `sharedOtpSms` — один скользящий счётчик реально отправленных OTP-SMS на номер для `requestOtp`, `requestDeletionOtp` и `startPublicDeletionRequest` (10/86400 с); «пустые» ответы не входят. `perSubnet` — `/24` IPv4 и `/48` IPv6. Глобальный бюджет OTP-SMS — `TestConfig.smsBudget` (пилот 5000/86400 с, алерт 80%, отсечка 100% в порядке публичная форма → `requestDeletionOtp` → вход). Lockout — `TestConfig.otpLockout`: 10 неверных / 15 мин на номер по цели → 1 ч, 6 ч, 24 ч; цели не глушат друг друга. Все значения видны в `GET /v1/test/config` (`rateLimits`, `smsBudget`, `otpLockout`, `otpResendBackoffSec`). Ревью X 05.12.2026.

#### 6.10.2 Поток из приложения
1. Экран «Удалить аккаунт»: `GET /v1/me/deletion` → блокеры, если есть (с ссылками на заказы/поездки), иначе объяснение (льготный период 30 суток и напоминание за 3 суток — решено S.I.A 05.12.2026; что удалится, что сохранится по закону).
2. `POST /v1/me/deletion/otp` → SMS → ввод кода.
3. `POST /v1/me/deletion` с `Idempotency-Key`. Порядок проверок: 401 → 403 → 400 → `409 DELETION_ALREADY_REQUESTED` → `409 DELETION_BLOCKED_*` (блокеры раньше кода, чтобы не сжигать одноразовый код; SMS уже ушло на шаге otp) → код (`400 OTP_INVALID` / `OTP_EXPIRED`, `429 OTP_ATTEMPTS_EXCEEDED`) → повторная проверка блокеров в той же транзакции (гонка с новым заказом невозможна: после шага 4 заказы создавать нельзя). Код: HMAC, константное сравнение; 5 попыток на `requestId`; 10 неверных / 15 мин на номер (цель `deletion_app`) → lockout.
4. В транзакции: запись `account_deletion_requests` (`scheduled` или сразу `on_hold` при `fraud_hold`, `scheduledPurgeAt = now + graceSec`), `users.status = pending_deletion` [ДОП: или флаг в `users`; `deleted` — только после очистки], отзыв всех сессий, кроме текущей (WS `4403`), принудительный выход исполнителя с линии (`executor.state`, `reason: account_deletion_pending`), outbox: push + WS `account.deletion` (`requested`) + SMS, аудит `account_deletion_requested`, постановка заданий (см. 6.10.6).
5. Текущая сессия **ограничена** (claim `scp: deletion_pending` в access-токене): разрешены `GET /v1/me`, `GET /v1/me/state`, `GET`/`POST`/`DELETE /v1/me/deletion`, `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `GET /v1/support/contact`, WS; всё остальное — `403 ACCOUNT_DELETION_PENDING` с `details.deletion`. Вход по SMS (`verifyOtp`) в льготный период разрешён и выдаёт такую же ограниченную сессию, `user.accountDeletion` заполнен — так пользователь отменяет удаление. Сквозное правило проверяет middleware, а не каждая операция.
6. Отмена: `DELETE /v1/me/deletion` или `POST /v1/ops/deletion-requests/{id}/cancel` (поддержка — только по просьбе пользователя после проверки личности, step-up, обязательные `verificationMethod` и `note`, аудит `account_deletion_cancelled_by_support`). Ограничение сессии снимается сразу (claim проверяется по статусу запроса, а не по сроку токена), статус `cancelled`, push + WS `cancelled`. Данные не восстанавливаются — потому что при запросе ничего не удалялось; только отозванные сессии остаются отозванными. Отмена с сайта не предусмотрена (решено S.I.A 05.12.2026).

#### 6.10.3 Блокеры
Проверяются при запросе, при чтении `GET /v1/me/deletion` и перед очисткой. Все найденные — в `details.blockers[]` (`{kind, count, refs[≤10], amount?}`), код ответа — один, по приоритету «активное › спор › долг › невыплаченный остаток › fraud_hold › партнёр». `fraud_hold` подачу не блокирует (не входит в `filingBlockers`).
| Вид (`DeletionBlockerKind`) | Условие | Код |
|---|---|---|
| `active_order` | Нефинальный заказ любого типа, включая `scheduled`, в роли клиента или исполнителя, **кроме** заказа в споре (он — `open_dispute`); в 0.5+ — также заказы маркетплейса, грузовые, выездные услуги, торг | `DELETION_BLOCKED_ACTIVE_ORDER` |
| `active_trip` | Поездка исполнителя (межгород) в `published`/`departed` с живыми бронями или идущая | `DELETION_BLOCKED_ACTIVE_ORDER` |
| `active_booking` | Бронь пассажира в нефинальном статусе; запрос межгорода с принятой ставкой | `DELETION_BLOCKED_ACTIVE_ORDER` |
| `open_dispute` | Заказ в `disputed` или `dispute.status = open` в любой роли | `DELETION_BLOCKED_DISPUTE` |
| `unpaid_debt` | Исполнитель должен платформе любую сумму > 0 (долг по комиссии; ledger, §9). Решено S.I.A 05.12.2026: порог — любая ненулевая сумма | `DELETION_BLOCKED_DEBT` |
| `pending_payout` | Платформа должна исполнителю невыплаченную сумму; выплата в `draft`/`approved`. Решено S.I.A 05.12.2026: сначала выплатить, потом удалять — отдельный код | `DELETION_BLOCKED_PENDING_PAYOUT` |
| `partner_owner` | Пользователь — единственный владелец активного партнёра | `DELETION_BLOCKED_PARTNER_OWNER` |
| `fraud_hold` | Открытое расследование мошенничества / аккаунт заблокирован за мошенничество. **Не блокирует подачу:** запрос принимается (`201`, статус сразу `on_hold`). Очистка и `expedite` ждут закрытия расследования (`409 DELETION_BLOCKED_FRAUD_HOLD`). Решено S.I.A 05.12.2026 | `DELETION_BLOCKED_FRAUD_HOLD` |

Не блокируют (решено S.I.A 05.12.2026 для жалоб): открытые жалобы (жалоба — не спор), завершённые заказы в окне претензии (если в льготный период откроют спор — запрос уйдёт в `on_hold`, см. ниже), завершённые брони и поездки. Если блокеры появляются после запроса (спор по уже завершённому заказу, новая комиссия), запрос в `scheduledPurgeAt` получает статус `on_hold` с WS `account.deletion` (`on_hold`), очистка ждёт; ops видит запрос в очереди с `hasBlockers = true`. Заново проверяет каждый проход задания очистки.

#### 6.10.4 Роли, исполнители и партнёры
- **Клиент.** Удаляется аккаунт целиком.
- **Исполнитель.** Запрос на аккаунте удаляет **обе** роли (клиент и исполнитель) — отдельного «удалить только исполнителя» в 0.5.0 нет [ДОП]. Блокеры исполнителя: активные заказы, долг/выплаты, спор. Исполнитель уходит с линии, навыки и режимы деактивируются, предложения не приходят. Документы (ВУ, техпаспорт, фото авто) и их метаданные удаляются при очистке, **если** юрист не потребует хранить их по сроку (Q-26, дополняет вопрос 22): тогда они уходят в зашифрованный архив с доступом только у `admin`, с аудитом и автоудалением по сроку, а в основной системе их нет.
- **Партнёр (магазин, аптека и т. п.).** Запрос на аккаунте удаляет **пользователя** и его членство (`partner_staff`). **Организация** этим не удаляется: удаление организации партнёра — ручная ops-процедура, не публичный эндпоинт: (1) партнёр или ops инициирует закрытие по заявке; (2) точки переводятся в `closed`, каталог снимается с витрины, новые заказы не принимаются; (3) завершаются активные заказы, споры и расчёты (`partner_settlements`, выплаты); (4) оферта, акты сверки и финансовые записи обезличиваются и хранятся по сроку; (5) контактные данные и файлы (логотип, фото товаров с лицами) удаляются; (6) фиксируется в аудите `partner_status`. Пока пользователь — единственный владелец активного партнёра, запрос возвращает `409 DELETION_BLOCKED_PARTNER_OWNER` (владельца назначают другим сотрудником либо закрывают организацию через ops).

#### 6.10.5 Что удаляется, что обезличивается, что хранится
Одна очистка = одна идемпотентная и возобновляемая процедура (шаги можно повторять после сбоя; прогресс — в `account_deletion_requests.progress`, статус `purging`).
| Данные | Действие при очистке |
|---|---|
| Имя, фамилия, аватар (файл в хранилище), язык | **Удаляются** |
| Телефон (`users.phone`) | **Удаляется**; в хранимых записях — `phone_hash = HMAC-SHA-256(pepper, E.164)`, ключ в секретах, не в БД [ДОП: либо без хеша — решает юрист, Q-26] |
| Сохранённые места и адреса (`saved_places`) | **Удаляются** |
| Устройства, push-токены, сессии, refresh-хеши, привязка Telegram | **Удаляются**; push-токены в льготный период хранятся только ради уведомлений удаления |
| Документы исполнителя, фото авто, `verification_history` | **Удаляются** (архив — по Q-26) |
| Треки исполнителя и точки «на линии без заказа» | **Удаляются** (в 0.5 общая политика сроков — ТЗ-1 Q-12) |
| Чаты заказов и фото к заказам (вручение, посылка) | **Удаляются**; исключение — замороженные пакеты доказательств закрытых споров (`evidence-export`): хранятся обезличенно до конца срока [ДОП] |
| Имена и телефоны получателей/отправителей, введённые пользователем | **Удаляются** (персональные данные третьих лиц) |
| Заказы, поездки, брони, межгородские запросы и ставки | **Обезличиваются и хранятся**: `userId`/`executorId` → tombstone-идентификатор (один на удалённого пользователя, обратной связи с настоящим `id` нет), адреса — координаты округляются до 2 знаков, текст адреса и комментарии удаляются; зона, цена, статусы, время — остаются |
| Платежи, возвраты, фискальные чеки, `ledger_*`, `payouts` | **Обезличиваются и хранятся** 5 лет [ДОП: уточнить у юриста налоговый срок]; ссылка на пользователя — tombstone, телефон — `phone_hash` |
| Согласия `policy_consents` (версия правил, `acceptedAt`, `firstTripId`, хеш IP и `deviceId`) | **Обезличиваются и хранятся** как доказательство (согласие водителя с правилами `rideshare_driver`); автор — tombstone; срок — как финансовые записи [ДОП] |
| Оценки | Остаются в агрегатах исполнителя; авторство → tombstone |
| Жалобы и споры | Автор → tombstone; текст жалобы удаляется после закрытия; решение и исход остаются |
| `audit_log` | Append-only; субъект → tombstone (единственная разрешённая операция обезличивания, сама пишется как `account_deletion_completed`); событий-просмотров с телефоном в аудите нет |
| Логи приложений | Без телефонов и токенов (ТЗ-1 §12); ротация по обычному сроку |
| Бэкапы | Данные удалённого аккаунта исчезают из бэкапов по обычной ротации (срок указать в политике конфиденциальности, [ДОП] ≤ 35 суток) |

Пока действует `fraud_hold`, очистка не начинается: материалы, необходимые для дела (причина и история блокировки, связанные записи аудита, пакеты доказательств и платёжные следы по делу, хеши идентификаторов), удерживаются на законном основании до закрытия расследования. После закрытия действует обычная матрица выше (`state-machine.json#/accountDeletion/dataHandling/retainedUntilInvestigationCloses`).

Для контрагентов форма ответов не меняется: `id` — tombstone, `firstName` — локализованная подпись «Удалённый пользователь» / «O‘chirilgan foydalanuvchi», `avatarUrl` отсутствует, телефона нет и раньше не было. По истечении срока хранения второе задание `retention-sweep` окончательно удаляет обезличенные записи. После очистки номер можно зарегистрировать заново: это новый аккаунт с новым `id`, связи со старым нет.

#### 6.10.6 Задания (pg-boss) и состояния
Состояния — `state-machine.json#/accountDeletion`: `scheduled` → `purging` → `completed`; `scheduled | on_hold` → `cancelled` (пользователь или поддержка по его просьбе); сразу в `on_hold` при `fraud_hold`; `scheduled` → `on_hold` → `purging`; `on_hold` → `scheduled`, если блокеры сняты до конца льготного периода; `expedite` — `scheduled` → `purging` (только по юридическому запросу, `fraud_hold` не снимает). Льготный период 30 суток, напоминание за 3 суток (решено S.I.A 05.12.2026).
- `account-deletion-reminder` — по таймеру `scheduledPurgeAt − min(reminderBeforePurgeSec, graceSec / 2)` (3 суток, решено S.I.A 05.12.2026): push + WS `reminder` + SMS; отменяется вместе с запросом.
- `account-deletion-sweep` — период `purgeSweepIntervalSec` (production 1 час [ДОП], staging 30–60 с): выбирает `scheduled`/`on_hold` с `scheduledPurgeAt ≤ now()` (часы приложения — на staging их двигает `POST /v1/test/clock`), проверяет блокеры → `purging` или `on_hold`; `purging` — выполняет шаги 6.10.5 по порядку, при завершении: статус `completed`, **отзыв всех сессий и закрытие всех WS кодом `4403`**, SMS «аккаунт удалён» (без токенов), аудит `account_deletion_completed`.
- `retention-sweep` — раз в сутки: окончательное удаление обезличенных записей старше `anonymisedRetentionDays` (1825, [ДОП]).
- Задания идемпотентны (повторный запуск безопасен), используют `singletonKey = requestId`, ретраи с backoff, алерт при `purging` дольше N минут.

#### 6.10.7 Веб-страница `https://driveuz.uz/account/delete`
- Решение S.I.A 05.12.2026: публичная **статическая страница с формой** на `driveuz.uz` (uz/ru), деплой на Vercel, хостинг позже ведёт Viki (DevOps); **без** входа в приложение. Ссылка указывается в карточке Google Play («Data deletion») и в политике конфиденциальности. Текст страницы: что удаляется, что хранится по закону и сколько, срок 30 суток, как отменить.
- Поток: номер и CAPTCHA → `POST /v1/public/deletion-requests` `{phone, captchaToken, captchaProvider?}` → код → `POST /v1/public/deletion-requests/{requestId}/confirm` (с `Idempotency-Key`, чтобы повтор после обрыва не сгорел на одноразовом коде) → «Запрос принят, очистка не раньше `scheduledPurgeAt`; чтобы отменить, войдите в приложение по SMS-коду до этой даты».
- CAPTCHA обязательна (MUST, ревью X 05.12.2026): Cloudflare Turnstile, запасной — hCaptcha. Нет токена → `400 VALIDATION_FAILED`; неверен, истёк или не прошёл проверку → `400 CAPTCHA_INVALID`. Если сервис CAPTCHA недоступен, страницу не выключаем (требование Play): proof-of-work или ужесточение `perIp` до 5/10 мин, без «открытого» режима.
- Правила: CORS — только `https://driveuz.uz`; `X-Device-Id` — анонимный UUID браузера (необязателен и не считается защитой). Ответ шага 1 одинаков для существующего и неизвестного номера (тело, статус и время: паддинг не ниже ~300 мс и близкий к p95 пути с SMS; один генератор UUID). SMS только на номер существующего аккаунта; «нейтральная» SMS не шлётся. «Пустой» `requestId` хранится с тем же TTL 3 мин. `requestId` привязан к номеру: другой `phone`, неизвестный или пустой id → `400 OTP_INVALID` (не `404`); истёкший → `400 OTP_EXPIRED`. На публичном confirm `409 DELETION_BLOCKED_*` (виды и количество без идентификаторов; страница говорит «завершите активный заказ в приложении») допускается только после верного кода — в этом отличие от порядка проверок в приложении.
- Лимиты — в таблице 6.10.1 (ревью X 05.12.2026).
- Отмена с сайта не предусмотрена (решено S.I.A 05.12.2026): отмена — в приложении или через поддержку после проверки личности.

#### 6.10.8 Уведомления
Все через outbox в транзакции + pg-boss (ТЗ-1 §11). SMS при запросе, напоминании, отмене и завершении очистки — обязательны (ревью X 05.12.2026):
| Событие | Push | WS `account.deletion` | SMS |
|---|---|---|---|
| Запрос принят (`requested`) | ✓ | ✓ | ✓ обязательно (защита от угона номера; единственный канал для запроса с сайта) |
| За 3 суток до очистки (`reminder`) | ✓ | ✓ | ✓ |
| Очистка отложена из-за блокеров (`on_hold`) | ✓ | ✓ | — |
| Отмена (`cancelled`) | ✓ | ✓ | ✓ обязательно («запрос на удаление отменён»; и когда отменяет поддержка) |
| Очистка завершена | — | закрытие всех соединений `4403` | ✓ без токенов |
Шаблоны uz/ru; в SMS нет персональных данных, кроме даты.

#### 6.10.9 Ops и админка
- Раздел «Удаление аккаунтов»: очередь (`status`, `source`, `hasBlockers`, диапазон дат), карточка (хронология, блокеры); телефон — только `MaskedPhone`, полного номера нет (чтение раскрытия не требует аудита).
- **Обхода льготного периода нет**, кроме досрочной очистки по юридическому запросу [ДОП]: `POST …/expedite {legalRequestRef, note?}`, `supervisor` или `admin`, step-up; только из `scheduled`; блокеры не снимает (при блокерах, включая `fraud_hold`, — `409 DELETION_BLOCKED_*`). Аудит `account_deletion_expedited` с номером запроса.
- Отмена по просьбе пользователя после проверки личности: `POST …/cancel {verificationMethod, note}` (оба обязательны), step-up, `supervisor`/`admin`, аудит `account_deletion_cancelled_by_support` (решено S.I.A 05.12.2026).
- Блокеры закрываются штатными ops-процедурами: споры — `opsResolveDispute`, долг и выплаты — леджер и пакеты выплат (§6.9, §9), заказы — обычная отмена или завершение; расследование мошенничества — закрытием дела (после этого `fraud_hold` снимается).
- Организации-партнёры — процедура 6.10.4.

#### 6.10.10 Тестовые хуки и конфигурация
`GET /v1/test/config` → `accountDeletion {graceSec, reminderBeforePurgeSec, purgeSweepIntervalSec, anonymisedRetentionDays}`, а также `smsBudget`, `otpLockout`, `otpResendBackoffSec` и `rateLimits` (включая `sharedOtpSms` и `perSubnet`). На staging льготный период укорочен конфигурацией деплоя, например `graceSec = 600`, `purgeSweepIntervalSec = 30`; production — `graceSec = 2592000` (30 суток) и `reminderBeforePurgeSec = 259200` (3 суток), решено S.I.A 05.12.2026; `anonymisedRetentionDays` по-прежнему [ДОП]. Без укорочения: `POST /v1/test/clock {offsetSec ≥ graceSec}` (сброс — `DELETE /v1/test/clock`) и ближайший проход `account-deletion-sweep`. OTP тестовых номеров виден в `GET /v1/test/outbox`. В production фиксированные коды, в том числе для удаления, недопустимы.

#### 6.10.11 Критерии приёмки (удаление аккаунта)
- D1. Все операции 6.10.1 есть в `openapi.yaml` с `x-error-codes`, `x-rate-limit`, `x-audit`, ответы совпадают с контрактом (`npm run validate`, провайдерские тесты).
- D2. `POST /v1/me/deletion` без блокеров → `201`, статус `scheduled`, `scheduledPurgeAt = requestedAt + graceSec`; повтор с тем же `Idempotency-Key` — тот же ответ + `Idempotent-Replayed: true`.
- D3. Для каждого filing-блокера (`active_order`, `active_trip`, `active_booking`, `open_dispute`, `unpaid_debt`, `pending_payout`, `partner_owner`) — ожидаемый `409` с нужным кодом (`unpaid_debt` → `DELETION_BLOCKED_DEBT`, `pending_payout` → `DELETION_BLOCKED_PENDING_PAYOUT`); при нескольких блокерах код по приоритету, а `details.blockers` содержит все; в приложении блокеры проверяются раньше кода (чтобы не сжигать одноразовый код). Для `fraud_hold` без filing-блокеров — `201`, статус `on_hold`; `expedite` и задание очистки при `fraud_hold` — `409 DELETION_BLOCKED_FRAUD_HOLD`. Пока леджера нет (этап 1, §13), блокеры `unpaid_debt` и `pending_payout` не срабатывают: это явно показывается на экране удаления и покрывается приёмкой, чтобы не удалить исполнителя с живым остатком «потому что блокера ещё нет» (ревью X 05.12.2026).
- D4. Неверный код → `400 OTP_INVALID`; 5 попыток на `requestId` → `429 OTP_ATTEMPTS_EXCEEDED`; 10 неверных / 15 мин на номер по цели → lockout 1 ч / 6 ч / 24 ч (цели не глушат друг друга); новый запрос инвалидирует предыдущий код той же цели; код входа не принимается для удаления и наоборот; код чужого номера недействителен. HMAC, константное сравнение; открытый код не хранится и не логируется.
- D5. После запроса: остальные сессии получают закрытие `4403`; текущая и новая (по OTP) сессии получают `403 ACCOUNT_DELETION_PENDING` на всё, кроме списка из 6.10.2 п.5; заказ создать нельзя; исполнитель вне линии и без предложений.
- D6. `DELETE /v1/me/deletion` в `scheduled` и `on_hold` → `204`, ограничение снято, аккаунт работает; в `purging` и без запроса → `409 DELETION_NOT_PENDING`.
- D7. Через `graceSec` задание очистки: без блокеров → `purging` → `completed`; все сессии закрыты `4403`; с блокерами → `on_hold`; после устранения блокера — `purging`.
- D8. После `completed`: персональные данные из 6.10.5 отсутствуют во всех таблицах, файловом хранилище и поисковых индексах (проверочный запрос по `phone_hash`/старому `userId` возвращает только обезличенные записи); заказы, платежи, ledger сохранены с tombstone; согласия сохранены обезличенно; повторная регистрация того же номера создаёт новый аккаунт; контрагенты видят «Удалённый пользователь».
- D9. Аудит: `account_deletion_requested`, `…_cancelled`, `…_completed`, `…_expedited` с `deletionRequestId`, без телефона.
- D10. Уведомления: push + WS (с `seq`) + SMS по таблице 6.10.8; напоминание в середине периода при коротком `graceSec`.
- D11. Веб: ответ шага 1 одинаков для существующего и несуществующего номера (тело, статус и время: паддинг не ниже ~300 мс / p95 SMS-пути); «пустой» `requestId` хранится TTL 3 мин, генератор UUID один; SMS на неизвестный номер (включая «нейтральную») не уходит; `requestId` привязан к номеру; неизвестный id → `400 OTP_INVALID`, не `404`. CAPTCHA обязательна (`captchaToken`; ошибка — `400 CAPTCHA_INVALID`). Лимиты 6.10.1 дают `429` с `Retry-After` и `retryAfterSec`. CORS закрыт для чужих источников. `409 DELETION_BLOCKED_*` без идентификаторов и только после верного кода.
- D12. Ops: список и карточка `supervisor`/`admin` (`operator` → `403`); `expedite` без step-up → `401 OTP_REQUIRED`, без `legalRequestRef` → `400`, при блокерах (включая `fraud_hold`) → `409`. `cancel` без step-up → `401 OTP_REQUIRED`, без `verificationMethod` или `note` → `400`, из `purging` → `409 DELETION_NOT_PENDING`; тело — схема `OpsDeletionCancelRequest`. После отмены пользователем или поддержкой — push, WS `cancelled` и SMS «запрос на удаление отменён»; аккаунт снова обычный.
- D13. `GET /v1/test/config` отдаёт `accountDeletion`, `smsBudget`, `otpLockout`, `otpResendBackoffSec` и `rateLimits` (включая `sharedOtpSms` и `perSubnet`); сдвиг часов запускает очистку на staging.

---
## 7. Машины состояний по услугам

Источник истины — `state-machine.json` (`#/machines` для `Order`, `#/intercity/machines` для межгорода). Новые машины добавляются туда же в 0.5 (`#/machines/cargo`, `#/machines/field_service`, `#/machines/taxi_bargaining`, `#/market/machines/market_order`, `#/intercity/machines/proposal`, `#/executorSkill`, `#/partner`) с проверкой в `check-schemas.mjs`. Переход вне машины → `409 INVALID_TRANSITION`. Каждый переход: транзакция + блокировка строки + `version+1` + outbox-событие.

### 7.1 Такси (fixed) и доставка — без изменений
Такси — ТЗ-1 §6.1 (`scheduled → searching → assigned → arrived → in_progress → completed`, `cancelled`, `expired`). Доставка — `api-ws-contract-draft.md` §6.2 (`picked_up`, `arrived_dropoff`, `returning`, `returned`, `disputed`). Мото-курьер использует ту же машину доставки.

### 7.2 Такси с торгом
```mermaid
stateDiagram-v2
    [*] --> bidding: client createOrder(bargaining)
    bidding --> bidding: client поднял цену (ставки ниже — void)
    bidding --> assigned: client выбрал ставку
    bidding --> expired: T_bargain без выбора
    bidding --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> bidding: executor отказался (до arrived) [ДОП]
    assigned --> cancelled: client / operator
    arrived --> in_progress: executor start
    arrived --> cancelled: client / executor no_show после T_noshow / operator
    in_progress --> completed: cash_received + complete
    in_progress --> cancelled: только operator
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```
`OrderStatus` += `bidding` — новое (контракт 0.5). Машина ставки `order_bid` = машина `Bid` межгорода (`active → accepted | rejected | withdrawn | expired | void`). Цена заказа после выбора = цена ставки, фиксируется и больше не меняется.

### 7.3 Грузовая доставка
```mermaid
stateDiagram-v2
    [*] --> searching
    [*] --> scheduled: scheduledAt
    scheduled --> searching: T_lead
    searching --> assigned: accept / operator assign
    searching --> expired: T_search_cargo
    searching --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> cancelled: client / operator
    arrived --> loading: loading_started (фото груза)
    loading --> in_transit: loading_finished
    in_transit --> unloading: arrived_dropoff + unloading_started
    unloading --> completed: unloading_finished + cash_received + complete
    arrived --> cancelled: no_show после T_noshow / client / operator
    loading --> cancelled: operator
    in_transit --> disputed: claim / operator
    unloading --> disputed: claim / operator
    disputed --> completed: resolve
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```
Новые статусы `loading`, `in_transit`, `unloading` [ДОП: можно отображать в существующие `in_progress`/`arrived_dropoff`, чтобы не расширять `OrderStatus`, [Q-21]].

### 7.4 Заказ маркетплейса
```mermaid
stateDiagram-v2
    [*] --> created: client checkout
    created --> accepted: partner accept
    created --> rejected: partner reject / T_partner_accept
    created --> cancelled: client
    accepted --> assembling: start_assembly
    accepted --> cancelled: client (бесплатно [ДОП]) / operator
    assembling --> awaiting_substitution: замена предложена
    awaiting_substitution --> assembling: client ответил / T_substitution
    assembling --> assembled: assembled (итог пересчитан)
    assembled --> courier_assigned: доставка assigned
    courier_assigned --> picked_up: handed_to_courier (код выдачи)
    picked_up --> delivered: доставка completed
    picked_up --> delivery_failed: доставка returned / cancelled
    assembling --> cancelled: operator / partner (нет товара полностью)
    delivered --> disputed: client claim (72 ч)
    disputed --> closed: resolve
    delivered --> closed: окно претензий истекло
    rejected --> [*]
    cancelled --> [*]
    closed --> [*]
    delivery_failed --> [*]
```
Правила:
- Итог после сборки может только **уменьшиться** (отсутствие/замена дешевле) или вырасти не более чем на `+10%` для весовых товаров [ДОП]; рост сверх — только с согласия клиента (`awaiting_substitution`).
- Связь с дочерней доставкой: `assembled` (или раньше по позднему вызову) создаёт `Order(delivery)`; статусы доставки проецируются на `market_order`, события идут обоим.
- `delivery_failed`: товар возвращается в точку, деньги — по §9.5.

### 7.5 Выездные услуги (шиномонтаж, перегон)
```mermaid
stateDiagram-v2
    [*] --> searching
    [*] --> scheduled: scheduledAt
    scheduled --> searching: T_lead
    searching --> assigned: accept / assign
    searching --> expired: T_search
    searching --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> cancelled: client / operator (после T_free_cancel — плата за выезд [ДОП])
    arrived --> quote_pending: tire: смета
    quote_pending --> quote_pending: новая смета (superseded)
    quote_pending --> in_progress: client accept
    quote_pending --> completed: client decline → оплата только выезда
    arrived --> act_before: ferry: акт до
    act_before --> in_progress: client confirm акта / start
    in_progress --> act_after: ferry: прибыли, акт после
    act_after --> completed: client confirm / handover-code + cash_received
    in_progress --> completed: tire: complete + cash_received
    in_progress --> disputed: claim / ops
    act_after --> disputed: client dispute акта
    disputed --> completed: resolve
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```
`act_before`/`act_after` [ДОП] — подстатусы `arrived`/`in_progress` (флаги `details.actBeforeId`, `actAfterId`), чтобы не плодить `OrderStatus`; guard: `start` без акта → `409 VEHICLE_ACT_REQUIRED`, `start` в `quote_pending` → `409 QUOTE_PENDING`.

### 7.6 Межгород — без изменений [0.4]
Запрос/ставка — ТЗ-1 §6.3; поездка/бронь — ТЗ-1 §6.4 (включая `expired` по `T_trip_stale`, каскад `trip_cancelled`, автоматический `no_show`). Добавляется `SeatBooking.origin = proposal` (сразу `confirmed`) и машина предложения:
```mermaid
stateDiagram-v2
    [*] --> pending: client proposal
    pending --> accepted: executor accept (→ SeatBooking confirmed)
    pending --> declined: executor decline
    pending --> withdrawn: client
    pending --> expired: TTL / departureAt − 60 мин
    pending --> void: поездка full/cancelled/departed/expired, цена поездки снижена ниже предложения
    accepted --> [*]
    declined --> [*]
    withdrawn --> [*]
    expired --> [*]
    void --> [*]
```

### 7.7 Навык исполнителя и партнёр
```mermaid
stateDiagram-v2
    [*] --> pending: apply
    pending --> approved: driver_verifier
    pending --> rejected: driver_verifier (reason)
    rejected --> pending: повторная заявка
    approved --> suspended: supervisor / жалобы
    suspended --> approved: supervisor
    approved --> expired: system, истёк документ
    expired --> pending: новый документ
```
```mermaid
stateDiagram-v2
    [*] --> draft: заявка
    draft --> pending_review: подана
    pending_review --> active: partner_onboarding (договор, документы)
    pending_review --> draft: вернуть на доработку
    active --> suspended: ops (reason)
    suspended --> active: ops
    active --> terminated: ops (step-up)
    suspended --> terminated: ops
```
Приостановка навыка/партнёра: активные заказы доводятся до конца [ДОП], новые не поступают; точки скрываются из каталога.

---

## 8. Модели цены

| Режим (`pricingMode`, новое (контракт 0.5) — расширяет `PricingStrategy`) | Где | Как считается | Кто фиксирует |
|---|---|---|---|
| `fixed` | taxi, delivery (car/moto), cargo, tire_service (выезд), car_ferry | Квота `quoteId` (TTL 5 мин [ДОП]): матрица зона→зона / маршрут / «подача + км» [0.4]; для cargo + грузчики и включённое ожидание; надбавки (ночь, праздник) вручную; округление до 500 сум [ДОП, ТЗ-1]. Клиент всегда видит итог | Сервер (`QUOTE_EXPIRED`) |
| `bargaining` | intercity [0.4]; taxi за флагом (новое) | Клиент предлагает в коридоре; исполнители ставят; итог = выбранная ставка | Ставка |
| `per_seat` | intercity Trip [0.4] | `total = seats × pricePerSeat`, цена в коридоре маршрута; встречная цена (новое) — `коридор.min ≤ p < pricePerSeat` | Водитель / принятое предложение |
| `free` | intercity Trip (новое) | 0 сум, без комиссии | Водитель |
| `catalog` | marketplace (новое) | `Σ(qty × цена оффера) + deliveryFee + serviceFee − скидка`; доставка — по тарифу `delivery` от точки до клиента (или фикс. по зоне точки [ДОП]); весовые — по факту сборки | Снимок цен в `quoteId`, пересчёт после сборки по правилам §7.4 |
| `fixed + on_site_quote` | tire_service | Выезд фикс + смета по прайс-листу региона | Смета, принятая клиентом |
| Доплаты вне квоты | cargo (ожидание), taxi (платное ожидание — ТЗ-1 [ОТКР]) | Только по событиям с временем, по тарифу | Сервер |

Правила:
- Конфиг `service_types.pricingModes[]` проверяется при сохранении: `bargaining` разрешён для `intercity` и (только при флаге `taxiBargaining`) для `taxi`; для остальных → отклонение конфига. Запрос с неразрешённым режимом → `422 PRICING_MODE_NOT_ALLOWED`.
- Коридоры (`price_corridors`) задаёт tariff_admin; рекомендуемая цена отдаётся клиенту в квоте/подсказке.
- Динамический сёрдж — не в MVP (ТЗ-1). Промо — отдельная строка леджера за счёт платформы.
- Все цены — целые сумы, `Money`.

---

## 9. Платежи, комиссии, выплаты, расчёты с партнёрами

### 9.1 Методы оплаты
- **MVP — наличные** для всех услуг (`PaymentMethod: cash` [0.4]); `cashChangeFrom` [0.4].
- **Фаза 1.5 — карта через провайдера** (Payme/Click — `PaymentProvider` [0.4]): токенизация у провайдера, свой ввод карты запрещён (PCI DSS); холд при создании, списание по факту (маркетплейс — после сборки). Для маркетплейса онлайн-оплата желательна раньше (сумма заказа большая для наличных у курьера) — [Q-6].

### 9.2 Поток денег при наличных (проводки)
| Услуга | Кто получает наличные | Проводки (упрощённо) |
|---|---|---|
| Такси, доставка, грузовые, выездные | Исполнитель, вся сумма | `client → executor` (вне системы, фиксируем `cash_received`); `executor: долг комиссии → platform` (комиссия по правилу) |
| Попутчики `per_seat` | Водитель при посадке | Комиссия с брони [ОТКР, ТЗ-1 Q-9]; при `free` — 0 |
| Маркетплейс | **Курьер**, вся сумма (товары + доставка) | `cash_in_transit:{courier}` += сумма; при сдаче наличных в кассу / взаимозачёте: товары → `partner` (минус комиссия маркетплейса), доставка → `courier` (минус комиссия доставки) [ДОП: курьер обязан инкассировать в течение 24 ч; лимит наличных на руках у курьера — [Q-7]] |

Альтернатива для маркетплейса [ДОП]: курьер выкупает заказ у партнёра своими деньгами — **не рекомендуем** (барьер для курьеров). Выбор — [Q-7].

### 9.3 Комиссии
- `commission_rules` по `serviceType` × регион × период: `percent`, `fixed_per_order`, `fixed_per_seat`, `subscription` (смена/день), `zero` (стартовый период для новых исполнителей/партнёров).
- Значения — от Мухаммада [Q-5]; в MVP [ДОП] заводим 0% / промо-период, механизм готов.
- Комиссия считается в момент `completed` (для маркетплейса — `closed`) и пишется проводкой в той же транзакции.
- **Порог долга** исполнителя (наличные → долг комиссии): при превышении `goOnline` → `409 DEBT_LIMIT_EXCEEDED`; погашение — пополнение через провайдера (1.5) или взнос в офис/кассу, проводку делает finance/supervisor (step-up, аудит).

### 9.4 Выплаты и расчёты с партнёрами
- **Партнёры:** период расчёта — неделя [ДОП]; `partner_settlements` = продажи − возвраты − комиссия маркетплейса − штрафы (отмены по вине партнёра [ОТКР]) ± корректировки. Акт сверки (PDF/XLSX) в панели партнёра. Выплата — реестр `payout_batches`, утверждение finance (step-up), оплата вручную банком, отметка `mark-paid` с номером п/п. Автоматические выплаты — фаза 2.
- **Исполнители:** при наличных — выплат нет, только долг комиссии; при онлайн-оплате (1.5) — накопленный баланс, выплата по реестру (неделя [ДОП]), минимальная сумма [ДОП 50 000 сум].
- Реквизиты меняются со step-up, изменение замораживает выплаты на 24 ч [ДОП] (антифрод).

### 9.5 Возвраты и споры
| Ситуация | Решение [ДОП] |
|---|---|
| Маркетплейс: отсутствие позиции | Позиция не оплачивается (наличные — курьер берёт меньше; карта — частичное списание) |
| Маркетплейс: брак/недовложение после доставки | Спор (72 ч, фото); решение supervisor: компенсация из счёта партнёра или платформы |
| Маркетплейс: `delivery_failed` по вине клиента | Оплата доставки клиентом [ОТКР]; товар — в точку |
| Отмена клиентом после выезда (шиномонтаж/перегон/грузовые) | Плата за выезд/подачу [ОТКР, [Q-8]] |
| Ущерб машине при перегоне | Спор по актам до/после; ответственность — [Q-9] |
| Возврат наличных | Только корректировка леджера supervisor со step-up и аудитом |

### 9.6 Фискализация
Как ТЗ-1 [Q-13]: обязательна для онлайн-оплат (ОФД, ИКПУ). Для маркетплейса чек на товары выдаёт **партнёр** (продавец) [ДОП], на доставку и сервисный сбор — агрегатор; `products.ikpu` обязателен для онлайн-оплаты.

Требования (из ТЗ-1): деньги меняются только проводками двойной записи в одной транзакции со сменой статуса; вебхуки `POST /v1/payments/{provider}/callback` идемпотентны по id транзакции; ежедневная сверка с провайдером.

---

## 10. Уведомления (push / SMS / WS)

Каналы и правила — ТЗ-1 §11 без изменений: все внешние отправки через outbox в той же транзакции + pg-boss с ретраями и дедупликацией; в push нет ПД, координат, текста чата, кодов и чужих цен, в данных только `{type, id, version}`; WS-события с `seq` и ack; при отсутствии ack на offer за 3 с — high-priority push; на staging всё уходит в `/v1/test/outbox` (`testOutbox`).

Новые WS-каналы/события (новое (контракт 0.5)):
- `/v1/ws` (client): `market_order.status`, `market_order.substitution`, `order.bid`, `order.bid.removed`, `field_quote.proposed`, `vehicle_act.created`, `proposal.status`.
- `/v1/ws` (executor): `order.feed.new|closed` (торг такси), `order.bid.status`, `trip.proposal`, `skill.status`, `executor.state` (+ `reason: skill_changed`, `debt_limit`).
- `/v1/partner/ws` (новый канал, аудитория `partner`): `partner.order.new`, `partner.order.status`, `partner.order.courier` (курьер назначен/прибыл), `partner.catalog.moderation`, `partner.import.done`.
- `/v1/ops/ws`: новые «внимание» — партнёр не принял заказ, сборка просрочена, торг без ставок, грузовой без исполнителя N мин, смета выше прайса, спор по акту, долг исполнителя выше порога.

| Событие | Клиент | Исполнитель | Партнёр | Канал |
|---|---|---|---|---|
| Новый заказ маркетплейса | — | — | ✓ (звук, повтор каждые 30 с до принятия [ДОП]) | WS + push; SMS владельцу, если не принят за 2 мин [ДОП] |
| Заказ принят / собран / курьер забрал / доставлен | ✓ | — | ✓ | WS + push |
| Замена товара | ✓ (требует ответа) | — | ✓ ответ | WS + push |
| Новая ставка (торг такси) | ✓ | — | — | WS (push — только первая ставка [ДОП]) |
| Ставка выбрана / не выбрана | — | ✓ | — | WS + push |
| Смета мастера | ✓ | — | — | WS + push |
| Акт перегона | ✓ | — | — | WS + push; SMS получателю с кодом, если клиента нет в машине |
| Встречная цена (попутчики) | — | ✓ | — | WS + push |
| Ответ на встречную цену | ✓ | — | — | WS + push |
| Навык одобрен/отклонён, документ истекает (за 14 и 3 дня) | — | ✓ | — | push + SMS [ДОП] |
| Выплата/акт сверки | — | ✓ | ✓ | push |
| Статусы телефонных клиентов (оператор) | SMS | — | — | SMS (Eskiz, резерв Play Mobile) |

SMS: OTP, коды вручения, получатели без приложения, критичные для партнёров; шаблоны uz/ru, alpha-name; лимиты OTP — как 0.4 (по номеру и устройству, по IP только flood).

---

## 11. Приложения и панели: что backend отдаёт каждой

| Приложение | Аудитория | Основные группы API | Особое |
|---|---|---|---|
| Клиентское (RN + Expo) | client | §6.0–6.7 | Одно приложение на все услуги; `listServices` управляет витриной по региону; `getMeState` возвращает все активные сущности |
| Исполнителя «Zoomer Partner» | executor | §6.1–6.8 | Одно приложение; навыки и режимы; лента торга; поездки и брони; офлайн-очередь действий с `at`; баланс |
| Приложение/веб-панель партнёра [ДОП: адаптивный веб + PWA для планшета в точке; нативное — позже, [Q-11]] | partner | §6.4.2 | Звук на новый заказ, очередь сборки, импорт каталога, расчёты |
| Веб-админка | ops | §6.9, §6.4.4, §6.7 п.3 | Онбординг и модерация партнёров и исполнителей, тарифы, комиссии, флаги регионов, споры, отчёты, аудит; пароль + TOTP + IP-allowlist/VPN; сессия 15 мин / простой 30 мин / максимум 12 ч |

---

## 12. Нефункциональные требования

Все требования ТЗ-1 §12 сохраняются. Ниже — уточнения и добавления.

| Тема | Требование |
|---|---|
| Задержки | REST p95 ≤ 300 мс, p99 ≤ 800 мс; `fares/estimate` p95 ≤ 700 мс; WS от коммита p95 ≤ 1 с; подбор ≤ 100 мс; поиск поездок p95 ≤ 500 мс (ТЗ-1). **Новое [ДОП]:** каталог/поиск товаров p95 ≤ 400 мс (Postgres FTS + `pg_trgm`, uz/ru); `checkout/estimate` p95 ≤ 600 мс; доставка нового заказа партнёру (WS) p95 ≤ 2 с; пакет остатков 500 позиций ≤ 3 с |
| Доступность | 99,5% в месяц для API и WS [ДОП, ТЗ-1 Q-14]; RPO ≤ 15 мин, RTO ≤ 4 ч [ДОП]; плановые окна допустимы, WS закрывается `1012` |
| Масштаб MVP [ДОП] | ТЗ-1 цифры + 100 партнёров / 300 точек, 50 000 товаров, 3 000 заказов маркетплейса в сутки, 200 грузовых и 300 выездных заказов в сутки; нагрузочный тест ×3 на 1 VM 4 vCPU / 8 ГБ + отдельная VM БД при росте |
| Консистентность | Переходы — транзакция + `SELECT … FOR UPDATE` + `version`; атомарные выбор ставки (такси и межгород), принятие встречной цены, резерв мест, списание остатков при checkout (резерв остатка до `accepted`/отмены [ДОП]) |
| Безопасность | Контракт §7 и ревью X: ES256, refresh хешем с ротацией, ops — TOTP и step-up, RBAC по `x-roles` + скоупы `partnerId/storeIds/regionScope`, `404` за чужое, только прокси-номера, хеш кодов вручения/выдачи, CSP админки, секреты вне git, `pnpm audit`, пентест до релиза. **OTP (вход и удаление, ревью X 05.12.2026):** HMAC + константное сравнение, общий `sharedOtpSms` 10/сутки, ступенчатый lockout, глобальный бюджет `smsBudget` (пилот 5000/сутки), CAPTCHA MUST на публичной форме удаления (Turnstile / hCaptcha), анти-перебор (паддинг, пустые `requestId`), маскирование телефонов и запрет логирования OTP на публичных эндпоинтах и в SMS-шлюзе. **Новое:** антивирус/проверка MIME загружаемых файлов, подписанные S3-ссылки на 5 мин, импорт CSV без формул (защита от CSV-injection в выгрузках), лимиты на импорт |
| ПД | Минимизация. Документы исполнителей и партнёров, реквизиты, номера ВУ — шифрование на уровне полей (ключ вне БД, KMS UzCloud или файл-ключ на хосте [ДОП]); просмотр документа — аудит `document_view`. Телефоны в списках маскированы. Треки — 90 дней; трек перегона — до закрытия спора + 90 дней [ДОП]; рецептурные данные аптек не храним, только флаг «рецепт предъявлен курьеру» [ДОП, [Q-13]] |
| Аудит | Append-only `audit_log`. `AuditAction` += `executor_skill`, `document_view`, `partner_status`, `product_moderation`, `config_change`, `commission_change`, `ledger_adjust`, `payout_approve`, `payout_mark_paid`, `market_refund`, `flag_change`, `proposal_accept` [ДОП] — новое (контракт 0.5). Все существующие (`policy_consent`, `trip_cancel_by_ops`, `booking_late_board`…) сохраняются |
| Локализация данных | **Все** данные, бэкапы, WAL, логи, файлы, документы — в Узбекистане у UzCloud (закон о ПД, ТЗ-1 infra L-1). Зарубежные сервисы (Sentry, Expo push) — только без ПД; push-полезная нагрузка — только `{type, id, version}` |
| Юридическое | Согласия (`policy_consents`, оферта партнёра, условия перегона клиента) неизменяемы, хранятся не меньше срока хранения поездок/заказов ([Q-17] ТЗ-1); выгрузка по исполнителю/партнёру |
| Логи и мониторинг | ТЗ-1; новые метрики: время принятия и сборки партнёром, доля отказов партнёров, OOS-доля, ставок на заказ торга, время до выбора, заполняемость поездок, доля встречных предложений и их принятие, средняя смета vs прайс, долг исполнителей |
| Гео | OSRM недоступен → прямая × 1,3 и `approx`; Nominatim только через `/v1/geo/*`; **Yandex Maps не используется**; профили OSRM: car, (moto = car [ДОП]), truck — отдельный профиль для грузовых [ДОП] |
| Окружения | local, staging (фейковые SMS/push/платежи, `/v1/test/*`, `POST /v1/test/clock`), production |

---

## 13. Этапы

| Этап | Состав | Выход |
|---|---|---|
| **0. Каркас** | ТЗ-1 этап 0 + `regions`/флаги, `skills`, `documents`, `commission_rules`, обобщённые `disputes`; контракт 0.5 — общая часть (ошибки, `pricingModes`, аудитории) | CI зелёный, staging |
| **1. MVP: Янгиер + Хаваст** | Такси fixed; доставка авто **и мото**; навыки и верификация по навыку; наличные + леджер комиссии (0%/промо); ops: заказы, исполнители, навыки, тарифы, флаги, аудит; push/SMS/WS | Реальные заказы такси и доставки |
| **1.1 Попутчики** | Контракт 0.4 полностью + `free` + встречная цена + ops межгорода + связь/оценки броней | Поездки с согласием водителя |
| **1.2 Маркетплейс** | Партнёры (онбординг), каталог, импорт, корзина, заказ, сборка, замены, дочерняя доставка, панель партнёра, недельные расчёты по реестру; категории старта: магазины, аптеки (без рецептурных [ДОП]), хозтовары, цветы | Первые 10–20 партнёров [ДОП] |
| **1.3 Грузовые** | Классы кузова, грузчики, ожидание, предзаказ | |
| **1.5** | Оплата картой (Payme/Click), фискализация онлайн-оплат, выплаты исполнителям, Telegram, второй SMS-провайдер | |
| **2** | Выездной шиномонтаж; перегон (после ответов [Q-9]); такси с торгом — **только если** подтверждён [Q-1] (флаг по регионам); Ташкент | |
| **3** | Автоматические выплаты, промо/лояльность, сёрдж, нативное приложение партнёра, рестораны | |

Порядок 1.1–1.3 [ДОП] — может меняться по решению Мухаммада [Q-4].

**Удаление аккаунта (§6.10) — этап 1 (MVP), блокирует публикацию в Google Play и App Store:** backend нужен до отправки приложений на проверку (в `/workspace/driveuz/store-readiness.md` статус «в контракте 0.5.0-draft, backend ожидается»). Часть про долги и выплаты исполнителей (`unpaid_debt`, `pending_payout`) включается вместе с леджером; пока леджера нет, эти блокеры не срабатывают.

---

## 14. Критерии приёмки по услугам

**Общие** — критерии 1–10 ТЗ-1 §14 (валидация контракта, контрактные тесты, матрица переходов, идемпотентность, `version`/`seq`, таймеры ±2 с через `/v1/test/clock`, нагрузка, безопасность, бэкап, новая услуга конфигом). Плюс:
- G1. Для каждой новой операции в `openapi.yaml` 0.5 заданы `x-roles`, `x-rate-limit`, `x-error-codes`, при необходимости `x-step-up`, `x-audit`; `GET /v1/test/config.rateLimits` показывает все правила.
- G2. `429` содержит `Retry-After` и `details.retryAfterSec`; идемпотентный повтор в лимит не засчитывается; окно «сутки» скользящее 86 400 с (тесты с `/v1/test/clock`).
- G3. Токен `partner` на `/v1/*` клиента/исполнителя/ops → `401 TOKEN_AUDIENCE_MISMATCH`; partner_picker чужой точки → `404`.
- G4. Исполнитель без `approved`-навыка не получает предложения услуги и не может включить режим.

**Такси (fixed)** — T1. Цена заказа = цена квоты, не меняется до `completed`; просроченная квота → `QUOTE_EXPIRED`. T2. Последовательные предложения, лента, ручное назначение работают по `state-machine.json`.

**Доставка авто/мото** — D1. Мото-курьеру не приходят посылки сверх лимитов; D2. Курьер получает только заказы своего `vehicleClass`; D3. Фото, код вручения, споры — как в 0.4 (`deliveryAntiLoss`).

**Грузовые** — C1. Квота учитывает класс кузова, грузчиков, этажи; неподходящие параметры → `422 CARGO_SPEC_UNSUPPORTED`. C2. Платное ожидание начисляется только по событиям `loading_*`/`unloading_*` с `at` и по тарифу; без фото груза `loading_finished` → `409 PHOTO_REQUIRED`. C3. Предложения идут только исполнителям с подходящим классом.

**Маркетплейс** — M1. Каталог показывает только точки, открытые и доставляющие в точку клиента. M2. Checkout с изменившимися ценами → `409 CART_CHANGED`; с отсутствующим товаром → `409 OUT_OF_STOCK`; закрытая точка → `409 STORE_CLOSED`; ниже минимума → `422 MIN_ORDER_AMOUNT`. M3. 20 параллельных заказов на последний товар с остатком 1 → ровно 1 успех. M4. Не принятый за `T_partner_accept` заказ отменяется, клиент и ops уведомлены. M5. Итог после сборки не превышает исходный (кроме весовых в пределах +10%) без согласия клиента. M6. Дочерняя доставка создаётся автоматически; статусы синхронны; курьер не видит цены товаров. M7. Наличные: проводки по заказу дают партнёру `subtotal − комиссия`, курьеру `deliveryFee − комиссия`, сумма по транзакциям = 0. M8. Импорт 5 000 строк завершается ≤ 2 мин с отчётом ошибок по строкам. M9. Партнёр видит только свои точки/заказы; не видит телефон клиента.

**Шиномонтаж** — S1. `start` без принятой сметы (если смета подана) → `409 QUOTE_PENDING`. S2. Отказ от сметы → заказ `completed` с оплатой только выезда. S3. Позиции сметы только из прайс-листа региона; превышение — флаг ops.

**Перегон** — F1. `start` без акта «до» (≥ 4 фото) → `409 VEHICLE_ACT_REQUIRED`; завершение без акта «после» невозможно. F2. Исполнитель без навыка `ferry_driver` (и нужной категории ВУ / КПП) не получает заказ. F3. При отсутствии клиента в машине вручение — по коду получателю. F4. Трек хранится в течение срока спора.

**Такси с торгом** — B1. Без флага региона → `403 FEATURE_DISABLED`; конфиг `bargaining` для `taxi` без флага отклоняется. B2. Цена вне коридора → `422 PRICE_OUT_OF_RANGE` с `details.min/max`. B3. Водитель не видит чужих ставок ни в REST, ни в WS, ни в push (негативные примеры). B4. Параллельный выбор двух ставок → один успех, второй `409 BID_NOT_AVAILABLE`. B5. После выбора цена фиксирована, дальше — машина такси.

**Попутчики** — критерии 11–15b ТЗ-1 без изменений (включая `409 POLICY_CONSENT_REQUIRED`, хранение `acceptedAt`, `policyVersion`, `firstTripId`, IP, `deviceId`, аннулирование при новой версии). Плюс: R1. `free`-поездка: `pricePerSeat = 0`, комиссия 0, встречные предложения → `409`. R2. Встречная цена ≥ `коридор.min` и < цены поездки, иначе `422 PRICE_OUT_OF_RANGE`. R3. Принятие предложения при последнем месте и параллельной брони → ровно один успех (`SEATS_NOT_AVAILABLE` / `PROPOSAL_NOT_AVAILABLE`). R4. Другие пассажиры и `trip.updated` не раскрывают индивидуальную цену. R5. Согласие водителя требуется и для `free`-поездок.

**Партнёры и админка** — P1. Партнёр не в `active` не появляется в каталоге и получает `403 PARTNER_NOT_ACTIVE` на операции с заказами. P2. Изменение тарифов/комиссий/флагов — только со step-up, с записью diff в аудит. P3. Реестр выплат: утверждение finance со step-up; `mark-paid` идемпотентен; выплата без реквизитов → `409 PAYOUT_DETAILS_MISSING`. P4. Отчёты формируются фоном и не блокируют API (p95 REST не растёт во время генерации).

**Деньги** — ТЗ-1 критерий 16 + E1. Порог долга блокирует `goOnline` (`409 DEBT_LIMIT_EXCEEDED`), погашение снимает блок без перезахода.

---

## 15. Сводка изменений контракта 0.5 (для одного PR с markdown)

1. Enum: `OrderType` += `cargo`, `tire_service`, `car_ferry`; `ExecutorMode` += `cargo`, `tire_service`, `car_ferry`; `ServiceType` += `cargo`, `marketplace`, `tire_service`, `car_ferry`; `PricingStrategy` += `free`, `catalog`; `OrderStatus` += `bidding` (и, если [Q-21] «да», `loading`, `in_transit`, `unloading`); `SeatBookingOrigin` += `proposal`; `OpsRole` += `partner_onboarding`, `finance`; `AuditAction` (§12); `VehicleClass` (новый).
2. Аудитория токена `partner`, канал `/v1/partner/ws`.
3. `ServiceConfig`: `pricingModes[]`, `vehicleClasses[]`, варианты для новых услуг; `CityServiceConfig` допускает `bargaining` для `taxi` только при флаге (если [Q-1] «да»).
4. Коды ошибок §5.
5. Эндпоинты §6 с пометкой «новое (контракт 0.5)» и бывшие `TODO 0.5` ТЗ-1 §5.4.
6. Машины `state-machine.json` §7 + проверки в `check-schemas.mjs`; `TestConfig` с новыми таймаутами и лимитами.
7. WS-события §10 с негативными примерами приватности (чужие ставки/предложения, телефоны, цены товаров у курьера).
8. **Уже внесено (05.12.2026, контракт 0.5.0-draft):** удаление аккаунта (§6.10) — эндпоинты `requestDeletionOtp`, `requestAccountDeletion`, `getAccountDeletion`, `cancelAccountDeletion`, `startPublicDeletionRequest`, `confirmPublicDeletionRequest`, `opsListDeletionRequests`, `opsGetDeletionRequest`, `opsExpediteDeletionRequest`, `opsCancelDeletionRequest`; коды `ACCOUNT_DELETION_PENDING`, `DELETION_BLOCKED_ACTIVE_ORDER|DEBT|PENDING_PAYOUT|DISPUTE|PARTNER_OWNER|FRAUD_HOLD`, `DELETION_ALREADY_REQUESTED`, `DELETION_NOT_PENDING`; WS `account.deletion`; `AuditAction` += `account_deletion_*`; `ExecutorStateReason` += `account_deletion_pending`; `TestConfig.accountDeletion`; `state-machine.json#/accountDeletion`. Ревью X 05.12.2026 принято: CAPTCHA (`CAPTCHA_INVALID`), `sharedOtpSms`/`perSubnet`/`smsBudget`/`otpLockout`, анти-перебор, SMS об отмене. Остальные пункты списка выше в контракт ещё не внесены.

---

## 16. Вопросы к Мухаммаду

1. **Торг в такси — противоречие.** 22.10.2026 вы решили: «торг только в межгороде, обычное такси — фиксированная цена». Сейчас торг «как inDrive» указан отдельной услугой такси. Подтвердите: (а) делаем торг для такси как отдельный режим за региональным флагом (по умолчанию выключен), (б) фиксированная цена остаётся основным режимом, (в) с какой фазы и в каком регионе включать? Если «нет» — модуль `bargaining` для такси не делаем.
2. **Коридор цены для торга такси:** от какой базы (тариф fixed × коэффициенты?) и какие min/max? Можно ли клиенту поднимать цену, сколько раз? Окно торга 3 мин и TTL ставки 60 с — подходят?
3. **Встречная цена у попутчиков:** держит ли предложение места до ответа водителя (мы предлагаем — нет)? Может ли водитель запретить встречные цены на своей поездке? Лимиты (1 на поездку, 5 активных) и TTL 30 мин — подходят?
4. **Порядок запуска после MVP:** попутчики → маркетплейс → грузовые → шиномонтаж/перегон — так? Что важнее для Янгиера и Хаваста?
5. **Комиссии по услугам:** процент/фикс/подписка для такси, доставки, грузовых, выездных, попутчиков (с брони/места), маркетплейса (с партнёра % от товаров, с курьера от доставки)? Стартовый 0%-период — сколько? Порог долга исполнителя?
6. **Онлайн-оплата для маркетплейса:** нужна ли карта уже в фазе 1.2 (суммы больше, чем у такси), или стартуем только наличными? Есть ли договор с Payme/Click?
7. **Наличные в маркетплейсе:** курьер берёт у клиента всю сумму и сдаёт партнёру/платформе (наш вариант) или выкупает заказ у партнёра своими деньгами? Лимит наличных на руках у курьера и срок инкассации?
8. **Плата за отмену после выезда** (грузовые, шиномонтаж, перегон, такси после `arrived`): нужна? Сколько?
9. **Перегон:** это «трезвый водитель» (клиент едет в своей машине) и/или перегон без клиента? Кто отвечает за ущерб, нужна ли страховка? Требования к водителю (стаж, категория, МКПП)? Название услуги для клиента?
10. **Шиномонтаж на выезде:** исполнители — частные мастера или сервисы-партнёры? Кто утверждает прайс-лист работ? Оплата выезда при отказе от сметы — да?
11. **Приложение партнёра:** достаточно ли веб-панели (PWA на планшете в точке) на старте или сразу нативное приложение?
12. **Маркетплейс: границы.** Рестораны/еда с кухней входят (сейчас — нет)? Список первых партнёров в Янгиере/Хавасте? Модерация каждой карточки товара или только первичная?
13. **Аптеки:** продаём только безрецептурные? Если рецептурные — как проверяем рецепт (курьер смотрит при вручении)? Есть ли у партнёров лицензия на дистанционную торговлю?
14. **Бесплатные попутки:** нужна ли защита от «бесплатно в приложении, деньги наличными вне его»? Влияет ли это на пункт о лицензии (бесплатный водитель тоже ставит галочку — мы так и сделали)?
15. **Грузовые:** какие классы кузова (до 1,5 т / 3 т / 5 т+?), грузчики от платформы или от водителя, тариф ожидания?
16. **Мото-курьеры:** лимиты посылки (вес/габарит), нужны ли права категории A и шлем-проверка? Вело/пешие курьеры — нужны?
17. **Расчёты с партнёрами:** период выплат (неделя?), минимальная сумма, кто выдаёт фискальный чек на товары (партнёр?) и на доставку (Zoomer?)?
18. **Верификация навыков:** какие документы обязательны для каждого навыка (такси, курьер авто/мото, грузовой, шиномонтажник, перегонщик)? Нужна ли лицензионная карточка для курьеров?
19. **Админка: роли.** Нужны ли отдельные роли `finance` и `partner_onboarding`, или их выполняют supervisor/admin? Ограничение операторов по региону — нужно?
20. **Код ошибки для неподтверждённого навыка:** отдельный `403 SKILL_NOT_APPROVED` или существующий `403 MODE_NOT_ALLOWED` с `details.skill` (меньше изменений контракта)? (Вопрос скорее к Edit/Sara, но нужно ваше «ок».)
21. **Статусы грузовых:** вводим новые статусы `loading`/`in_transit`/`unloading` (нагляднее) или отображаем в существующие (меньше изменений контракта)?
22. **Срок хранения** документов исполнителей и партнёров, треков перегона и согласий (дополняет ТЗ-1 вопрос 17).
23. **Нагрузка маркетплейса:** сколько партнёров, товаров и заказов в сутки ожидаете в первые 3 месяца (мы заложили 100 партнёров, 50 000 товаров, 3 000 заказов/сутки)?
24. **[решено S.I.A 05.12.2026] Удаление аккаунта: параметры.** Льготный период 30 суток, напоминание за 3 суток до очистки. Отменить может пользователь в приложении и поддержка только по его просьбе после проверки личности (`POST /v1/ops/deletion-requests/{id}/cancel`, step-up, аудит `account_deletion_cancelled_by_support`). Отмена с сайта не предусмотрена. Заблокированный за мошенничество аккаунт может подать запрос: он принимается в `on_hold` с блокером `fraud_hold`, данные для дела удерживаются до закрытия расследования.
25. **[решено S.I.A 05.12.2026] Удаление аккаунта: блокеры.** Любой долг > 0 блокирует подачу (`409 DELETION_BLOCKED_DEBT`, `unpaid_debt`). Невыплаченный остаток / выплата `draft`/`approved` нужно сначала выплатить (`409 DELETION_BLOCKED_PENDING_PAYOUT`, `pending_payout`) — отдельные вид и код, не смешивать с долгом. Открытые жалобы удаление не блокируют.
26. **[частично: сроки по-прежнему ждут юриста] Удаление аккаунта: хранение данных.** Срок хранения обезличенных финансовых и налоговых записей и согласий (допущение — 5 лет), хеш телефона или полное удаление, архив документов исполнителей, пакеты доказательств закрытых споров, срок хранения оферты и актов сверки партнёра — без изменений, [ДОП], ждут юриста. Решено отдельно: материалы открытого расследования мошенничества удерживаются до его закрытия; организация-партнёр удаляется ops-процедурой (6.10.4). Дополняет вопрос 22.
27. **[решено S.I.A и X 05.12.2026] Удаление аккаунта: веб-страница и безопасность формы.** Статическая страница с формой на `https://driveuz.uz/account/delete`, деплой на Vercel, хостинг позже ведёт Viki (DevOps); ссылка — в карточке Google Play и в политике конфиденциальности. CAPTCHA обязательна: Cloudflare Turnstile, запасной — hCaptcha (`captchaToken`, ошибка — `400 CAPTCHA_INVALID`). Лимиты: `sharedOtpSms` 10/сутки; публичная форма 3/15 мин и 5/сутки на номер, `perIp` 30/10 мин, `perSubnet` 60/10 мин; confirm `perIp` 60/10 мин; пилотный бюджет 5000 OTP-SMS/сутки; TTL 3 мин, 5 попыток, lockout 1 ч / 6 ч / 24 ч после 10 неверных / 15 мин; анти-перебор (пустой `requestId`, паддинг, привязка id к номеру). Доступность Turnstile/hCaptcha из Узбекистана X не проверял — остаточный риск реализации, провайдер выбран.
