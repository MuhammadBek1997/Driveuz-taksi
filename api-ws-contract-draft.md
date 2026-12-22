# Zoomer: контракт REST API и WebSocket (черновик v0.5.0-draft)

**Автор:** Jarvis (backend) · **Для:** Edit (mobile), Sara (QA), X (security), Ella (product), S.I.A (PM) · **Дата:** 03.10.2026 · **Статус:** черновик v0.5.0-draft (05.12.2026: удаление аккаунта — §4.14, требования Google Play и App Store; домен API — api.driveuz.uz; 0.4.2-draft, 22.10.2026: правки по ревью Sara N-18…N-29, решения Q-77/79/81, черновик Q-85; 0.4.1-draft: правки по ревью Edit — межгород не режим смены, `me/state.intercity`, поиск поездок, офлайн `at`; 0.4.0-draft: межгород-попутчики с торгом, поездки и брони, согласие водителя с правилами, каталог услуг — §4.13; ранее — v0.3.2/v0.3.1: патч v0.3.0 по замечаниям Edit: лимит разблокировки кода, окно и состояние жалобы, события нового кода вручения, точный список операций с `403`, причина отказа в верификации для исполнителя, `isNew`) для обсуждения (что изменилось — `contract/README.md`, раздел «Changelog»)

---

## 1. Общие соглашения

| Тема | Решение |
|---|---|
| Базовый URL | `https://api.driveuz.uz/v1/...`, WS: `wss://api.driveuz.uz/v1/ws` (домен утверждён 05.12.2026). Staging: `api.staging.driveuz.uz` |
| Формат | JSON, UTF-8, поля в `camelCase`, `null` вместо отсутствующих полей не шлём (поле просто опускаем). Исключение — серверные дедлайны (`claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil`, `complaintDeadlineAt`, `resendAvailableAt`): они всегда присутствуют и равны `null`, пока дедлайна нет или он не применим (в схеме `OrderBase` они обязательны вместе с `callState` и `chatState`; `complaintDeadlineAt` — с 0.3.1, в представлениях `client` и `executor`). Так же всегда присутствует `myComplaint` (своя жалоба или `null`, с 0.3.1) |
| Версионирование | Мажорная версия в пути (`/v1`). Новые поля и новые значения enum добавляем без смены версии: **клиент обязан игнорировать неизвестные поля и терпимо обрабатывать неизвестные значения enum**. Ломающие изменения идут только в `/v2` |
| Строгость запросов | Все входящие DTO и клиентские WS-кадры закрыты (`additionalProperties: false`): **неизвестное поле в теле → `400 VALIDATION_FAILED`** (`rule: unknown_field`). Неизвестные query-параметры игнорируются. Поля, доступные только персоналу (`passenger`, `notifyBySms`, `overrideLimits`), от не-оператора → `403 FORBIDDEN` |
| Заголовки клиента | `Authorization: Bearer <access>`, `Accept-Language` (uz или ru по основному субтегу: `ru-RU` → `ru`; всё остальное → `uz`), `X-App-Version: 1.0.3`, `X-Platform: android` \| `ios`, `X-Device-Id: <uuid>` (генерируется при установке), `X-Request-Id` (опционально, сервер вернёт его же и в `error.traceId`) |
| Устаревший клиент | `426 UPGRADE_REQUIRED` с `details.minVersion` и `details.storeUrl` |
| Auth | Приложения: JWT access (TTL 15 мин, ES256, `aud` = `client` \| `executor` по `app` при входе) + непрозрачный refresh (TTL 30 дней, ротация при каждом использовании, привязан к `deviceId`). Персонал: отдельный вход с паролем и TOTP, отдельные ops-токены `aud=ops` (§4.10) **[X]** |
| Время | ISO-8601 в UTC с `Z` и миллисекундами: `"2026-10-03T13:40:05.120Z"`. Клиент показывает время в Asia/Tashkent. **Окна и дедлайны считает сервер** и отдаёт готовыми полями (`claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil`, `complaintDeadlineAt`, `handoverCode.resendAvailableAt`, `expiresAt`); клиент не вычисляет их по своим часам. Для отображения клиент держит `serverOffset` = серверное время − локальное: источники — `serverTime` в WS `hello` и в `GET /v1/me/state`, `pong.serverTime` и HTTP-заголовок `Date` любого ответа. Длительности задаём целыми секундами в полях с суффиксом `Sec` |
| Деньги | **Целые сумы (UZS), без тийинов.** Объект `{"amount": 15000, "currency": "UZS"}` (так же и `parcel.declaredValue`). Цены округляем до 500 сум **[ДОП]**. Перевод в тийины (Payme считает в тийинах) делает только адаптер платёжного провайдера |
| Координаты | WGS84, десятичные градусы, именованные поля `{"lat": 40.27451, "lng": 68.82213}`, до 6 знаков после запятой. В событиях позиция округлена до 5 знаков, поля направления и скорости везде называются `hdg`/`spd`. В query: `near=lat,lng`, `bbox=south,west,north,east`. Порядок `[lng, lat]` (GeoJSON) наружу выходит только в полях `geometry` ответов `geo/zones` и `geo/landmarks` (§4.7) |
| ID | Сущности — UUIDv7 (не последовательные). Исключения: `zoneId` — slug (`yangiyer-center`); `quoteId` — `q_` + 8–64 символа `[A-Za-z0-9]`; `cursor`, токены — непрозрачные строки. `requestId`, `offerId`, `noticeId` — UUID. `clientActionId` и `Idempotency-Key` — любой UUID. Короткий номер заказа `number` (`"48213"`) — для звонков в поддержку; доступа к заказу по `number` через API нет |
| Пагинация | Курсорная: `?limit=20&cursor=<opaque>` → `{"items": [...], "nextCursor": "..."}`. Нет `nextCursor` — конец. `limit` больше максимума (обычно 50) → `400`; испорченный курсор → `400 CURSOR_INVALID`. История — по `createdAt` по убыванию |
| Rate limit | `429 RATE_LIMITED` с заголовком `Retry-After` и `details.retryAfterSec`. **Учёт (0.4.2, Q-96):** повтор с тем же `clientActionId` / `Idempotency-Key`, вернувший сохранённый ответ, не засчитывается; любой другой запрос, дошедший до лимитера, засчитывается, в том числе с ответом 4xx; сами ответы `429` не засчитываются. **Окна (Q-97):** скользящие; «в сутки» — 86 400 с, не календарный день. Лимиты на пользователя применяет API, Caddy — только грубый per-IP от флуда |
| Приоритет ошибок | Если подходят несколько ошибок, сервер возвращает первую по порядку: **401** (нет токена, истёк, `TOKEN_AUDIENCE_MISMATCH`) → **403** (роль эндпоинта и аккаунт: `FORBIDDEN`, `ACCOUNT_BLOCKED`, `EXECUTOR_NOT_VERIFIED`…; проверяется до загрузки объекта) → **404** (объекта нет, он чужой или не виден этой стороне — связь с заказом это не роль) → **400** (тело и параметры) → повтор `clientActionId` / `Idempotency-Key` → `409 VERSION_CONFLICT` → **`409 ORDER_FROZEN`** → состояние и доступность (`409 INVALID_TRANSITION`, `CALL_NOT_AVAILABLE`, `CHAT_CLOSED`, `CLAIM_WINDOW_CLOSED`, `OFFER_*`, `EXECUTOR_BLOCKED`, `PHOTO_REQUIRED`, …) → значения бизнес-правил (**422**). Поэтому `/call` и `/messages` по заказу в открытом споре → `409 ORDER_FROZEN`, а не `CALL_NOT_AVAILABLE` / `CHAT_CLOSED`. Порядок в командах заказа — §2.3 |
| `401` или `403` за чужую роль | **`401 TOKEN_AUDIENCE_MISMATCH`** — только токен, выпущенный для другой аудитории: ops-токен на API приложений (кроме `POST /v1/fares/estimate`, `POST /v1/orders`, `GET /v1/orders/{id}` и `GET /v1/support/contact`) и токен приложения на `/v1/ops/*`. Токен приложения нужной аудитории, но не той роли (клиент на эндпоинте исполнителя, исполнитель на `claim` отправителя) → **`403 FORBIDDEN`**. Роль персонала не та (`x-roles`) → `403 FORBIDDEN`. **Где есть `403` (уточнено в 0.3.1, N-05):** только у операций, закрытых для части ролей допущенной аудитории, — эндпоинты только клиента (`updateOrderOptions`, `cancelOrder`, `claimOrder`), только исполнителя (`/v1/executor/*`, `uploadOrderPhoto`), `resendHandoverCode`, `estimateFare` и `createOrder` (исполнитель → `403`), `getOrder` (ops-роли не из `x-roles`: `landmark_editor`, `tariff_admin`, `driver_verifier`), все `/v1/ops/*`. Операции, открытые **всем** ролям своих аудиторий, — `listOrders`, `rateOrder`, `createOrderCall`, `listOrderMessages`, `sendOrderMessage`, `listChatTemplates`, `complainOrder` (клиент и исполнитель), `getSupportContact` (любая роль), — `403` за роль не возвращают: не участник заказа → `404`, токен чужой аудитории → `401 TOKEN_AUDIENCE_MISMATCH` |

**Формат ошибки** (одинаковый для всех эндпоинтов):
```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Buyurtma holati o'zgargan",
    "details": { "currentVersion": 7, "order": { "...": "актуальный снимок заказа" } },
    "traceId": "01J9Z6Q2H8..."
  }
}
```
`code` — стабильный машинный код, на нём строится логика клиента. `message` локализован по `Accept-Language`. `traceId` обязателен. `details` зависит от кода: `VALIDATION_FAILED` → `fields: [{path, rule}]` (путь `body.x.y`, `query.x` или `header.X`); `VERSION_CONFLICT` → `currentVersion` + `order`; `INVALID_TRANSITION`, `ORDER_FROZEN` → `order`; `ACTIVE_ORDER_EXISTS` → `orderId`; `UPGRADE_REQUIRED` → `minVersion` + `storeUrl`; 429 и `IDEMPOTENCY_IN_PROGRESS` → `retryAfterSec`; `HANDOVER_CODE_INVALID` → `attemptsLeft`; `PHOTO_REQUIRED` → `photoKind`; `EXECUTOR_BLOCKED` → `reason` (например, `dispute`); `HANDOVER_CODE_RESEND_LIMIT` → `limit` (`interval` — с `Retry-After` и `retryAfterSec`; `per_order` — без `Retry-After`); `PAYLOAD_TOO_LARGE` → `maxBytes`; `FORBIDDEN` → необязательный `rule` (например, `supervisor_required`, §4.9); `INVALID_TRANSITION` жалобы → `order` и `rule` (`complaint_window_not_open`, `complaint_window_closed`, `complaint_already_filed`, с 0.3.1, §4.6).

**Ответы прокси без тела `Error`.** Caddy может ответить сам, до API: `413` на тело больше лимита пути (для фото — 1,1 МБ), `502`/`503`/`504` при недоступном API. У таких ответов нет JSON и `traceId`. Клиент трактует `413` без тела `Error` как `PAYLOAD_TOO_LARGE` с `maxBytes: 1048576`, а `502`/`503`/`504` — как `SERVICE_UNAVAILABLE` (повтор с backoff). Контрактные тесты API проверяют только ответы с телом `Error`.

Полный список кодов — закрытый enum `ErrorCode` в `contract/schemas/common.json`; HTTP-статус каждого кода — там же, в `x-http-status`: **400** — `VALIDATION_FAILED`, `OTP_INVALID`, `OTP_EXPIRED`, `CAPTCHA_INVALID`, `CURSOR_INVALID`; **401** — `UNAUTHORIZED`, `TOKEN_EXPIRED`, `TOKEN_AUDIENCE_MISMATCH`, `REFRESH_REUSED`, `TELEGRAM_AUTH_INVALID`, `INVALID_CREDENTIALS`, `TOTP_INVALID`, `OTP_REQUIRED`; **403** — `FORBIDDEN`, `ACCOUNT_BLOCKED`, `EXECUTOR_NOT_VERIFIED`, `MODE_NOT_ALLOWED`, `TELEGRAM_NOT_ALLOWED_FOR_ROLE`, `ACCOUNT_DELETION_PENDING` (с 0.5.0); **404** — `NOT_FOUND`; **409** — `VERSION_CONFLICT`, `INVALID_TRANSITION`, `OFFER_EXPIRED`, `OFFER_TAKEN`, `ACTIVE_ORDER_EXISTS`, `IDEMPOTENCY_IN_PROGRESS`, `PAYMENT_PENDING`, `RATING_ALREADY_SUBMITTED`, `RATING_WINDOW_CLOSED`, `CALL_NOT_AVAILABLE`, `CHAT_CLOSED`, `PHOTO_REQUIRED`, `HANDOVER_CODE_LOCKED`, `ORDER_FROZEN`, `CLAIM_WINDOW_CLOSED`, `EXECUTOR_BLOCKED`, `DELETION_BLOCKED_ACTIVE_ORDER`, `DELETION_BLOCKED_DEBT`, `DELETION_BLOCKED_PENDING_PAYOUT`, `DELETION_BLOCKED_DISPUTE`, `DELETION_BLOCKED_PARTNER_OWNER`, `DELETION_BLOCKED_FRAUD_HOLD`, `DELETION_ALREADY_REQUESTED`, `DELETION_NOT_PENDING` (с 0.5.0); **413** — `PAYLOAD_TOO_LARGE`; **415** — `UNSUPPORTED_MEDIA_TYPE`; **422** — `IDEMPOTENCY_KEY_REUSED`, `QUOTE_EXPIRED`, `OUT_OF_SERVICE_AREA`, `ROUTE_NOT_FOUND`, `SCHEDULE_OUT_OF_RANGE`, `CASH_AMOUNT_MISMATCH`, `ACTION_TIME_OUT_OF_RANGE`, `HANDOVER_CODE_INVALID`; **426** — `UPGRADE_REQUIRED`; **429** — `OTP_ATTEMPTS_EXCEEDED`, `RATE_LIMITED`, `HANDOVER_CODE_RESEND_LIMIT`; **500** — `INTERNAL_ERROR`; **503** — `SERVICE_UNAVAILABLE`, `CALL_PROVIDER_UNAVAILABLE`; **null** — `BAD_FRAME`, `UNKNOWN_TYPE`, `COMMAND_NOT_SUPPORTED_OVER_WS`, `UNSUPPORTED_VERSION`. Какие коды возвращает каждый эндпоинт — `x-error-codes` в `openapi.yaml`. `npm run validate` проверяет, что каждый код из спецификаций, примеров, `state-machine.json` и этого документа есть в enum и что статусы совпадают.
## 2. Идемпотентность и версии заказа

### 2.1 Создание заказа: `Idempotency-Key`
- `POST /v1/orders` (единый эндпоинт для всех каналов, §4.4) **требует** заголовок `Idempotency-Key: <UUID>` (принимается любой UUID, рекомендуем v4). Без него — `400 VALIDATION_FAILED` с `details.fields[].path = "header.Idempotency-Key"`.
- Клиент генерирует ключ один раз, когда пользователь нажимает «Заказать», и **хранит его вместе с черновиком заказа (MMKV)** до финального ответа. Повтор после таймаута, обрыва сети или убийства приложения идёт с тем же ключом.
- **Отпечаток запроса** = SHA-256(метод + путь + `userId` + тело в каноническом виде RFC 8785 JCS). Сервер хранит `(userId, key) → отпечаток, статус, тело ответа` **24 часа от первого получения** (таблица PostgreSQL, очистку выполняет pg-boss).
- **Финальные ответы — сохраняются.** 2xx, `400`, `404`, `409` (кроме `IDEMPOTENCY_IN_PROGRESS`) и `422` (в том числе `QUOTE_EXPIRED`). Повтор с тем же ключом и тем же отпечатком возвращает **тот же HTTP-статус и то же тело байт в байт** плюс заголовок `Idempotent-Replayed: true`. В первом ответе этого заголовка нет. Полей `replayed` в телах больше нет. Текущее состояние заказа — через `GET`.
- **Не сохраняются** (ключ освобождается, повтор выполняется заново): `401`, `403`, `429`, все `5xx` и `409 IDEMPOTENCY_IN_PROGRESS`.
- Тот же ключ, но другой отпечаток: `422 IDEMPOTENCY_KEY_REUSED`. Первый запрос с этим ключом ещё выполняется: `409 IDEMPOTENCY_IN_PROGRESS` + `Retry-After`.
- **После `422 QUOTE_EXPIRED` нужны новая квота и новый ключ** (старый ключ навсегда связан с ответом `QUOTE_EXPIRED`). Новой квоты в `details` нет.
- Дополнительная защита от дублей: у пассажира (по аккаунту, для заказов оператора — по номеру телефона) не больше **1 активного такси-заказа, 3 активных доставок и 3 предзаказов** **[ДОП]**. Оператор обходит лимит флагом `overrideLimits` с причиной (аудит). При превышении `409 ACTIVE_ORDER_EXISTS` с `details.orderId`.

### 2.2 Действия: `clientActionId`
- Каждое действие, меняющее состояние (accept, decline, все `actions` включая `cash_received`, online/offline, смена режима, пачка координат, отмена и снятие опций клиентом, сообщение в чат, фото, повторная отправка кода, претензия), несёт в теле `clientActionId` (UUID). Клиент генерирует его **в момент постановки действия в офлайн-очередь** и не меняет при повторах.
- Уникальность действует в паре `(actorUserId, clientActionId)` для всех ролей, хранение **7 суток**. Правила хранения те же, что в §2.1: финальные ответы сохраняются, повтор получает исходный статус и тело + `Idempotent-Replayed: true`; параллельный повтор → `409 IDEMPOTENCY_IN_PROGRESS`; тот же id с другим действием или другим заказом → `422 IDEMPOTENCY_KEY_REUSED`.
- Неверный код вручения (`422 HANDOVER_CODE_INVALID`) — тоже финальный ответ: следующая попытка с другим кодом идёт с новым `clientActionId`.
- Для действий, выполненных офлайн, клиент может передать `at` — когда действие реально произошло (часы устройства с поправкой на смещение от сервера, §5.2). Окно [−24 ч; +30 с] от серверного времени, иначе `422 ACTION_TIME_OUT_OF_RANGE`. Таймауты считаются по серверному времени. `receivedAt` сервер хранит, но не отдаёт.

### 2.3 Оптимистичная версия `order.version`
- `order.version` растёт на 1 **только** при: смене статуса; назначении или снятии исполнителя; изменении цены или опций; изменении оплаты (`cash_received`); открытии и решении спора. **ETA, позиция исполнителя, данные авто, фото, сообщения чата, звонки, `callState`/`chatState`, состояние вручения и новый код (повторная отправка, разблокировка персоналом), своя жалоба (`myComplaint`) и прочие информационные изменения версию не меняют.** `order.updated` с такими изменениями несёт неизменную текущую `version`. Какое WS-событие сопровождает изменение — правило событий в §5.4.
- `expectedVersion` обязателен во всех заказных командах: `actions` исполнителя (включая `cash_received`), отмена и опции клиентом, ops assign/cancel/transition. Не нужен для accept/decline, online/offline/mode, координат, чата, звонка, фото, повторной отправки кода и спора (`claim`, ops `dispute`/`dispute/resolve` — сервер сам проверяет статус).
- Не совпал — `409 VERSION_CONFLICT`, в `details.order` актуальный снимок (лишний GET не нужен). В гонке двух операторов проигравший получает `VERSION_CONFLICT`.
- Переход недопустим из текущего статуса — `409 INVALID_TRANSITION` со снимком. Заказ в споре — `409 ORDER_FROZEN`.
- **Порядок проверок команды** (общее правило — §1, «Приоритет ошибок»): авторизация (`401`) → роль эндпоинта и аккаунт (`403`) → доступ к объекту (`404`: чужой или несуществующий) → тело (`400`) → `clientActionId` (повтор) → `expectedVersion` (`409 VERSION_CONFLICT`) → заморозка (`409 ORDER_FROZEN`) → переход и доступность (`409 INVALID_TRANSITION` и др.) → бизнес-правила (`422`). Поэтому повтор уже применённого действия получает исходный ответ, а не конфликт.
- **Офлайн-очередь:** действия уходят строго последовательно, `expectedVersion` следующего берётся из `order.version` ответа на предыдущее. При конфликте действие выбрасывается, остальные по этому заказу пересматриваются по новому снимку.

---

## 3. Синхронизация состояния: `GET /v1/me/state`

Единая точка правды после старта приложения, переподключения WS, выхода из фона, открытия push и `sync.required`. Заменяет `GET /orders/active` из черновика Edit.

```json
{
  "serverTime": "2026-10-03T13:40:05.120Z",
  "lastSeq": 1042,
  "role": "client",
  "activeOrders": [
    {
      "view": "client",
      "id": "0192f3a1-...", "number": "48213", "type": "taxi", "source": "app",
      "status": "assigned", "version": 4, "statusChangedAt": "2026-10-03T13:38:51.004Z",
      "pickup": { "location": { "lat": 40.27451, "lng": 68.82213 }, "landmark": "Dehqon bozori" },
      "dropoff": { "location": { "lat": 40.26102, "lng": 68.80977 }, "landmark": "5-maktab ro'parasi" },
      "fare": { "quoted": { "amount": 12000, "currency": "UZS" }, "final": { "amount": 12000, "currency": "UZS" } },
      "payment": { "method": "cash", "status": "pending", "payer": "passenger", "amount": { "amount": 12000, "currency": "UZS" } },
      "driver": {
        "id": "0192...", "firstName": "Akmal", "avatarUrl": "https://cdn.driveuz.uz/a/0192e022-64.jpg", "rating": 4.9,
        "vehicle": { "model": "Chevrolet Cobalt", "color": "oq", "plate": "20 A 123 BC" },
        "position": { "lat": 40.27011, "lng": 68.81892, "hdg": 75, "ts": "2026-10-03T13:40:02.000Z" },
        "etaSec": 180
      },
      "claimDeadlineAt": null, "chatClosesAt": null, "callAvailableUntil": null,
      "complaintDeadlineAt": null, "myComplaint": null,
      "callState": "available", "chatState": "available",
      "allowedActions": ["cancel", "complain", "call", "send_message"]
    }
  ],
  "unreadNotices": 0
}
```
- **Представление заказа зависит от роли**, дискриминатор — `view`: `client` (создатель заказа), `executor` (назначенный исполнитель), `ops` (персонал). Схемы `OrderClientView` / `OrderExecutorView` / `OrderOpsView`, общий тип `OrderView`.
- **Контрагент без телефонов и фамилий.** Пассажир видит исполнителя так: `firstName`, `vehicle {model, color, plate}`, необязательные `avatarUrl` (маленький, ≤ 128×128) и `rating`, позицию и ETA. Исполнитель видит пассажира: `firstName`, `hasApp`, необязательные `avatarUrl` и `rating`; отправителя и получателя доставки — только `name` и `hasPhone` (есть ли номер; сам номер не раскрывается). Реальных номеров нет ни в одном представлении, кроме `ops` (в схемах `phone: false`); связь — через прокси-номер (§4.8). Создатель заказа видит телефоны, которые сам ввёл (свои данные). `femaleDriver` не отдаётся никому из сторон.
- У сессии исполнителя есть блок `"executor": {"online": true, "mode": "taxi", "allowedModes": [...], "blockReason"?: "dispute", "verificationStatus"?: "approved", "verificationReason"?: null, "pendingOffer"?: {полная карточка Offer, с 0.3.0 — и `cashChangeFrom`}}`. `verificationStatus` (с 0.3.0) меняет только персонал (§4.6); `verificationReason` (с 0.3.1) — код причины последней смены для показа исполнителю (`ExecutorVerificationReason`, черновик) или `null`, `fraud_suspected` в нём не бывает никогда (§4.6); не `approved` → `online: false`, выход на линию → `403 EXECUTOR_NOT_VERIFIED`. При `blockReason` выход на линию, приём и действия → `409 EXECUTOR_BLOCKED` (`details.reason`); WS-соединение при блокировке **не закрывается** — снятие блока приходит событием `executor.state`.
- `serverTime` снимка — точка отсчёта для `serverOffset` (§1, «Время»). Дедлайны заказа приходят готовыми: `claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil` — **всегда присутствуют** (обязательны в `OrderBase`); значение — момент времени или `null` (дедлайна ещё нет или не применимо). С 0.3.1 в представлениях `client` и `executor` так же всегда есть `complaintDeadlineAt` и `myComplaint` (§4.6). У отправителя доставки — `handoverCode {code, issuedAt, resendAvailableAt, resendsLeft}`.
- **Связь: состояние отдельно от дедлайна.** `callState` и `chatState` (enum `CommState`, тоже **всегда присутствуют**) — единственный источник для кнопок «Позвонить» и «Написать»:

  | `CommState` | Когда | Дедлайн (`callAvailableUntil` / `chatClosesAt`) |
  |---|---|---|
  | `not_yet` | Исполнитель ещё не назначен (`scheduled`, `searching`) | `null` |
  | `available` | Окно открыто: от назначения до конца заказа + 30 мин | `null`, пока заказ идёт; момент закрытия после конца заказа |
  | `closed` | Окно истекло | Момент закрытия (в прошлом) |
  | `unavailable` | Канала нет: чат с пассажиром без приложения; заказ завершился без назначения исполнителя; заказ в `disputed` (`ORDER_FROZEN`) | `null` или ранее известный момент |

  `call` ∈ `allowedActions` ⇔ `callState = available`; `send_message` ∈ `allowedActions` ⇔ `chatState = available` (проверяется в `check-schemas.mjs` на всех примерах). Дедлайн клиент только показывает. Когда окно истекает, сервер шлёт `order.updated {callState, chatState, allowedActions}` без смены `version`; до его прихода клиент может погасить кнопку по дедлайну с поправкой `serverOffset`. В `ops`-представлении эти поля описывают канал сторон.
- **Что входит в `activeOrders`:**
  - все нефинальные заказы пользователя, включая предзаказы (`status: scheduled`, отсортированы по `scheduledAt`);
  - **любой заказ с `dispute.status = open`** — в том числе если спор открыт после `completed`. Правило одинаково для отправителя и для курьера этого заказа: оба видят замороженный заказ (`allowedActions: []`, `callState`/`chatState = unavailable`), курьер — вместе с `executor.blockReason: dispute`;
  - после решения спора заказ **уходит** из `activeOrders`, если итоговый статус финальный (`completed`, `returned`); если спор открыт во время доставки и решён `courier_not_at_fault`, заказ возвращается в свой нефинальный статус и остаётся. Примеры — `GET /v1/me/state`, `senderDisputed` и `courierDisputed` в `openapi.yaml`.
- `fare.final` в MVP равен `fare.quoted` с момента создания; `cash_received` сверяется с ним.
- `driver.position` есть только от `assigned` до завершения.
- `allowedActions` — закрытый enum `AllowedAction` (`cancel`, `update_options`, `rate`, `call`, `send_message`, `claim`, `upload_photo`, `resend_handover_code`, `complain` (с 0.3.1) и действия исполнителя). Матрица «статус × роль» — `contract/state-machine.json#/allowedActions`. Клиент строит кнопки по нему.
- `lastSeq` — seq последнего события этого пользователя (§5.4) на момент снимка, снимок и `lastSeq` читаются в одной транзакции. Новый пользователь — `0`, первое событие — `1`. **База для применения событий — только этот `lastSeq`** (`hello.lastSeq` информационный).
- **Порядок при переподключении:** открыть WS → `hello` → `GET /v1/me/state` → применить снимок → применить буферизованные события с `seq > lastSeq`, остальные выбросить.
- Карточка одного заказа: `GET /v1/orders/{id}` → `{"order": {...}}`. **Все эндпоинты, возвращающие заказ, отвечают обёрткой `{order}`** (создание, GET, действия, отмена, опции, ops). Эндпоинты состояния исполнителя (online, offline, mode, decline) отвечают `{executor}`.

---

## 4. REST-эндпоинты MVP

### 4.1 Сводная таблица
| Метод и путь | Кто | Назначение |
|---|---|---|
| `POST /v1/auth/otp/request` | все | Запросить SMS-код |
| `POST /v1/auth/otp/verify` | все | Проверить код, получить токены |
| `POST /v1/auth/refresh` | все | Ротация пары токенов |
| `POST /v1/auth/logout` | все | Отозвать refresh, отвязать push-токен устройства |
| `POST /v1/auth/telegram` | клиент (бот / Mini App) | **Фаза 1.5.** Вход через Telegram (`miniapp` или `oidc`), привязка только после SMS (§4.2) |
| `POST /v1/ops/auth/login`, `.../2fa`, `.../step-up`, `.../renew`, `.../logout` | персонал | Вход персонала: пароль + TOTP, ops-токены (§4.10) |
| `GET` / `PATCH /v1/me` | все | Профиль (`firstName`, `lastName`, язык) |
| `PUT /v1/me/devices/{deviceId}/push-token` | все | `{provider: "expo", token}` |
| `DELETE /v1/me/telegram` | клиент | Отвязать Telegram (1.5) |
| `POST /v1/me/deletion/otp` | клиент, исполнитель | **0.5.** SMS-код для подтверждения удаления аккаунта (§4.14) |
| `POST` / `GET` / `DELETE /v1/me/deletion` | клиент, исполнитель | **0.5.** Запросить удаление (OTP), статус и блокеры, отмена в льготный период (§4.14) |
| `POST /v1/public/deletion-requests`, `POST /v1/public/deletion-requests/{requestId}/confirm` | без токена | **0.5.** Удаление с сайта `https://driveuz.uz/account/delete` (§4.14) |
| `GET /v1/ops/deletion-requests`, `GET /v1/ops/deletion-requests/{id}`, `POST …/{id}/expedite` | supervisor, admin | **0.5.** Запросы на удаление, блокеры, досрочная очистка по юридическому запросу (step-up, §4.14) |
| `GET /v1/me/state` | все | Синхронизация (§3) |
| `GET` / `POST /v1/me/places`, `PATCH` / `DELETE /v1/me/places/{id}` | клиент | Сохранённые места |
| `GET /v1/geo/search?q=&near=lat,lng` | все | Поиск места (§4.7) |
| `GET /v1/geo/reverse?lat=&lng=` | все | Что рядом с пином (§4.7) |
| `POST /v1/geo/route` | все | Маршрут для отрисовки (§4.7) |
| `GET /v1/geo/zones` | все | Полигоны тарифных зон (§4.7) |
| `GET /v1/geo/landmarks?bbox=` | все | Ориентиры для слоя карты |
| `GET /v1/geo/map-manifest` | все | Манифест карты (§4.7) |
| `POST /v1/fares/estimate` | клиент, оператор | Расчёт цены, `quoteId` |
| `POST /v1/orders` | клиент, оператор, Telegram (1.5) | **Единый** эндпоинт создания заказа (Idempotency-Key, §4.4) |
| `GET /v1/orders/{id}` | участник, персонал (operator, supervisor, admin) | Карточка заказа `{order}` в представлении роли |
| `GET /v1/orders?scope=history&cursor=` | клиент, исполнитель | История своих заказов |
| `PATCH /v1/orders/{id}/options` | клиент | Снять опцию во время поиска |
| `POST /v1/orders/{id}/cancel` | клиент | Отмена `{reason, expectedVersion, clientActionId}` |
| `POST /v1/orders/{id}/rating` | клиент, исполнитель | Оценка, один раз, до 72 ч после завершения |
| `POST /v1/orders/{id}/call` | клиент, исполнитель | Прокси-номер для звонка (§4.8) |
| `GET` / `POST /v1/orders/{id}/messages` | клиент, исполнитель | Чат заказа (§4.8) |
| `GET /v1/chat/templates` | клиент, исполнитель | Шаблоны быстрых сообщений uz/ru |
| `POST /v1/orders/{id}/photos` | исполнитель | Фото посылки pickup/dropoff, multipart (§4.9) |
| `POST /v1/orders/{id}/handover-code/resend` | отправитель, исполнитель | Новый код вручения (§4.9) |
| `POST /v1/orders/{id}/claim` | отправитель | Претензия → `disputed` (§4.9) |
| `POST /v1/orders/{id}/complaint` | клиент, исполнитель | **0.3.0.** Жалоба на контрагента, не спор (§4.6); с 0.3.1 кнопка — по `complain` в `allowedActions` |
| `GET /v1/executor/me` | исполнитель | Свой профиль, верификация, `allowedModes`, авто, `block` |
| `POST /v1/executor/shift/online` / `offline` | исполнитель | Выйти на линию / уйти (при активном заказе `409 INVALID_TRANSITION`) → `{executor}` |
| `PUT /v1/executor/mode` | исполнитель | `{mode, clientActionId}` → `{executor}` |
| `POST /v1/executor/offers/{offerId}/accept` / `decline` | исполнитель | Принять → `{order}` / отклонить → `{executor}` |
| `POST /v1/executor/orders/{id}/actions` | исполнитель | Переход статуса (§6) → `{order}` |
| `POST /v1/executor/locations` | исполнитель | Пачка координат (REST fallback) |
| `GET /v1/ops/orders` | operator, supervisor, admin | **0.3.0.** Очередь и поиск заказов (§4.6). Карточка — `GET /v1/orders/{id}` с ops-токеном |
| `POST /v1/ops/orders/{id}/assign`, `.../cancel` | operator, supervisor, admin | Назначение, отмена (аудит) |
| `POST /v1/ops/orders/{id}/transition` | supervisor, admin | Принудительный переход, в т.ч. закрытие доставки без кода (step-up, аудит) |
| `POST /v1/ops/orders/{id}/handover-code/unlock` | operator (только первая разблокировка заказа), supervisor | Разблокировать код вручения (§4.9) |
| `POST /v1/ops/orders/{id}/dispute`, `.../dispute/resolve` | operator, supervisor / только supervisor | Открыть и закрыть спор (§4.9) |
| `GET /v1/ops/orders/{id}/evidence-export` | supervisor | Пакет доказательств (§4.9) |
| `GET /v1/ops/audit` | supervisor | Аудит-лог (§4.10) |
| `GET /v1/ops/executors/live?bbox=` | operator, supervisor, admin | Карта исполнителей на линии |
| `GET /v1/ops/executors`, `GET /v1/ops/executors/{id}` | operator, supervisor, admin, driver_verifier | **0.3.0.** Список и карточка исполнителя (§4.6) |
| `POST /v1/ops/executors/{id}/verification` | driver_verifier, supervisor | **0.3.0.** Смена `verificationStatus` (§4.6) |
| `POST /v1/ops/executors/{id}/block`, `.../unblock` | supervisor, admin | Приостановка роли исполнителя и её снятие (§4.10) |
| `GET /v1/ops/complaints`, `GET /v1/ops/complaints/{id}`, `POST /v1/ops/complaints/{id}/status` | operator, supervisor, admin | **0.3.0.** Разбор жалоб (§4.6) |
| `GET` / `POST /v1/ops/landmarks`, `PATCH` / `DELETE /v1/ops/landmarks/{id}` | landmark_editor, admin | Справочник ориентиров |
| `GET` / `PUT /v1/ops/zones/{id}` | tariff_admin, admin | Тарифные зоны (`PUT` — со step-up) |
| `GET /v1/support/contact?orderId=` | любая авторизованная роль | Контакты поддержки, кэшируемо (§4.12) |
| `POST /v1/test/clock`, `/faults`, `/deps`, `/reset`, `GET /v1/test/outbox`, `GET /v1/test/config` | только staging | Тестовые хуки (§4.11) |

### 4.2 Вход
`POST /v1/auth/otp/request`
```json
{ "phone": "+998901234567", "app": "client" }
```
→ `200` **всегда одинаковый, независимо от того, зарегистрирован ли номер** (защита от перебора номеров):
```json
{ "requestId": "0192...", "codeLength": 6, "expiresInSec": 180, "resendAfterSec": 60 }
```
`POST /v1/auth/otp/verify`
```json
{ "requestId": "0192...", "phone": "+998901234567", "code": "482913", "deviceId": "6f1c..." }
```
→ `200`
```json
{
  "accessToken": "eyJ...", "accessExpiresAt": "2026-10-03T13:55:05.000Z",
  "refreshToken": "rt_9Hc...", "refreshExpiresAt": "2026-11-02T13:40:05.000Z",
  "user": { "id": "0192...", "roles": ["client"], "isNew": true, "language": "uz" }
}
```
- **`user.isNew`** (уточнено в 0.3.1): `true` — аккаунт создан именно этим `verify` (первый вход с этим номером). **Онбординг (ввод имени) приложение показывает по отсутствию `user.firstName`, а не по `isNew`:** если приложение закрыли до ввода имени, при следующем входе `isNew: false`, а `firstName` всё ещё нет.
- `app` задаёт роль сессии (`aud` токена). Эндпоинт чужой роли → `403 FORBIDDEN`; чужой объект → `404`. Для `app: "executor"` в ответе есть `executor.verificationStatus`; до `approved` выход на линию отвечает `403 EXECUTOR_NOT_VERIFIED`. Заблокированный аккаунт → `403 ACCOUNT_BLOCKED` (WS — `4403`). Приостановленная роль исполнителя (например, спор) → `409 EXECUTOR_BLOCKED` с `details.reason` на выходе на линию, приёме и действиях: входить можно, работать нельзя, WS не закрывается.
- **Refresh.** `POST /v1/auth/refresh {refreshToken, deviceId}` возвращает новую пару, старый refresh недействителен. **Окно гонки 30 с:** повторный или параллельный refresh только что ротированным токеном возвращает **ту же** новую пару, новая не выпускается. Использование старого refresh после окна — `401 REFRESH_REUSED` и **отзыв всего семейства токенов от исходного входа** (не только устройства), WS-соединения этой сессии закрываются `4403` **[X]**.
- Лимиты (ревью X 05.12.2026): `otp/request` — 3 / 15 мин на номер и участие в общем счётчике `sharedOtpSms` 10 / 86400 с (реально отправленные SMS, общий с `requestDeletionOtp` и `startPublicDeletionRequest`); 5 / 15 мин на `deviceId`; `resendAfterSec` 60 → 120 → 240 → 900 с. `otp/verify` — 5 попыток на `requestId`; 10 неверных / 15 мин на номер (цель `login`) → lockout 1 ч / 6 ч / 24 ч (`otpLockout`); 10 / 10 мин на устройство. Для входа в приложении `perIp` 300 / 10 мин оставлен из‑за NAT; публичная форма удаления — отдельные, более жёсткие лимиты (§4.14). `refresh` — 10/мин на устройство; `telegram` — 20/мин на IP. Глобальный бюджет OTP-SMS — `TestConfig.smsBudget` (пилот 5000 / сутки).

**Telegram (фаза 1.5) [X].** `POST /v1/auth/telegram` с `{"kind": "miniapp", "initData": "<строка как есть, до 4096 символов>"}` или `{"kind": "oidc", "code": "...", "state": "..."}` (Telegram OIDC вместо старого Login Widget; обмен кода с PKCE и проверка `id_token` — на backend). Для Mini App backend проверяет HMAC-подпись `initData` и свежесть `auth_date` (≤ 5 мин), повтор того же `initData` отклоняется. Токен бота есть только на backend.
- **Только для клиентов:** исполнителям и персоналу вход через Telegram закрыт → `403 TELEGRAM_NOT_ALLOWED_FOR_ROLE`.
- **Телефон из Telegram не считается подтверждённым.** Если `telegramUserId` уже привязан — ответ как у `otp/verify`. Если нет — `200 {"linkRequired": true, "linkToken": "...", "expiresInSec": 600}`, затем `otp/request` + `otp/verify` с `linkToken`: привязка только после SMS-кода.
- Отвязка: `DELETE /v1/me/telegram`. Заказы из бота и Mini App идут через тот же `POST /v1/orders` с `source: telegram_bot | telegram_miniapp`.

### 4.3 Расчёт цены
`POST /v1/fares/estimate`
```json
{
  "type": "taxi",
  "pickup": { "location": { "lat": 40.27451, "lng": 68.82213 } },
  "dropoff": { "location": { "lat": 40.21420, "lng": 68.83010 } }
}
```
→ `200`
```json
{
  "quoteId": "q_0192f3a1c0de", "expiresAt": "2026-10-03T13:50:05.000Z",
  "route": { "kind": "intercity", "fromZone": "yangiyer-center", "toZone": "khavast", "distanceM": 9800, "durationSec": 900 },
  "options": [
    { "tariff": "standard", "price": { "amount": 25000, "currency": "UZS" }, "pricing": "fixed_route", "etaToPickupSec": 240 }
  ],
  "availablePaymentMethods": ["cash"]
}
```
- **Модель цен — TODO «ждёт Мухаммада».** Черновик: фиксированные зональные тарифы (`pricing: "fixed_zone"`) с матрицей, которую правит админ; межгород — фиксированная цена маршрута (`fixed_route`); резерв для точек вне зон внутри области — «подача + км, не ниже минимума» (`distance`). Нарезка зон, список межгородских маршрутов, округление и значения матрицы ждут решения. Контракт описывает только форму ответа.
- Точка вне зоны обслуживания → `422 OUT_OF_SERVICE_AREA`.
- Для доставки в запрос добавляется `parcel.sizeClass` (значения S/M/L — TODO «ждёт Мухаммада»). Запрос принимает `scheduledAt`. `options.driverPreference` на цену не влияет.
- Маршрут считает backend через свой OSRM. Если OSRM недоступен: расстояние по прямой × 1,3, `route.approx: true` **[ДОП]**. Кэш маршрутов по паре точек, округлённых до ~100 м, на 1 ч.
- Цена в квоте фиксирована. **Заказ по просроченной квоте → `422 QUOTE_EXPIRED`** (финальный ответ для Idempotency-Key): нужно запросить новую квоту и создать заказ с **новым** ключом.

### 4.4 Создание заказа
`POST /v1/orders` с заголовком `Idempotency-Key: 7d0e5c1a-...`. Тело — `oneOf` по `type`: `TaxiOrderCreate` или `DeliveryOrderCreate` (у такси нет `sender`, `recipient`, `parcel`, `payer` всегда `passenger`; лишние поля → `400`). Пример доставки:
```json
{
  "type": "delivery",
  "quoteId": "q_0192f3a1c0de", "tariff": "standard",
  "pickup":  { "location": { "lat": 40.27451, "lng": 68.82213 }, "landmark": "Bozor, 12-do'kon" },
  "dropoff": { "location": { "lat": 40.21420, "lng": 68.83010 }, "landmark": "Xovos, hokimiyat yonida" },
  "sender":    { "name": "Dilshod", "phone": "+998901234567" },
  "recipient": { "name": "Nodira", "phone": "+998939876543" },
  "parcel": { "description": "Hujjatlar papkasi", "category": "documents", "sizeClass": "S", "declaredValue": { "amount": 200000, "currency": "UZS" } },
  "payment": { "method": "cash", "payer": "sender", "cashChangeFrom": { "amount": 50000, "currency": "UZS" } },
  "options": { "driverPreference": { "femaleDriver": true } },
  "scheduledAt": "2026-10-04T03:30:00.000Z",
  "comment": "Qo'ng'iroq qiling"
}
```
→ `201 {"order": {...}}` — заказ в представлении создателя: `status: "searching"` (или `"scheduled"`), `version: 1`, `searchExpiresAt`, `source`, `createdBy`. Повтор с тем же ключом — тот же статус и тело + `Idempotent-Replayed: true`.
- **`parcel.declaredValue`** (объявленная ценность, целые сумы) — обязателен для доставки. Максимум и предел компенсации — TODO «ждёт Мухаммада №85–86».
- **Сдача с N — `payment.cashChangeFrom`** (с 0.3.0, такси и доставка, клиент и оператор). Деньги в контракте всегда `Money`, поэтому поле — `Money` или `null`: с какой суммы плательщик даст наличные. `null` или нет поля — сдача не нужна. Правила: только при `method: cash`, иначе `400 VALIDATION_FAILED` (`rule: cash_change_requires_cash`; в MVP других методов нет, правило на будущее); не меньше цены квоты, иначе `400 VALIDATION_FAILED` (`rule: cash_change_below_price`), путь — `body.payment.cashChangeFrom`. В ответах (`order.payment`, `order.offer`, `pendingOffer`, ops) поле есть только если сдача нужна; `null` в ответах не шлём. Видят создатель заказа, назначенный исполнитель (в предложении — до принятия) и персонал. Если `fare.final` позже станет больше `cashChangeFrom`, сервер значение не трогает: исполнитель просто видит его. **Изменить после создания в MVP нельзя**: эндпоинта смены оплаты нет, а `PATCH /options` — только для опций; клиент просит водителя в чате или оператор отменяет и создаёт заказ заново. Верхний предел и смена после создания — **TODO «ждёт Мухаммада» (№89)**.
- **`recipient.phone` необязателен.** Без номера SMS с кодом вручения не отправляется, код видит только отправитель (§4.9).
- Категории посылок `documents | small_parcel | food | other` и список запрещённых вложений — черновик, «ждёт Мухаммада». **`payer: recipient`** (где принимаются наличные получателя, можно ли пропустить `arrived_dropoff`, нужен ли `PAYMENT_PENDING` для доставки) — TODO «ждёт Мухаммада».
- **Один API для всех каналов.** `source` (`app | telegram_bot | telegram_miniapp | operator_phone`) и `createdBy` (`{kind: passenger | operator, id}`) сервер ставит сам по типу токена и сессии; подделать канал нельзя.
- **Заказ оператора** (ops-токен): в теле обязателен `passenger: {phone, name?}` — номер звонящего. Нет аккаунта — сервер создаёт аккаунт без приложения (`hasApp: false`), статусы уходят по SMS при `notifyBySms: true`. Эти поля от не-оператора → `403`.
- **Исполнители получают все заказы одинаково.** В предложении и карточке есть только `source` (значок «заказ по телефону»). Телефон пассажира исполнитель не видит никогда: для заказа без приложения связь только через прокси-звонок (§4.8), чата нет.
- **Предзаказ:** `scheduledAt` в окне +30 мин…+7 суток, иначе `422 SCHEDULE_OUT_OF_RANGE` **[ДОП]**.
- **Женщина-водитель:** `options.driverPreference.femaleDriver: true`. Подбор только среди исполнителей с подтверждённым атрибутом (§7). Через 90 с поиска клиент получает `notice` с предложением снять опцию: `PATCH /v1/orders/{id}/options {expectedVersion, clientActionId, driverPreference: {}}` **[ОТКР]**.
- Точка вне зоны обслуживания → `422 OUT_OF_SERVICE_AREA`.

### 4.5 Действия исполнителя
`POST /v1/executor/offers/{offerId}/accept {"clientActionId": "..."}` → `200 {order}`. Ошибки: `409 OFFER_EXPIRED` (истекло с грейсом 1 с **[ДОП]**, либо исполнитель сам отклонил, предложение отозвано или заказ отменён), `409 OFFER_TAKEN` (назначен другой). На заказ одновременно не больше одного активного предложения: ручное предложение оператора отзывает автоматическое **[ДОП]**. `decline {clientActionId, reason?}` → `200 {executor}`.

`POST /v1/executor/orders/{id}/actions`
```json
{
  "action": "arrived",
  "clientActionId": "c8a1...", "expectedVersion": 4,
  "at": "2026-10-03T13:41:10.000Z",
  "location": { "lat": 40.27449, "lng": 68.82220 },
  "payload": {}
}
```
→ `200 {"order": {..., "status": "arrived", "version": 5}}`.
`action`: `arrived | start | pickup | arrive_dropoff | cash_received | complete | fail_delivery | return_complete | cancel`. В `payload`: `reason` (для `cancel` и `fail_delivery`), `amount: Money` (для `cash_received`), `handoverCode` и необязательный `receivedByName` (для `complete` доставки, §4.9). Один эндпоинт на все переходы упрощает офлайн-очередь.
- Исполнитель отменяет только в `assigned` и в `arrived` (no-show после `T_noshow`). В `in_progress` и `picked_up` → `409 INVALID_TRANSITION`.

**Оплата в MVP — только наличные.** Сумма заказа фиксирована, поэтому `cash_received` подтверждает получение ровно `fare.final`:
- `cash_received {amount}` статус не меняет, переводит `payment.status: pending → paid`, ставит `paidAt` и повышает `version`. `amount ≠ fare.final` → `422 CASH_AMOUNT_MISMATCH`. Повторный `cash_received` после `paid` (с новым `clientActionId`) → `409 INVALID_TRANSITION`.
- Такси: `cash_received` в `in_progress`, `complete` без него → `409 PAYMENT_PENDING`. Доставка при `payer: sender`: наличные в `arrived`/`picked_up`. При `payer: recipient` — TODO «ждёт Мухаммада».
- **Расширяемость:** `payment = {method, status, payer, amount, cashChangeFrom?, provider?, providerTxId?, paidAt?}`. `cash_received` по-прежнему подтверждает ровно `fare.final`; `cashChangeFrom` на него не влияет. Сейчас `method: cash`, `status: pending | paid | void`; позже `card` (`payme | click`) и статусы `authorized | failed | refunded`.

`POST /v1/executor/locations` (REST fallback и сброс буфера после переподключения)
```json
{
  "clientActionId": "b71e...",
  "points": [
    { "lat": 40.27011, "lng": 68.81892, "acc": 8, "spd": 9.4, "hdg": 75, "ts": "2026-10-03T13:40:02.000Z", "mocked": false }
  ]
}
```
→ `200 {"accepted": 118, "duplicates": 2, "rejected": 1, "rejectedBy": {"future": 1, "tooOld": 0, "offShift": 0}}`. До 500 точек (больше → `400`). Дубль по `(executorId, ts)` — `duplicates`. Отклоняются точки из будущего (> +30 с), старше 24 ч и вне смены без активного заказа. `mocked: true` (ОС сообщила о подмене геопозиции) принимается и помечается для антифрода. Живую позицию обновляет только самая свежая точка не старше 60 с. Единицы: `acc` в метрах, `spd` в м/с, `hdg` в градусах 0–359.

### 4.6 Оператор
Оператор создаёт заказ тем же `POST /v1/orders` (§4.4) со своим ops-токеном. Отдельного эндпоинта создания у `/ops` нет. Статусы клиенту без приложения уходят по SMS **[ОТКР: стоимость SMS]**. Сдачу звонящего оператор передаёт в `payment.cashChangeFrom` (§4.4).

**Роли (с 0.3.0 — один набор, `OpsRole`).** `senior_operator` слит в `supervisor`. Обычный `operator` ведёт заказы: создание, назначение, отмена, открытие спора, первая разблокировка кода, жалобы. **Только `supervisor`** (и `admin` там, где он был и раньше): принудительные переходы `transition`, в том числе закрытие доставки без кода; решение спора с любым `outcome`, включая `courier_liable`; снятие блока исполнителя; повторные разблокировки кода; `evidence-export` и аудит. Роли каждой операции — `x-roles` в `openapi.yaml`, сводка — `state-machine.json#/opsRoles`.

- `POST /v1/ops/orders/{id}/assign {executorId, mode: "offer" | "force", expectedVersion, reason}` → `{order}` (`operator`, `supervisor`, `admin`). `offer` — предложение одному исполнителю с TTL 30 с, `force` — назначить сразу.
- `POST /v1/ops/orders/{id}/cancel {reason, comment?, expectedVersion}` (`operator`, `supervisor`, `admin`). В `picked_up` и финальных статусах → `409 INVALID_TRANSITION` (для доставки — `transition` в `returning`, его делает supervisor).
- `POST /v1/ops/orders/{id}/transition {toStatus, expectedVersion, reasonCode?, reason}` — только `supervisor`/`admin` со свежим step-up (`401 OTP_REQUIRED`); `operator` → `403 FORBIDDEN`. Доставку без проверенного кода supervisor закрывает в `completed` только с `reasonCode: handover_verified_by_operator` и обязательной заметкой `reason`.
- В `disputed` все эти действия → `409 ORDER_FROZEN` (только `/dispute/resolve`).
- Все действия `/ops` пишутся в аудит-лог (кто, когда, что, причина).

**Очередь заказов (0.3.0).** `GET /v1/ops/orders?status=&type=&source=&zoneId=&executorId=&createdFrom=&createdTo=&attention=&q=&sort=&limit=&cursor=` (`operator`, `supervisor`, `admin`) → `{items: [OpsOrderListItem], nextCursor?}`.
- Фильтры объединяются по И; массивы (`status=searching&status=assigned`, `attention=...`) — по ИЛИ. Без фильтров — нефинальные заказы и заказы с открытым спором. `sort`: `created_desc` (по умолчанию), `created_asc`, `status_changed_asc` (дольше всех без движения — сверху). Пагинация как в §1 (`limit` ≤ 50, `CURSOR_INVALID`).
- `attention` (`OpsOrderAttention`) вычисляет сервер по §6.4: `search_long` (в `searching` дольше 90 с), `scheduled_no_driver` (за 10 мин до `scheduledAt` без исполнителя), `disputed`, `handover_locked`, `executor_no_location` (у исполнителя активного заказа нет координат 2 мин).
- `q` — номер заказа (4–8 цифр) или телефон пассажира, отправителя, получателя (полный `+998…` или последние 4+ цифр). Поиск по телефону пишется в аудит (`phone_search`), лимит 30 / 10 мин на сотрудника.
- В строке: номер, тип, `source`, статус, `version`, время, точки, `fare`, `payment` (с `cashChangeFrom`), пассажир `{firstName, phoneMasked, hasApp}`, исполнитель `{id, firstName, vehicle}`, `attention`. **Телефоны в списке только замаскированы** (`+998 90 *** ** 67`). Полная карточка с номерами — существующий `GET /v1/orders/{id}` с ops-токеном (`view: ops`); отдельной ops-карточки нет. WS для персонала в MVP нет: админка опрашивает очередь раз в 5–10 с.

**Исполнители (0.3.0).**
- `GET /v1/ops/executors?online=&mode=&verificationStatus=&blocked=&blockReason=&q=&limit=&cursor=` (`operator`, `supervisor`, `admin`, `driver_verifier`) → `{items: [OpsExecutorListItem], nextCursor?}`. `q` — имя, фамилия, госномер или телефон (последние 4+ цифр; поиск по телефону — в аудит). В строке: имя, `phoneMasked`, `verificationStatus`, `allowedModes`, `online`, `mode`, авто, рейтинг, `block`, `activeOrderId`, `lastSeenAt`. Координат в списке нет.
- **Карта** — существующий `GET /v1/ops/executors/live?bbox=` (позиция, `stale`, `activeOrderId`, без телефонов и `femaleDriver`). Отдельный эндпоинт позиций не вводим: этот уже лёгкий, ограничен `bbox` и считается из `executor_positions`. Админка опрашивает его раз в 5–10 с.
- `GET /v1/ops/executors/{id}` → `{executor: OpsExecutorCard}`: профиль, авто, регион прав, `verification {status, updatedAt, history[]}` (последние 20 смен), `block`, `online`/`mode`/`position`, `currentOrder`, `recentOrders` (за 30 дней: всего, выполнено, отменено исполнителем, последние 10), `complaints {open, total}`, `rating`, `ratingCount`. **Полный телефон — только здесь**, каждое открытие пишется в аудит (`executor_card_view`). `verifiedAttributes` (`femaleDriver`) — только ролям `driver_verifier` и `admin`.
- **Смена верификации:** `POST /v1/ops/executors/{id}/verification {status, reason?, note}` (`driver_verifier`, `supervisor`) → `{executor: OpsExecutorCard}`. Переходы (`state-machine.json#/executorVerification`):

  | Из | В | Когда |
  |---|---|---|
  | `pending` | `approved`, `rejected` | Очная проверка пройдена или нет |
  | `approved` | `blocked`, `pending` | Нарушение или повторная проверка (новое авто, истёк документ) |
  | `rejected` | `pending` | Исполнитель принёс документы снова |
  | `blocked` | `approved`, `pending` | Блок снят или нужна повторная проверка |

  Недопустимый переход, в том числе в тот же статус → `409 INVALID_TRANSITION`. `reason` (`VerificationReason`, черновик) обязателен для `rejected` и `blocked`, `note` — всегда (`400 VALIDATION_FAILED`, `rule: required`). Аудит `executor_verification`: кто, роль, `from → to`, `reason`, `note`. Исполнитель получает `executor.state` с `reason: verification_changed`, `verificationStatus` и (с 0.3.1) `verificationReason`; `/v1/me/state.executor` и `GET /v1/executor/me` (`verificationStatus`, `verificationReason`) меняются сразу. Уход из `approved`: `online: false`, открытое предложение отзывается (`order.offer.revoked: cancelled`), выход на линию → `403 EXECUTOR_NOT_VERIFIED`; активный заказ сам не снимается — его переназначает оператор. WS не закрывается. **Документы проверяются очно: фото документов и селфи API не принимает и не хранит.**
- **Причина для исполнителя (0.3.1).** `verificationReason` — код, который приложение локализует (`ExecutorVerificationReason`, **черновик, ждёт Мухаммада**): тот же список, что `VerificationReason` у персонала, но без `fraud_suspected`. **`fraud_suspected` не доходит до исполнителя ни в одном канале** — ни в `executor.state`, ни в `/v1/me/state`, ни в `GET /v1/executor/me`, ни в push, ни в SMS: вместо него сервер отдаёт `other`. Внутренняя заметка проверяющего (`note`) исполнителю не отдаётся никогда. Перехода без `reason` (обычно `approved`, `pending`) — `verificationReason: null`. Неизвестное значение приложение показывает общим текстом («Обратитесь в поддержку»). Полный `VerificationReason` остаётся только в ops (`OpsExecutorCard`, аудит). Пример — `GET /v1/me/state` `executorVerificationRejected`, WS `executor-state-verification-changed`, `executor-state-verification-approved`.
- `verificationStatus: blocked` (проверка не пройдена, работать нельзя до решения персонала) и приостановка `block` (`/block`, `/unblock`, `EXECUTOR_BLOCKED`, временно: спор, решение оператора) — разные механизмы.

**Жалобы (0.3.0).** Раньше источника жалоб не было: оценка (`/rating`) — это балл и теги с комментарием, поддержка — только контакты.
- `POST /v1/orders/{id}/complaint {clientActionId, reason, comment?}` — клиент (создатель заказа) на исполнителя или назначенный исполнитель на клиента; на кого жалоба, определяет сервер. Окно — с назначения исполнителя до `complaintDeadlineAt` = конец заказа (`completed` / `cancelled` / `returned`) + 72 ч (**черновик, ждёт Мухаммада**). → `201 {complaint: {id, orderId, reason, comment?, status, createdAt}}`, идемпотентно по `clientActionId`, лимит 5 в сутки. `reason` — `ComplaintReason`, **ЧЕРНОВИК, ждёт Мухаммада** (§9 п.5).
- **Окно и состояние в заказе (0.3.1).** В представлениях `client` и `executor` всегда есть:
  - `complaintDeadlineAt` (`NullableTimestamp`) — дедлайн подачи; `null`, пока заказ идёт (жаловаться уже можно, если исполнитель назначен) или если исполнитель не назначался (не применимо);
  - `myComplaint` — своя жалоба вызывающего `{id, status, createdAt}` или `null`. Жалобу контрагента не видно никогда. `status` меняет персонал; автору в MVP событий об этом нет, актуальный статус — в `GET /v1/orders/{id}` и истории.
  - **`complain` ∈ `allowedActions`** ровно тогда, когда жалобу можно подать: исполнитель назначен, окно не истекло, заказ не в споре и `myComplaint = null`. Кнопка «Пожаловаться» — только по нему (в карточке и истории). Матрица — `state-machine.json#/allowedActions`, проверка примеров — `check-schemas.mjs`.
- **Отказы** (существующие коды, новых нет): `409 INVALID_TRANSITION` с актуальным `details.order` и `details.rule` — `complaint_window_not_open` (исполнитель ещё не назначен), `complaint_window_closed` (после `complaintDeadlineAt`), `complaint_already_filed` (вторая жалоба того же автора по тому же заказу; повтор с тем же `clientActionId` — не вторая жалоба, а исходный `201` + `Idempotent-Replayed: true`); заказ в споре → `409 ORDER_FROZEN`. `403` у операции нет: она открыта обеим ролям приложений, не участник заказа → `404` (§1).
- **События.** Автору (на все его устройства) — `order.updated {myComplaint, allowedActions}` без смены `version` (пример `order-updated-complaint-filed`); контрагенту — ничего. Истечение окна событием не сопровождается (заказ к этому моменту давно не активен): кнопку прячет `complaintDeadlineAt` с поправкой `serverOffset`, после дедлайна сервер отвечает `409`.
- **Жалоба — не спор.** Спор (`claim`, `/ops/.../dispute`) — претензия по посылке: переводит заказ в `disputed`, замораживает его, приостанавливает курьера и решается `dispute/resolve`. Жалоба — про поведение и качество: статус и `version` заказа не меняет, событий и push контрагенту нет (автору — только `order.updated` с `myComplaint`), никого не блокирует. Санкции — отдельными действиями supervisor (`/block`).
- Персонал (`operator`, `supervisor`, `admin`): `GET /v1/ops/complaints?status=&executorId=&orderId=&reason=&createdFrom=&createdTo=&limit=&cursor=`, `GET /v1/ops/complaints/{id}` (с историей статусов), `POST /v1/ops/complaints/{id}/status {status, resolution?}`. Статусы `open → in_review → resolved | rejected` (`state-machine.json#/complaint`), другой переход → `409 INVALID_TRANSITION`; `resolution` обязательна для `resolved` и `rejected`. Аудит `complaint_status`. Телефонов в жалобах нет. Смена статуса жалобы автору в MVP не отправляется (новый статус виден в `myComplaint` при следующем `GET`).

**Лимиты админки:** списки и карточки — 60/мин на сотрудника, поиск по телефону — 30 / 10 мин, смена верификации и статуса жалобы — 30/мин, разблокировка кода — 10/мин (`x-rate-limit`).

### 4.7 Гео и карты
Приложения **никогда не обращаются к OSRM и Nominatim напрямую**: эти сервисы слушают только внутреннюю сеть Docker. Наружу смотрят только `/v1/geo/*` и статика карты за Caddy.

`GET /v1/geo/search?q=bozor&near=40.2745,68.8221&limit=10`
```json
{
  "items": [
    { "source": "saved_place", "id": "0192...", "title": "Uy", "location": { "lat": 40.26890, "lng": 68.81544 } },
    { "source": "landmark", "id": "0192c017-5f60-7a71-8b82-93a4b5c6d7e8", "title": "Dehqon bozori", "subtitle": "Yangiyer", "location": { "lat": 40.27451, "lng": 68.82213 }, "distanceM": 120 },
    { "source": "nominatim", "title": "Bozor ko'chasi", "subtitle": "Xovos tumani", "location": { "lat": 40.21980, "lng": 68.83450 } }
  ],
  "partial": false
}
```
- Порядок выдачи: сохранённые места пользователя → наш справочник ориентиров (PostGIS + `pg_trgm`, ранжирование по похожести названия и расстоянию до `near`) → Nominatim (ограничен `viewbox` Сырдарьинской области, `bounded=1`). Дубли с Nominatim в радиусе 50 м от нашего ориентира отбрасываются.
- Таймаут Nominatim 1,5 с. Если он не успел или выключен, отдаём только свои результаты с `partial: true` (не 5xx).
- **Вне зоны обслуживания — не ошибка:** `200` с `inServiceArea: false` (на ответе для `near` и на каждом элементе). Отказ `OUT_OF_SERVICE_AREA` бывает только при расчёте цены и создании заказа.
- Названия ориентиров хранятся на uz и ru, отдаются по `Accept-Language`.

`GET /v1/geo/reverse?lat=40.27449&lng=68.82220`
```json
{
  "nearestLandmark": {
    "id": "0192c017-5f60-7a71-8b82-93a4b5c6d7e8",
    "name": { "uz": "Dehqon bozori", "ru": "Дехканский базар" },
    "category": "bazaar",
    "location": { "lat": 40.27410, "lng": 68.82205 },
    "distanceM": 46,
    "bearingDeg": 15,
    "direction": "n"
  },
  "otherLandmarks": [
    { "id": "0192c042-6071-7b82-9c93-a4b5c6d7e8f9", "name": { "uz": "5-maktab", "ru": "Школа №5" }, "category": "school", "distanceM": 180, "bearingDeg": 250, "direction": "w" }
  ],
  "street": "Mustaqillik ko'chasi",
  "mahalla": "Navro'z MFY",
  "settlement": "Yangiyer",
  "zoneId": "yangiyer-center",
  "inServiceArea": true,
  "suggestedLandmarkText": "Dehqon bozoridan ≈50 m shimolda"
}
```
- Отвечает на вопрос «что рядом с пином». `nearestLandmark` — ближайший **наш** ориентир в радиусе 300 м (PostGIS, KNN), `otherLandmarks` — ещё до 3 ориентиров в том же радиусе. Если в радиусе ничего нет, поле не приходит.
- `name` отдаётся сразу на обоих языках (`uz`, `ru`), чтобы пассажир и водитель с разными языками видели одно и то же место.
- `category` — enum: `bazaar | school | kindergarten | mosque | mahalla_centre | hokimiyat | hospital | clinic | pharmacy | fuel_station | bus_station | bank | shop | cafe | park | other`. Список расширяемый: на неизвестную категорию клиент показывает общую иконку.
- `distanceM` — точное целое расстояние от ориентира до пина. Округление («≈50 м») делает клиент: до 100 м — до 10, дальше — до 50. `bearingDeg` — азимут **от ориентира к пину** (0 = север, по часовой стрелке), `direction` — то же самое по 8 румбам (`n | ne | e | se | s | sw | w | nw`), текст «к северу от» клиент локализует сам.
- `street`, `mahalla`, `settlement` (город или село) берутся из Nominatim. Если они неизвестны, поля не приходят. Таймаут Nominatim 1,5 с: без него ответ строится только из наших данных.
- `inServiceArea: false` — пин вне зон обслуживания: `200`, клиент показывает подсказку, заказ не блокирует до `fares/estimate`.
- `suggestedLandmarkText` — готовый черновик для поля «Ориентир» на языке из `Accept-Language`. Пользователь может его исправить.

`POST /v1/geo/route {"from": {lat,lng}, "to": {lat,lng}}` → `{"polyline": "_p~iF~ps|U...", "distanceM": 9800, "durationSec": 900}`. `polyline` — encoded polyline (precision 5, порядок lat/lng, формат Google). У активного заказа маршрут дополнительно приходит в `order.route`, так что отдельный вызов нужен в основном для превью до заказа. `from = to` → `200` с `distanceM: 0`. Маршрут не строится (в том числе точка вне выгрузки OSRM) → `422 ROUTE_NOT_FOUND`. OSRM недоступен → `200` с `approx: true` (прямая × коэффициент).

`GET /v1/geo/zones` → `{"version": "z-2026-10-01", "zones": [{"id": "yangiyer-center", "name": {"uz": "...", "ru": "..."}, "kind": "city", "geometry": {GeoJSON Polygon}}]}`. **Исключение из правила `lat`/`lng`:** поле `geometry` (здесь и в `GET /v1/geo/landmarks`, который отдаёт GeoJSON FeatureCollection точек) — стандартный GeoJSON (RFC 7946, порядок `[lng, lat]`), потому что MapLibre рисует его без преобразований. Клиенту зоны нужны только для отображения и подсказки «вне зоны обслуживания». Цену считает только сервер.

`GET /v1/geo/map-manifest`
```json
{
  "mapVersion": "2026-10-01",
  "styleUrl": "https://maps.driveuz.uz/styles/zoomer-v1.json",
  "tiles": {
    "format": "pmtiles",
    "url": "https://maps.driveuz.uz/tiles/syrdarya-2026-10-01.pmtiles",
    "sizeBytes": 31457280,
    "sha256": "9f2c...e1",
    "minZoom": 6, "maxZoom": 15,
    "bounds": { "south": 40.05, "west": 68.10, "north": 41.00, "east": 69.20 }
  },
  "offlinePackage": {
    "url": "https://maps.driveuz.uz/offline/syrdarya-2026-10-01.zip",
    "sizeBytes": 33554432, "sha256": "41ab...07",
    "contains": ["pmtiles", "style", "glyphs", "sprites"],
    "recommendedWifiOnly": true
  },
  "zonesVersion": "z-2026-10-01",
  "landmarksVersion": "lm-2026-10-03T12:10Z",
  "attribution": "© OpenStreetMap contributors"
}
```
- Онлайн MapLibre читает тот же PMTiles через HTTP Range-запросы. Офлайн-пакет — тот же PMTiles плюс стиль, шрифты (с узбекскими `oʻ`/`gʻ`) и спрайты, тоже свои. Размер и `bounds` выше примерные, замерим на первой сборке **[ДОП]**.
- Атрибуция OSM (ODbL) обязательна, показываем её на карте.
- Файлы именуются по версии и не меняются: Caddy отдаёт их с `Cache-Control: public, max-age=31536000, immutable`, Range-запросы и gzip для стиля включены. Манифест и `/geo/zones` отдаются с `ETag` и `Cache-Control: max-age=3600`, повторный запрос с `If-None-Match` получает `304`.

**Источники данных: импорт OSM отдельно от наших данных.**
- **Еженедельный импорт OSM** (задача по расписанию, отдельный контейнер): выгрузка Узбекистана → вырезка Сырдарьинской области → пересборка графа OSRM, обновление базы Nominatim, сборка PMTiles и офлайн-пакета → новый `map-manifest` с SHA-256 и размером → проверка (health check OSRM/Nominatim, пробные маршруты Янгиер↔Хаваст) → атомарное переключение на новую версию. Предыдущая версия хранится для отката. Файлы прошлой версии удаляются не раньше чем через 14 дней, чтобы клиенты успели докачать.
- **Наши курируемые данные** — ориентиры (`curated.landmarks` с названиями uz/ru, категорией, синонимами для поиска) и тарифные зоны (`curated.tariff_zones`) — живут в схеме `curated` основной базы PostGIS. **Импорт OSM никогда их не перезаписывает и не удаляет:** у роли БД, под которой работает импорт, нет прав на запись в `curated`, а база Nominatim отдельная. Ссылка `osmId` у ориентира необязательна и служит только подсказкой: импорт её не обновляет.
- Ориентиры правят **операторы в админке** (`/v1/ops/landmarks`, роль `landmark_editor`), зоны — админ (`/v1/ops/zones`). Каждая правка пишется в аудит-лог и повышает `landmarksVersion` / `zonesVersion`. Ориентиры **не запекаются в тайлы**: на карте они рисуются отдельным слоем из `GET /v1/geo/landmarks?bbox=`. Поэтому правка оператора видна в приложениях сразу, без ожидания недельной пересборки. В `geo/search` и `geo/reverse` используются сразу.

**Лимиты и кэш гео [ДОП]:**
| Эндпоинт | Лимит на пользователя | Кэш на сервере | Клиент |
|---|---|---|---|
| `geo/search` | 30/мин, `q` от 2 символов | Ответы Nominatim: 7 дней, ключ — нормализованный `q` + `near`, округлённый до ~1 км | Debounce 300–400 мс, отменять устаревшие запросы |
| `geo/reverse` | 60/мин | 30 дней, ключ — координаты, округлённые до 4 знаков (~11 м) | Вызывать только когда пин остановился (`onRegionChangeEnd`), debounce 500 мс |
| `geo/route` | 20/мин | 1 ч, общий кэш с `fares/estimate` | Только при смене точки |
| `fares/estimate` | 20/мин | Маршрут OSRM 1 ч (см. §4.3) | Пересчитывать только при смене точки или тарифа |
| `geo/zones`, `geo/landmarks`, `map-manifest` | 10/мин | Статичны до смены версии | Кэш по `ETag` / `zonesVersion` / `landmarksVersion`, проверка при старте приложения |
| Тайлы (Caddy) | Лимит на IP на уровне Caddy | Immutable | Офлайн-пакет качать по Wi-Fi, проверять `sha256`, старую версию удалять только после проверки новой |

Кэш на старте живёт в PostgreSQL (таблица `geo_cache` с TTL, очистка задачей pg-boss) и в памяти процесса (LRU), Redis не нужен.

### 4.8 Звонки и чат внутри заказа [Ella, X]
**Реальные номера сторон не раскрываются никогда.** Ни в одном представлении заказа, исполнителя или клиента для контрагента нет поля `phone` (в схемах `phone: false`); телефоны видит только персонал в `ops`-представлении. Создатель заказа видит номера, которые ввёл сам.

`POST /v1/orders/{id}/call` (клиент, исполнитель) → `200 {"proxyNumber": "+998712005544", "expiresAt": "2026-10-03T13:56:10.000Z"}`
- Каждая сторона всегда получает прокси-номер (E.164). **Кому звоним (`target`) — решено:**

  | Кто звонит | Тело | Кому |
  |---|---|---|
  | Клиент в такси (пассажир) | без тела или `{}` | Исполнителю |
  | Клиент в доставке (отправитель) | без тела или `{}` | Исполнителю (неявно) |
  | Исполнитель в такси | без тела или `{}` | Пассажиру |
  | Исполнитель в доставке | **обязательно** `{"target": "sender"}` или `{"target": "recipient"}` | Отправителю или получателю |

  Курьер без `target` → `400 VALIDATION_FAILED` (`rule: target_required`); `target` от клиента или в такси → `400 VALIDATION_FAILED` (`rule: target_not_allowed`). `target: recipient`, а номера получателя нет (`recipient.hasPhone: false` в представлении курьера) → `409 CALL_NOT_AVAILABLE`.
- Кнопка — по `order.callState` (§3): `available` ⇔ `call` ∈ `allowedActions`. Окно: от назначения исполнителя до конца заказа (`completed` / `cancelled` / `returned`) + 30 мин; `callAvailableUntil` — дедлайн для показа (`null`, пока заказ идёт). Вне окна → `409 CALL_NOT_AVAILABLE`. Заказ в споре (`callState: unavailable`) → `409 ORDER_FROZEN`.
- Провайдер недоступен → `503 CALL_PROVIDER_UNAVAILABLE` + `Retry-After`. Лимит — 5 вызовов на пользователя и заказ за 10 мин (`429 RATE_LIMITED`).
- Провайдер прокси-номеров и стоимость — **TODO «ждёт Мухаммада»**. API от провайдера не зависит.

Чат: `GET /v1/orders/{id}/messages?limit=&cursor=` → `{"items": [...], "nextCursor"?, "chatClosesAt": null}` и `POST /v1/orders/{id}/messages`:
```json
{ "clientActionId": "0192c0a1-...", "templateId": "arrived" }
{ "clientActionId": "0192c0a2-...", "text": "2 daqiqada chiqaman, ko'k darvoza" }
```
- Ровно одно из `templateId` или `text` (1–300 символов, обрезка пробелов на сервере). `clientActionId` — идемпотентность (§2.2): повтор → тот же `201` + `Idempotent-Replayed: true`.
- Шаблоны — закрытый enum `ChatTemplateId`: `on_my_way`, `arrived`, `coming_out`, `where_are_you`, `wait_please`, `call_me`. Подписи uz/ru и кто может отправлять (`senders`) — `GET /v1/chat/templates` (с `ETag`). Шаблон не своей роли → `400 VALIDATION_FAILED` (`rule: template_not_allowed`).
- Кнопка и поле ввода — по `order.chatState` (§3): `available` ⇔ `send_message` ∈ `allowedActions`. Окно: с назначения исполнителя до конца заказа + 30 мин; `chatClosesAt` — дедлайн для показа (`null`, пока заказ идёт). Дальше (`closed`) → `409 CHAT_CLOSED`; история (`GET`) читается и после закрытия. Пассажир без приложения (`passenger.hasApp: false`) — `chatState: unavailable`, отправка → `409 CHAT_CLOSED`. Лимит отправки — 20/мин на пользователя и заказ.
- Новое сообщение приходит обеим сторонам WS-событием `order.message` (с `seq`, §5.4), в фоне — push без текста сообщения. Сообщения и звонки `version` не меняют.

**Карточка контрагента.** Пассажир видит исполнителя: `firstName`, `vehicle {model, color, plate}`, необязательные `avatarUrl` (маленький, ≤ 128×128) и `rating`. Исполнитель видит пассажира: `firstName`, `hasApp`, необязательные `avatarUrl` и `rating`; отправителя и получателя — `name` и `hasPhone`. Фамилий нет нигде, кроме `ops`.

### 4.9 Доставка: защита от потерь [решение Мухаммада]
**Объявленная ценность.** `parcel.declaredValue` — `Money` в целых сумах, **обязательна для доставки**. Максимум и предел компенсации — **TODO «ждёт Мухаммада №85–86»**.

**Фото посылки.** `POST /v1/orders/{id}/photos`, `multipart/form-data`, только назначенный исполнитель:

| Поле | Значение |
|---|---|
| `clientActionId` | UUID; повтор → тот же `photo.id` + `Idempotent-Replayed: true` |
| `kind` | `pickup` (в `arrived`) или `dropoff` (в `picked_up` / `arrived_dropoff`) |
| `file` | JPEG или WebP, **не больше 1 МБ = 1 048 576 байт** (единый лимит во всём контракте). Больше → `413 PAYLOAD_TOO_LARGE` с `details.maxBytes: 1048576`, другой тип → `415 UNSUPPORTED_MEDIA_TYPE`. Лимит тела на прокси (Caddy) — 1,1 МБ на всё multipart-тело, поэтому файл чуть больше 1 МБ получает `413` от API в формате ошибки. **Тело больше 1,1 МБ прокси отсекает сам: голый `413` без JSON и без `code`.** Клиент обрабатывает любой `413` без тела `Error` как `PAYLOAD_TOO_LARGE` с `maxBytes: 1048576` (§1) |

→ `201 {"photo": {"id": "...", "kind": "dropoff", "uploadedAt": "..."}}`.
- Один запрос: API принимает файл, **повторно удаляет EXIF** и пишет его в приватный S3-совместимый бакет UzCloud. Presigned upload не используем.
- Клиент и курьер видят в `order.photos` только метаданные `{id, kind, uploadedAt}`, без URL. Персонал (`ops`-представление) и `evidence-export` получают presigned GET URL с TTL 5 мин (`url`, `urlExpiresAt`); пути бакета не раскрываются нигде.
- Фото `version` не меняют, сторонам уходит `order.updated`. Не тот статус → `409 INVALID_TRANSITION`; заказ в споре → `409 ORDER_FROZEN`. До 3 фото каждого вида **[ДОП]**. Срок хранения фото — **TODO «ждёт Мухаммада и юриста»**.
- **`pickup`** (переход в `picked_up`) без фото `pickup` → `409 PHOTO_REQUIRED` (`details.photoKind: pickup`). **`complete`** без фото `dropoff` → `409 PHOTO_REQUIRED` (`photoKind: dropoff`).

**Код вручения.** 4 цифры, выдаётся при переходе в `picked_up`.
- Уходит SMS получателю, если `recipient.phone` указан (номер необязателен). Без номера SMS нет, код знает только отправитель.
- **Код видит только отправитель** — в своём представлении заказа: `handoverCode {code, issuedAt, resendAvailableAt, resendsLeft}`. Отправитель может передать его тому, кто получит посылку. В представлениях и WS-кадрах исполнителя кода нет никогда (в схеме `handoverCode: false`); исполнитель видит только состояние `handover {required, issuedAt, smsSentAt?, attemptsLeft, locked, resendsLeft, resendAvailableAt}`.
- Хранение: в БД только хеш кода. Открытый код не хранится нигде (для поля отправителя сервер детерминированно вычисляет его из секрета, `orderId` и номера выдачи). В `evidence-export` кода нет.
- `complete` доставки: `payload {handoverCode, receivedByName?}` (`receivedByName` ≤ 60 символов, необязательно) + загруженное фото `dropoff`. Неверный код → `422 HANDOVER_CODE_INVALID` с `details.attemptsLeft` (финальный ответ: следующая попытка — с новым `clientActionId`). **После 5 неверных попыток на заказ** → `409 HANDOVER_CODE_LOCKED`.
- `POST /v1/orders/{id}/handover-code/resend {clientActionId}` — отправитель (в `picked_up` / `arrived_dropoff`) или исполнитель (только в `arrived_dropoff`). Новый код сразу делает старый недействительным. **Счётчик попыток не сбрасывается**: жёсткий предел — 5 неверных попыток на заказ. Лимит: не чаще раза в 60 с → `429 HANDOVER_CODE_RESEND_LIMIT` + `Retry-After` и `details.limit: "interval"`; после 3 отправок на заказ → `429 HANDOVER_CODE_RESEND_LIMIT` **без** `Retry-After`, `details.limit: "per_order"`. Когда можно снова — `resendAvailableAt` (`null` — нельзя). При `locked` → `409 HANDOVER_CODE_LOCKED`. Новый код приходит отправителю событием `order.updated` с `changes.handoverCode` (как при разблокировке, ниже).
- `POST /v1/ops/orders/{id}/handover-code/unlock {reason, note?}` (`operator`, `supervisor`): новый код (старый недействителен сразу), SMS получателю, если номер есть, `attemptsLeft = 5`, снимает `locked`, `handover.unlockCount` + 1.
  - **Кто видит новый код:** только отправитель (`OrderClientView.handoverCode`) и получатель в SMS. Курьеру — никогда: ни в ответах, ни в WS-кадрах (`OrderExecutorView.handoverCode: false`). В ops-представлении и в ответе разблокировки кода тоже нет.
  - **События после разблокировки (0.3.1).** `order.updated` **без смены `version`** (состояние вручения — информационное изменение, §2.3, `state-machine.json#/versionRule`):
    - **отправитель** — `changes.handoverCode` полным объектом `{code, issuedAt, resendAvailableAt, resendsLeft}` (старый код в приложении сразу заменить), `changes.handover` (`issuedAt`, `smsSentAt`, `attemptsLeft: 5`, `locked: false`, `unlockCount`, `resendsLeft`, `resendAvailableAt`) и `allowedActions` (вернулся `resend_handover_code`). Пример — `examples/ws/server/order-updated-handover-unlocked-sender.json`;
    - **курьер** — только `changes.handover` (те же поля: попытки снова 5, `locked: false`) и `allowedActions`; кода нет никогда. Пример — `examples/ws/server/order-updated-handover-unlocked-courier.json`. Получатель без аккаунта получает только SMS;
    - разблокировка не расходует `resendsLeft`; следующая повторная отправка — не раньше чем через 60 с после разблокировки (`resendAvailableAt`).
  - **Причина обязательна:** `reason` — `HandoverUnlockReason` (`wrong_code_entered`, `code_not_received`, `code_lost`, `other`), `note` — необязательна, при `other` обязательна (`400`, `rule: required`). Запись аудита `handover_unlock` хранит, кто разблокировал (`actorId`, `actorRole`) и почему (`reason`, `note`).
  - **Лимит для `operator`:** настройка сервера `operatorUnlockLimit` (env `OPERATOR_UNLOCK_LIMIT`, **по умолчанию 1**, одинаково на staging и production; меняется только PR в конфигурацию деплоя, в БД и админке не хранится). Считаются **все** разблокировки заказа любой ролью, включая supervisor. `operator` может разблокировать, только пока `unlockCount < operatorUnlockLimit`, то есть при значении 1 — только первую разблокировку заказа; иначе `403 FORBIDDEN` с `details.rule: supervisor_required`. `supervisor` не ограничен. Счётчик `handover.unlockCount` есть в представлениях заказа (в ops — всегда), админка показывает его и прячет кнопку у `operator`. Действующее значение на staging — `GET /v1/test/config` (§4.11).
- **Ни у кого нет кода:** `supervisor` (или `admin`) закрывает заказ через `POST /v1/ops/orders/{id}/transition {toStatus: "completed", reasonCode: "handover_verified_by_operator", reason, expectedVersion}`; заметка `reason` обязательна, запись в аудит `order_transition`.

**Спор (`disputed`).**
- Открыть: отправитель — `POST /v1/orders/{id}/claim {clientActionId, reason, comment?}` (`reason` — `ClaimReason`); оператор или supervisor — `POST /v1/ops/orders/{id}/dispute {reason, note}` (так же — за получателя, у которого нет аккаунта). `expectedVersion` в этих командах нет: сервер сам проверяет статус.
- Когда: из `picked_up`, `arrived_dropoff`, `returning` и `completed`. До `picked_up` (и в прочих статусах) → `409 INVALID_TRANSITION`. После `order.claimDeadlineAt` (= `completedAt + 72 ч`, считает сервер; до завершения — `null`) → `409 CLAIM_WINDOW_CLOSED`.
- В заказе: `dispute {status: open | resolved, reason, openedBy {kind, id}, openedAt, outcome?, resolvedAt?, resolvedBy?}` и `statusBeforeDispute`. `version` растёт и при открытии, и при решении.
- **События:** открытие спора — это смена статуса, поэтому отправитель и курьер получают **`order.status`** (`prevStatus` → `disputed`, `version`+1, `reason` = `ClaimReason`); решение — тоже **`order.status`** (`disputed` → итоговый статус, `version`+1, `reason` = `outcome`, `actor: operator`). `order.updated` для спора не используется (правило — §5.4).
- **`/me/state`:** пока `dispute.status = open`, заказ есть в `activeOrders` и у отправителя, и у курьера — даже если спор открыт после `completed`. После решения с финальным итоговым статусом (`completed`, `returned`) заказ из `activeOrders` уходит (§3).
- **Пока спор открыт, заказ заморожен:** любые действия клиента и исполнителя → `409 ORDER_FROZEN`. Курьер приостановлен: `executor.blockReason: dispute`; выход на линию, приём и действия → `409 EXECUTOR_BLOCKED` с `details.reason: "dispute"`. **WS-соединение остаётся открытым**, снятие блока приходит событием `executor.state`; `4403` — только отзыв сессии, никогда не блок.
- Решить: `POST /v1/ops/orders/{id}/dispute/resolve {outcome, comment}` — только `supervisor` со свежим step-up, оба поля обязательны.

| `outcome` | `statusBeforeDispute = completed` | Спор открыт во время доставки (`picked_up` … `arrived_dropoff`, `returning`) | Блок курьера |
|---|---|---|---|
| `courier_not_at_fault` | → `completed` | → обратно в `statusBeforeDispute`, разморожен | Снимается автоматически |
| `compensated` | → `completed` | → `returned` (финальный статус неудачной доставки) | Не меняется: supervisor сам вызывает `/v1/ops/executors/{id}/block` или `/unblock`. Сумма — **TODO «ждёт Мухаммада №85–86»** |
| `courier_liable` | → `completed` | → `returned` | Остаётся. Снять блок может только `supervisor` (или `admin`) через `/unblock`; обычный `operator` — нет. Депозит и сумма — **TODO №85–86** |

**Пакет доказательств.** `GET /v1/ops/orders/{id}/evidence-export` — только `supervisor` (у `admin` доступа нет), свежий step-up, каждая выдача пишется в аудит (`evidence_export`). Содержит фото (presigned URL, 5 мин), трек заказа, историю статусов и данные курьера (имя и фамилия, телефон, авто, регион прав, статус проверки) и состояние вручения без самого кода. Кода вручения в пакете нет. Интеграции с полицией нет: пакет передаётся по официальному запросу вручную.

### 4.10 Вход персонала и аудит [X]
- `/v1/ops/*` принимает только ops-токены (`aud = ops`); токен клиента или исполнителя → `401 TOKEN_AUDIENCE_MISMATCH`. Ops-токен на эндпоинтах приложений → `401 TOKEN_AUDIENCE_MISMATCH`, кроме `POST /v1/fares/estimate`, `POST /v1/orders`, `GET /v1/orders/{id}` и `GET /v1/support/contact`. Токен приложения не той роли → `403 FORBIDDEN` (§1).
- Вход: `POST /v1/ops/auth/login {login, password}` → `{challengeToken, method: totp, expiresInSec}` → `POST /v1/ops/auth/2fa {challengeToken, totp}` → ops-сессия (`accessToken` TTL 15 мин, `sessionExpiresAt`). Ответ одинаков для неизвестного логина и неверного пароля (`401 INVALID_CREDENTIALS`), 5 неудач → блокировка на 15 мин.
- `POST /v1/ops/auth/renew` продлевает токен; 30 мин простоя или 12 ч от входа завершают сессию. `POST /v1/ops/auth/logout`.
- **Step-up:** эндпоинты с `x-step-up: true` (ops `transition`, `dispute/resolve`, `evidence-export`, `PUT /v1/ops/zones/{id}`) требуют повторной 2FA за последние 10 мин (`POST /v1/ops/auth/step-up {totp}`), иначе `401 OTP_REQUIRED`.
- **Роли** (`OpsRole`, с 0.3.0 один набор): `operator`, `supervisor`, `landmark_editor`, `tariff_admin`, `driver_verifier`, `admin`. `senior_operator` слит в `supervisor` (§4.6). Роли каждой операции — `x-roles` в `openapi.yaml`; не та роль → `403 FORBIDDEN`. `supervisor` — принудительные переходы, решение споров, блокировки и разблокировки исполнителей, повторные разблокировки кода, `evidence-export`, аудит, верификация.
- **Аудит:** `GET /v1/ops/audit?orderId=&actorId=&action=&from=&to=&limit=&cursor=` (только `supervisor`, курсорная пагинация). Действия (`AuditAction`): `handover_unlock`, `order_transition`, `dispute_open`, `dispute_resolve`, `evidence_export`, `executor_block`, `executor_unblock`; с 0.3.0 — `executor_verification`, `executor_card_view` (открытие карточки с полным телефоном), `phone_search` (поиск по номеру в списках), `complaint_status`; с 0.5.0 — `account_deletion_requested`, `account_deletion_cancelled`, `account_deletion_completed`, `account_deletion_expedited` (§4.14). Какие операции пишут аудит — расширение `x-audit` в `openapi.yaml`. Запись неизменяема: `{id, at, actorId?, actorRole, action, orderId?, executorId?, complaintId?, deletionRequestId?, reason?, note?}` (`reason` — код причины, например `HandoverUnlockReason`).
- `POST /v1/ops/executors/{id}/block {reason, note, orderId?}` и `.../unblock {note}` (`supervisor`, `admin`; `operator` → `403`) → `{executor}`. Исполнитель получает `executor.state`, соединение не закрывается.

### 4.11 Тестовые хуки (только staging) [Sara]
`/v1/test/*` существует только в staging-сборке (флаг сборки + закрыто на уровне сети), авторизация — заголовок `X-Test-Key`.
- `POST /v1/test/clock {offsetSec}` — сдвиг серверных часов: таймауты поиска и предложений, TTL ключей идемпотентности, квоты, токены, окна связи и претензий. Все серверные дедлайны (`claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil`, `resendAvailableAt`) и `serverTime` считаются по сдвинутым часам. `0` — сброс.
- `POST /v1/test/faults {method, path, status, delayMs?, count}` — следующие `count` совпавших запросов получат `status` и/или задержку.
- `GET /v1/test/outbox?userId=` — отправленные push и SMS. **Код вручения в `text` маскируется целиком** (4 цифры → `****`, описано в `schemas/test.json` `TestOutboxItem`); тест берёт код из представления отправителя (`handoverCode.code`). OTP входа тестовых номеров не маскируется.
- `GET /v1/test/config` — действующие настройки сервера, только чтение: `{operatorUnlockLimit, timeoutsSec?, accountDeletion?}` (`TestConfig`; `accountDeletion {graceSec, reminderBeforePurgeSec, purgeSweepIntervalSec, anonymisedRetentionDays}` — с 0.5.0, §4.14; ключи `timeoutsSec` — как в `state-machine.json#/timeoutsSec`). Значения из конфигурации деплоя (env), одинаковые на staging и production; новые настройки добавляются необязательными полями. В production эндпоинта нет, как и остальных `/v1/test/*`.
- `POST /v1/test/deps` — включить или выключить Nominatim и OSRM. `POST /v1/test/reset` — сбросить тестовые данные, часы, сбои и зависимости.

### 4.12 Поддержка
`GET /v1/support/contact?orderId=` — любая авторизованная роль (клиент, исполнитель, персонал).
```json
{
  "channels": [
    { "kind": "phone", "value": "+998712000000", "label": { "uz": "Qo'llab-quvvatlash xizmati", "ru": "Служба поддержки" }, "hours": "08:00–22:00" },
    { "kind": "telegram", "value": "https://t.me/zoomer_support", "label": { "uz": "Telegram orqali yozing", "ru": "Написать в Telegram" } },
    { "kind": "in_app_chat", "value": "support", "label": { "uz": "Ilovadagi chat", "ru": "Чат в приложении" }, "hours": "24/7" }
  ],
  "updatedAt": "2026-10-03T12:00:00.000Z"
}
```
- `kind` — enum `SupportChannelKind`: `phone | telegram | in_app_chat`; `label` — uz/ru; `hours` — необязательный свободный текст (время Asia/Tashkent).
- **Какие каналы реально есть — TODO «ждёт Мухаммада».** Пример иллюстративный.
- `orderId` необязателен и зарезервирован, чтобы позже приложить контекст заказа к обращению; сейчас ответ от него не зависит. Доступ проверяется как у `GET /v1/orders/{id}` (чужой или несуществующий → `404`).
- Кэшируемо: `ETag` + `Cache-Control: private, max-age=3600`; повтор с `If-None-Match` → `304`.

---

### 4.13 Межгород-попутчики (с 0.4.0-draft) [решение Мухаммада 22.10.2026]
Схемы — `contract/schemas/intercity.json`, машины — `contract/state-machine.json#/intercity`.
- **Где есть торг.** Только здесь (`ServiceType.intercity`, `PricingStrategy.bargaining`). Обычное такси и доставка — фиксированная цена по квоте, как раньше; межгород-такси «за машину» (`RouteKind.intercity`, `fixed_route`) остаётся без изменений.
- **Два пути, один итог.** (A) Пассажир публикует запрос `IntercityRequest` (откуда, куда, окно отправления, места, `proposedPricePerSeat` в коридоре маршрута, иначе `422 PRICE_OUT_OF_RANGE`). Водители (`approved`; межгород — не режим смены, `/v1/executor/mode` не участвует) видят его в ленте и делают ставки `Bid` (своя цена за место, время, можно указать свою поездку `tripId`). **Ставки видит только автор запроса** (и персонал); водитель видит только свою (`myBid`). Пассажир выбирает ставку → атомарно создаётся бронь `SeatBooking` (`origin: bid`, `confirmed`) на поездке ставки или новой `private`-поездке; остальные ставки `void`. Водитель уже не может принять пассажира → `409 BID_NOT_AVAILABLE`. (B) Водитель публикует `Trip` с ценой за место; пассажир бронирует места по этой цене (`409 SEATS_NOT_AVAILABLE`, если мест нет), подтверждение `manual` или `auto`.
- **Лимиты ставок** (черновик): 1 активная ставка водителя на запрос, 3 всего, 10 активных у водителя → `409 BID_LIMIT_REACHED`; TTL ставки 30 мин; запрос живёт до `min(окно − 30 мин, 24 ч)`.
- **Согласие с правилами.** Водитель, который регулярно возит пассажиров ради дохода, обязан сам получить лицензию — это пункт правил `rideshare_driver`. Согласие не привязано к поездке: `firstTripId` заполняет сервер при первой публикации после принятия. Ставка и публикация поездки без принятой текущей версии → `409 POLICY_CONSENT_REQUIRED` (`details.policyKind`, `details.policyVersion`). Текст — `GET /v1/executor/policies/rideshare-driver`, принятие — `POST …/accept {clientActionId, version, agree: true}`. Сервер хранит `executorId`, версию, `acceptedAt`, `firstTripId`, IP, `deviceId`, `appVersion` и пишет аудит `policy_consent`. Экран с галочкой — Ella.
- **Включение.** Без блокирующего флага: услуга включается по регионам обычной настройкой (`GET /v1/services`); вне региона — `422 OUT_OF_SERVICE_AREA`. Юридический риск «маршрутной перевозки» принят Мухаммадом.
- **WS** (все с `seq`): автору — `intercity.bid`, `intercity.bid.removed`; водителям — `intercity.request.new`, `intercity.request.closed`, `intercity.bid.status`; поездка — `trip.updated`; бронь — `booking.status` (`version`+1). Телефоны в брони не передаются; цены чужих ставок — ни в WS, ни в push.

- **Городские предложения во время поездки (0.4.1).** Пока у водителя поездка `departed` или с `departureAt − 30 мин` [ДОП], сервер не шлёт ему предложения taxi/delivery.
- **Поиск поездок (0.4.1).** `GET /v1/trips?from=|fromZoneId=&to=|toZoneId=&date=&seats=&limit=&cursor=` — с каждой стороны ровно одно, сортировка по `departureAt` по возрастанию.
- **Офлайн-действия брони (0.4.1).** `board`/`no_show` несут `at` (часы устройства с поправкой на смещение) в `[−24 ч; +2 мин]`, иначе `422 ACTION_TIME_OUT_OF_RANGE`; ранний `no_show` → `409 NO_SHOW_TOO_EARLY`; посадка по отменённой пассажиром брони → `409 BOOKING_NOT_ACTIVE` (бронь остаётся `cancelled`, аудит). `/v1/me/state.intercity` — id активных поездок, броней и запросов.

- **0.4.2 (ревью Sara).** Чужие ставки: токен исполнителя на эндпоинтах автора → `403 FORBIDDEN` (§1), чужой клиент → `404`. `trip.updated.changes` — закрытая схема `TripChanges` (статус, время, места, цена, сводка маршрута). Лента и `intercity.request.new` до `matched` — только зоны и расстояние с шагом 0,5 км, без числа чужих ставок; точная точка — выбранному водителю в `SeatBooking.pickup` (Q-85, черновик, ждёт X). Лимиты частоты: ставки 10/мин, запросы 5/10 мин, брони 10/10 мин, поиск 60/мин, публикация 10/сутки [ДОП]. Проигравший в гонке выбора ставки → `409 BID_NOT_AVAILABLE` (Q-77); `requested` держит места до `T_booking_confirm` (Q-79); все окна включительны (Q-81). Переходы с `actor: operator` в межгороде — `phase: 0.5`. Действующие лимиты — `GET /v1/test/config.rateLimits` (staging; `operationId →` массив всех правил `{limit, windowSec | null, scope, kind}`); лимиты на пользователя применяет API, Caddy — только грубый per-IP флуд-лимит, намного выше (NAT операторов).

### 4.14 Удаление аккаунта (с 0.5.0-draft) [требования Google Play и App Store]
Схемы — `contract/schemas/account.json`, машина — `contract/state-machine.json#/accountDeletion`, ТЗ для backend — `tz-backend-superapp.md`, раздел «Удаление аккаунта». Магазины требуют: удаление можно начать **в приложении** и **с публичной веб-страницы без приложения** (ссылка в карточке Google Play); удаление — реальное, а не выход из аккаунта.

**Эндпоинты**
| Метод и путь | `operationId` | Кто | Что делает |
|---|---|---|---|
| `POST /v1/me/deletion/otp` | `requestDeletionOtp` | клиент, исполнитель | Шлёт SMS-код на номер из токена (свежее подтверждение владения номером). Ответ — `OtpRequestResult`. Код одноразовый и годится только для удаления |
| `POST /v1/me/deletion` | `requestAccountDeletion` | клиент, исполнитель | `{otp: {requestId, code}, reason?, comment?}` + `Idempotency-Key` → `201 {deletion}` (статус `scheduled`) |
| `GET /v1/me/deletion` | `getAccountDeletion` | клиент, исполнитель | `{deletion: DeletionRequestView \| null, blockers[]}`: статус и предпросмотр блокеров. Экран «Удалить аккаунт» показывает блокеры до ввода кода |
| `DELETE /v1/me/deletion` | `cancelAccountDeletion` | клиент, исполнитель | Отмена в льготный период → `204`. Нет запроса или идёт очистка → `409 DELETION_NOT_PENDING` |
| `POST /v1/public/deletion-requests` | `startPublicDeletionRequest` | без токена | Страница `https://driveuz.uz/account/delete`, шаг 1: `{phone, captchaToken, captchaProvider?}` → `OtpRequestResult` (одинаковый ответ для любого номера; CAPTCHA обязательна) |
| `POST /v1/public/deletion-requests/{requestId}/confirm` | `confirmPublicDeletionRequest` | без токена | Шаг 2: `{phone, code, reason?}` + `Idempotency-Key` → `201 {status: scheduled, scheduledPurgeAt}` |
| `GET /v1/ops/deletion-requests` | `opsListDeletionRequests` | supervisor, admin | Очередь запросов; фильтры `status`, `source`, `hasBlockers`, `requestedFrom/To` |
| `GET /v1/ops/deletion-requests/{id}` | `opsGetDeletionRequest` | supervisor, admin | Карточка с `timeline` и блокерами |
| `POST /v1/ops/deletion-requests/{id}/expedite` | `opsExpediteDeletionRequest` | supervisor, admin | Досрочная очистка по юридическому запросу `{legalRequestRef, note?}`; step-up, аудит; только из `scheduled`, блокеры не снимает [ДОП] |
| `POST /v1/ops/deletion-requests/{id}/cancel` | `opsCancelDeletionRequest` | supervisor, admin | **Решено S.I.A 05.12.2026.** Отмена только по просьбе пользователя после проверки личности `{verificationMethod, note}` (оба обязательны); step-up, аудит `account_deletion_cancelled_by_support` |

**Жизненный цикл.** `scheduled` (льготный период 30 суток, решение S.I.A 05.12.2026, `graceSec`) → `purging` → `completed`; `scheduled | on_hold` → `cancelled` (отмена пользователем или поддержкой по его просьбе после проверки личности); сразу `on_hold`, если запрос принят при открытом расследовании мошенничества (`fraud_hold`); `scheduled` → `on_hold` → `purging`, если к `scheduledPurgeAt` появились другие блокеры (например, контрагент открыл спор по уже завершённому заказу); `on_hold` → `scheduled`, если блокеры сняты до конца льготного периода. Очистку запускает задание pg-boss (проход раз в `purgeSweepIntervalSec`, на production 1 час). Перед очисткой блокеры проверяются повторно.
- **Порядок проверок `POST /v1/me/deletion`:** `401` → `403` → `400` → `409 DELETION_ALREADY_REQUESTED` → `409 DELETION_BLOCKED_*` (блокеры раньше кода, чтобы не сжигать одноразовый код; SMS уже ушло на шаге otp) → код (`400 OTP_INVALID` / `OTP_EXPIRED`, `429 OTP_ATTEMPTS_EXCEEDED`) → повторная проверка блокеров в той же транзакции. Код: HMAC, константное сравнение; 5 попыток на `requestId`; 10 неверных / 15 мин на номер (цель `deletion_app`) → lockout 1 ч / 6 ч / 24 ч.
- **Деактивация на льготный период.** Все сессии, кроме текущей, отзываются (WS `4403`); исполнитель принудительно уходит с линии (`executor.state`, `reason: account_deletion_pending`) и не получает предложений; новых заказов нет. Текущая и новые сессии (вход по OTP разрешён) ограничены: разрешены `GET /v1/me`, `GET /v1/me/state`, `GET`/`POST`/`DELETE /v1/me/deletion`, refresh, logout, `GET /v1/support/contact` и WS; на остальное — `403 ACCOUNT_DELETION_PENDING` с `details.deletion`. После отмены ограничение снимается сразу, отозванные сессии не возвращаются. Данные на этом этапе **не удаляются**.
- **Блокеры (все — `409`, список всех — в `details.blockers`).** Один код по приоритету «активное › спор › долг › партнёр», остальные видны в списке:
  - `DELETION_BLOCKED_ACTIVE_ORDER` — нефинальный заказ любого типа (включая предзаказ), активная поездка или бронь, запрос межгорода с принятой ставкой (`active_order`, `active_trip`, `active_booking`);
  - `DELETION_BLOCKED_DISPUTE` — открытый спор (`open_dispute`: заказ в `disputed` или `dispute.status = open`);
  - `DELETION_BLOCKED_DEBT` — исполнитель должен платформе любую сумму > 0 (`unpaid_debt`; решение S.I.A 05.12.2026);
  - `DELETION_BLOCKED_PENDING_PAYOUT` — платформа должна исполнителю невыплаченную сумму или выплата в `draft`/`approved` (`pending_payout`): сначала выплатить, потом удалять (решение S.I.A 05.12.2026);
  - `DELETION_BLOCKED_PARTNER_OWNER` — пользователь единственный владелец активного партнёра (`partner_owner`).
  Открытая жалоба удаление не блокирует (жалоба — не спор, §4.6; решено S.I.A 05.12.2026).
  **Мошенничество (решение S.I.A 05.12.2026).** Заблокированный за мошенничество аккаунт запрос подать может: `201`, статус сразу `on_hold`, в `blockers` — `fraud_hold`. Очистка и `expedite` ждут закрытия расследования (`409 DELETION_BLOCKED_FRAUD_HOLD`). `verifyOtp` выдаёт ограниченную сессию, а не `403 ACCOUNT_BLOCKED`. Данные, нужные для дела, удерживаются до закрытия расследования (`state-machine.json#/accountDeletion/dataHandling/retainedUntilInvestigationCloses`).
- **Исполнители и партнёры.** Запрос удаляет **аккаунт пользователя** (роли клиента и исполнителя вместе). Документы исполнителя и фото автомобиля удаляются при очистке; если юрист потребует архив по сроку хранения — они уходят в зашифрованный архив с ограниченным доступом до конца срока [ДОП, вопрос Q-22 ТЗ superapp]. **Организация-партнёр** этим запросом не удаляется: удаление организации — процедура ops (деактивация точек, снятие каталога с витрины, закрытие расчётов и выплат, обезличивание записей); пока пользователь — единственный владелец активного партнёра, он получает `DELETION_BLOCKED_PARTNER_OWNER`, пока владельцем не назначен другой сотрудник или организация не закрыта.
- **Что делает очистка** (подробно — `state-machine.json#/accountDeletion/dataHandling`): **удаляются** имя, телефон, аватар, сохранённые места и адреса, push-токены, сессии, Telegram-привязка, документы и фото, треки местоположения, чаты и фото заказов, введённые пользователем данные получателей; **обезличиваются и хранятся** заказы, поездки, брони, платежи, возвраты, чеки, ledger и выплаты — `userId` заменяется tombstone-идентификатором (один на удалённого пользователя), телефон заменяется keyed hash (HMAC-SHA-256 с серверным ключом) или удаляется [ДОП], адреса — координаты округляются до 2 знаков, текст адреса удаляется; **хранятся** согласия `policy_consent` (версия, `acceptedAt`, хеши IP и `deviceId`) как доказательство, автор — tombstone. Срок хранения обезличенных финансовых записей и согласий — 5 лет [ДОП, подтвердить у юриста], затем второе задание удаляет их окончательно. Для контрагентов форма ответов не меняется: `id` — tombstone, `firstName` — локализованная подпись «Удалённый пользователь» / «O‘chirilgan foydalanuvchi», `avatarUrl` нет.
- **Аудит:** `account_deletion_requested` (в `reason` — код `DeletionReason`), `account_deletion_cancelled`, `account_deletion_completed` (актор `system`, идентификатор уже tombstone), `account_deletion_expedited`. Телефон в записях не хранится.

**Веб-страница `https://driveuz.uz/account/delete`** (публичная, без входа в приложение). Решение S.I.A 05.12.2026: статическая страница с формой на `driveuz.uz`, деплой на Vercel, хостинг позже ведёт Viki (DevOps). Отмена с сайта не предусмотрена — только в приложении или через поддержку. Страница показывает, что и когда удаляется, что хранится по закону, затем: ввод номера и CAPTCHA → `POST /v1/public/deletion-requests` `{phone, captchaToken, captchaProvider?}` → ввод кода → `POST …/{requestId}/confirm` с `Idempotency-Key` → «Запрос принят, очистка не раньше `scheduledPurgeAt`; чтобы отменить, войдите в приложение по SMS-коду до этой даты». CAPTCHA обязательна (MUST, ревью X 05.12.2026): Cloudflare Turnstile, запасной — hCaptcha; нет токена → `400 VALIDATION_FAILED`, неверен/истёк → `400 CAPTCHA_INVALID`. Если сервис CAPTCHA недоступен, страницу не выключаем: proof-of-work или `perIp` 5/10 мин, без открытого режима. Правила: CORS только для `https://driveuz.uz`; `X-Device-Id` — анонимный UUID браузера (необязателен и не считается защитой). Ответ шага 1 одинаков для любого номера (тело, статус и время: паддинг не ниже ~300 мс / p95 пути с SMS, один генератор UUID); SMS уходит только существующему аккаунту, «нейтральная» SMS не шлётся; «пустой» `requestId` хранится с TTL 3 мин. `requestId` привязан к номеру: другой `phone` на confirm, неизвестный или пустой id → `400 OTP_INVALID` (не `404`); истёкший id → `400 OTP_EXPIRED`. На публичном confirm `409 DELETION_BLOCKED_*` (виды и количество без идентификаторов) допускается только после верного кода. Отмена — только из приложения (вход по OTP даёт ограниченную сессию) или через поддержку после проверки личности.

**Лимиты** (формат `x-rate-limit` и `TestConfig.rateLimits`; окна скользящие, «в сутки» = 86400 с; действующие значения — `GET /v1/test/config`; ревью X 05.12.2026):
| Операция | Лимиты |
|---|---|
| `requestOtp` / `requestDeletionOtp` / `startPublicDeletionRequest` | общий `sharedOtpSms` 10/86400s на номер (только реально отправленные SMS) |
| `requestDeletionOtp` | ещё `perPhone` 3/15min, `perUser` 5/86400s, `perDevice` 5/15min, `perIp` 300/10min (NAT); `resendAfterSec` 60 → 120 → 240 → 900 с |
| `requestAccountDeletion` | `perUser`/`perPhone`/`perDevice` 10/86400s, `perRequestId` 5 попыток, `perPhone` 10 неверных / 15min (attempts, цель `deletion_app`), `perIp` 300/10min |
| `startPublicDeletionRequest` | ещё `perPhone` 3/15min и 5/86400s (потолок формы, 5 из 10), `perDevice` 5/86400s (не защита), `perIp` 30/10min, `perSubnet` 60/10min (/24 IPv4, /48 IPv6); CAPTCHA MUST |
| `confirmPublicDeletionRequest` | `perRequestId` 5 попыток, `perPhone` 10 неверных / 15min (цель `deletion_web`), `perIp` 60/10min, `perDevice` вторичный |
| `getAccountDeletion` / `cancelAccountDeletion` | `perUser` 30/min / 10/15min |
| `opsExpediteDeletionRequest`, `opsCancelDeletionRequest` | `perStaff` 10/min; списки и карточка — 60/min |
Для входа в приложении `perIp` 300/10 мин оставлен из‑за NAT; на публичной форме так нельзя. Глобальный бюджет OTP-SMS — `TestConfig.smsBudget.otpDaily` = 5000 / 86400 с (пилот Янгиер/Хаваст, правится `.env` через PR): алерт 80%, отсечка 100% в порядке `startPublicDeletionRequest` → `requestDeletionOtp` → `requestOtp`. Lockout — `TestConfig.otpLockout`: 10 неверных / 15 мин на номер по цели (`login` / `deletion_app` / `deletion_web` не глушат друг друга) → 1 ч, 6 ч, 24 ч; 429 + `Retry-After` + `retryAfterSec`. Новый код инвалидирует предыдущий той же цели.

**Уведомления:** push, WS `account.deletion` (с `seq`) и SMS на номер — при запросе (`event: requested`; SMS обязательна, защита от угона номера и единственный канал для запроса с сайта), за 3 суток до очистки (решение S.I.A 05.12.2026; `reminder`; при коротком `graceSec` на staging — в середине периода), при отсрочке из-за блокеров (`on_hold` — push+WS) и при отмене (`cancelled` — push+WS и **обязательная SMS** «запрос на удаление отменён», в том числе когда отменяет поддержка; ревью X 05.12.2026). При завершении очистки — закрытие всех WS-соединений кодом `4403`, SMS «аккаунт удалён» без токенов. Push-токены в льготный период хранятся только для этих уведомлений.

**Тесты (QA).** `GET /v1/test/config` → `accountDeletion {…}`, `smsBudget`, `otpLockout`, `otpResendBackoffSec` и `rateLimits` (включая `sharedOtpSms` и `perSubnet`); на staging льготный период укорочен конфигурацией деплоя (например, 600 с) либо сдвигается `POST /v1/test/clock {offsetSec ≥ graceSec}` (сброс — `DELETE /v1/test/clock`): задание очистки читает часы приложения и сработает на ближайшем проходе. OTP тестовых номеров виден в `GET /v1/test/outbox` как у входа.

**Ops.** Список и карточка видят `supervisor` и `admin` (телефон — только `MaskedPhone`). Обойти льготный период нельзя, кроме досрочной очистки по юридическому запросу (`POST …/expedite`, step-up, номер запроса обязателен) [ДОП]; блокеры она не снимает, в том числе `fraud_hold`. Блокеры закрывают расчёты и споры обычными ops-процедурами (`opsResolveDispute`, леджер и выплаты — ТЗ superapp). Отмена поддержкой — `POST …/cancel` (step-up, `verificationMethod` + `note`, только по просьбе пользователя после проверки личности, аудит `account_deletion_cancelled_by_support`).

## 5. WebSocket
Машиночитаемая версия — `contract/asyncapi.yaml` (AsyncAPI 3.0), сценарии для тестов — `contract/examples/ws/scenarios.json`.

### 5.1 Транспорт и подключение
- **Чистый WebSocket (RFC 6455)** через `@nestjs/platform-ws`, без Socket.IO — **решено** (v0.2.1, бывший открытый вопрос 11). Причины: свой конверт с `seq` и ack всё равно нужен, у Socket.IO свой протокол поверх WS, а k6 и симулятор Sara проще писать на чистом WS. На старте одно приложение, fan-out событий внутри процесса; со вторым инстансом — PostgreSQL `LISTEN/NOTIFY` (или Redis).
- Подключение к `wss://api.driveuz.uz/v1/ws`. **Первый кадр клиента — `auth {accessToken, deviceId, appVersion}`, его нужно прислать за 10 с.** Токен не передаём в query string, чтобы он не попадал в логи прокси.
- **До `auth` любой другой кадр (включая `ping`) → закрытие `4401`.** Нет `auth` за 10 с, неверный или истёкший токен → тоже `4401`.
- Сервер отвечает `hello` (`corrId` = `id` кадра `auth`): `{userId, role, serverTime, lastSeq, heartbeatSec: 20, authTimeoutSec: 10, idleTimeoutSec: 60, location: {activeIntervalSec: 4, idleIntervalSec: 12}}`.
- На одно устройство одно соединение. Новое соединение с тем же `deviceId` закрывает старое с кодом `4409`.
- **Подписки клиент не выбирает.** Сервер сам решает, какие события кому положены: участникам их заказов и исполнителю его предложений. Подписаться на произвольный `orderId` нельзя (`subscribe` → `error COMMAND_NOT_SUPPORTED_OVER_WS`).

### 5.2 Heartbeat и время
- Клиент шлёт `ping` каждые 20 с, сервер отвечает `pong {serverTime}` (`corrId` = `id` ping). Нет `pong` за 10 с — клиент рвёт соединение и переподключается. **60 с без кадров от клиента → сервер закрывает с `4408`** (переподключаться сразу).
- **Время сервера.** `serverTime` приходит в `hello`, в `pong` и в `GET /v1/me/state`; любой HTTP-ответ несёт заголовок `Date`. Клиент хранит `serverOffset = serverTime − локальное время` и с этой поправкой показывает все таймеры. **Дедлайны считает только сервер** и присылает готовыми полями: `order.offer.expiresAt`, `claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil`, `handoverCode.resendAvailableAt`, `expiresAt` прокси-номера. Клиент не вычисляет окна по своим часам: на дешёвых телефонах часы часто сбиты. Поле `at` действий тоже ставится с поправкой (§2.2).
- Срок токена: за 60 с до истечения сервер шлёт `auth.expiring {expiresAt}`. Клиент обновляет токен через REST и отправляет `auth {accessToken}` в то же соединение; сервер подтверждает `ack` с `corrId` = `id` этого кадра. `auth` с токеном другого пользователя → `4401`. Если токен всё же истёк — `auth.expired` и закрытие `4401`.

### 5.3 Конверт
```json
{ "v": 1, "type": "order.status", "id": "0192...", "seq": 1043, "ts": "2026-10-03T13:41:10.250Z", "corrId": "c8a1...", "payload": { } }
```
| Поле | Смысл |
|---|---|
| `v` | Версия конверта, сейчас `1`. Другая → `error UNSUPPORTED_VERSION` и закрытие `4400` |
| `type` | Тип события, `домен.действие` |
| `id` | UUID кадра (для логов, трейсинга и `corrId` ответа) |
| `seq` | **Есть у всех событий, адресованных пользователю** (`order.status`, `order.updated`, `order.message`, `order.offer`, `order.offer.revoked`, `executor.state`, `notice`): один монотонный поток на пользователя (общий для его устройств), начинается с `1`. Нет у служебных кадров (`hello`, `ack`, `error`, `pong`, `auth.*`, `sync.required`) и у `driver.location` |
| `ts` | Серверное время отправки |
| `corrId` | Связь с причиной: `clientActionId` действия или `id` клиентского кадра, на который пришёл ответ |
| `payload` | Данные события |

Клиентские кадры закрыты (`additionalProperties: false`), как и REST-тела.

### 5.4 Сервер → клиент

> **Правило событий заказа (единственное место, где оно сформулировано; остальные разделы и `asyncapi.yaml` ссылаются сюда).**
> 1. **Каждая смена статуса** — любой переход из `contract/state-machine.json`, включая открытие спора (→ `disputed`) **и** его решение (`disputed` → итоговый статус) — приходит как **`order.status`** с `version`+1. Получатели — все участники заказа (клиент и назначенный исполнитель), каждый со своим представлением `order`.
> 2. **`order.updated`** — только изменения **без** смены статуса (цена, ETA, данные авто, опции, оплата, фото, состояние вручения и новый код, `callState`/`chatState`, своя жалоба `myComplaint`). `changes` никогда не содержит `status`, `prevStatus`, `statusChangedAt` (в схеме это запрещено). `version` растёт только для изменений из §2.3 (цена, опции, оплата, назначение исполнителя), для информационных остаётся прежней.
> 3. Одно действие — одно событие о статусе: сопутствующие поля (например, `dispute`, `statusBeforeDispute`, `allowedActions`) приходят внутри `order.status.order`, отдельного `order.updated` за ним нет.

> **Правило применения событий заказа на клиенте (единственное место; `asyncapi.yaml` — сообщения `order.status` и `order.updated` — и `contract/README.md` ссылаются сюда).**
> 1. **Дубли** распознаются **только по `seq`** потока пользователя (`seq ≤ lastSeq` — выбросить), **никогда по `version`**.
> 2. **`version` события < локальной `order.version`** — событие устарело, выбросить.
> 3. **`version` равна локальной** — применить как патч полей. Это обычный случай для `order.updated` (ETA, позиция, истечение окна `callState`/`chatState`): такие изменения `version` не повышают, и их **нужно применять всегда**.
> 4. **`version` больше локальной** (с 0.3.0, N-10):
>    - `order.status` несёт полный снимок `order` — заменить локальный заказ целиком;
>    - `order.updated` с `version` = локальной **+ 1** — применить патч и сохранить новую `version`. Это законный случай: цена, опции, оплата (в том числе `cash_received`), назначение исполнителя (§2.3) повышают `version` без смены статуса;
>    - `order.updated` с `version` ≥ локальной **+ 2** — применить патч **и** перезапросить `GET /v1/orders/{id}`: пропущено хотя бы одно событие;
>    - разрыв `seq` — по-прежнему всегда `GET /v1/me/state` (§5.6).
> 5. **Назначение `version`** — только `expectedVersion` в командах (§2.3). Для дедупликации и порядка событий служит `seq`.
> 6. **Как применять патч `changes` (`order.updated`).** Поля, которых нет в `changes`, не меняются. Вложенные объекты сливаются рекурсивно (`changes.driver: {etaSec}` меняет только `driver.etaSec`). **Массивы заменяются целиком**: `photos`, `allowedActions` и любой другой массив всегда приходят полным актуальным списком, а не добавкой. Значение `null` записывает `null` (например, `chatClosesAt: null`), поле не удаляется. Это JSON Merge Patch (RFC 7386), кроме трактовки `null`.

> **Применение событий без `version`.** Дубли кадров у всех событий с `seq` отсекаются по `seq` (п. 1 выше).
> - **`order.message`** — вставка в чат заказа по ключу `message.id` (upsert): то же сообщение из ответа `201` на `POST /messages` и из WS не задваивается. Порядок в списке — по `message.createdAt`.
> - **`executor.state`** — заменяет состояние исполнителя целиком (`online`, `mode`, `allowedModes`, `blockReason`); `verificationStatus` и `verificationReason` приходят только при `reason: verification_changed`, в остальных кадрах сохраняются прежние значения; из двух кадров действует тот, у кого больше `seq`.
> - **`driver.location`** (без `seq` и `version`) — по каждому `orderId` хранится последний `ts`; точка с `ts ≤` последнего отбрасывается. После перехода заказа в финальный статус точки этого заказа игнорируются.
> - **`notice`** — показ по `noticeId`, повторный `noticeId` не показывается.

| `type` | seq | Кому | payload (кратко) |
|---|---|---|---|
| `hello` | — | все | см. §5.1 |
| `order.status` | да | участники | **Любая смена статуса**, включая `→ disputed` и решение спора. `{orderId, status, prevStatus, version, at, actor: client\|executor\|operator\|system, reason?, order}`. `order` — представление для получателя кадра (как в `/me/state`); `reason` — причина отмены, `ClaimReason` или `DisputeOutcome` |
| `order.updated` | да | участники | **Только** изменение без смены статуса: цена, ETA, данные авто, опции, оплата, фото, вручение, `callState`/`chatState` (истечение окна связи). `{orderId, version, changes}`; при информационных изменениях `version` не меняется. С 0.3.1: новый код вручения (resend, unlock) — `changes.handoverCode` полным объектом, только отправителю, курьеру — `changes.handover` и `allowedActions` (§4.9); своя жалоба — `changes.myComplaint`, только автору (§4.6) |
| `order.message` | да | участники | `{orderId, message}` — новое сообщение чата (§4.8) |
| `driver.location` | нет | клиент заказа (`assigned`…`completed`) | `{orderId, lat, lng, hdg, spd, ts, etaSec?}`. Не чаще раза в 3 с, координаты округлены до 5 знаков |
| `order.offer` | да | исполнитель | `{offerId, orderId, type, source, pickup: {location, landmark}, dropoffZone, distanceToPickupM, routeDistanceM, price, paymentMethod, cashChangeFrom?, scheduledAt?, expiresAt, ttlSec}`. `cashChangeFrom` (с 0.3.0) — сдача с N, §4.4. `ttlSec` — 15 с при автоподборе, 30 с при ручном предложении оператора (значения из настроек, §6.4); таймер — только по `expiresAt` |
| `order.offer.revoked` | да | исполнитель | `{offerId, reason: expired\|taken\|cancelled}` |
| `executor.state` | да | исполнитель | Принудительное изменение `{online, mode, allowedModes, reason, blockReason?}`; `reason`: `operator_offline`, `blocked`, `dispute`, `unblocked`, `modes_changed`, `stale_timeout`, `session_revoked`, `account_deletion_pending` (с 0.5.0), `verification_changed` (с 0.3.0, с полем `verificationStatus`; с 0.3.1 обязательны `verificationStatus` и `verificationReason` — код или `null`, никогда `fraud_suspected`, §4.6) |
| `notice` | да | все | `{noticeId, kind: system\|operator, text, orderId?}` |
| `account.deletion` | да | все | **0.5.** `{event: requested\|reminder\|on_hold\|cancelled, deletion}` — состояние запроса на удаление аккаунта (§4.14); при завершении очистки кадра нет, все соединения закрываются `4403` |
| `sync.required` | — | все | `{reason: server_restart\|events_dropped\|state_changed_offline\|other}`. Клиент обязан вызвать `/me/state` |
| `ack`, `error`, `pong`, `auth.expiring`, `auth.expired` | — | все | Служебные: `ack {ok, received?}` и `pong {serverTime}` несут `corrId`; `error {code, message, refType?, refId?}`; `auth.expiring {expiresAt}` |

**Код вручения никогда не попадает в кадры исполнителя.** Отправитель видит его в своём представлении `order` (в `order.status` / `order.updated` для него); новый код после повторной отправки или разблокировки — `order.updated` с `changes.handoverCode` (§4.9).

**Ошибки после `auth`** — кадр `error`, соединение остаётся открытым (`x-ws-errors`):
| `code` | Когда |
|---|---|
| `BAD_FRAME` | Невалидный JSON или кадр не проходит схему (в т.ч. лишние поля, `ack` вперёд потока) |
| `UNKNOWN_TYPE` | Неизвестный `type` |
| `COMMAND_NOT_SUPPORTED_OVER_WS` | Команда по WS (`order.create`, `order.action`, `offer.accept`, `executor.online`, `subscribe`, `chat.send` и т. п.) — используйте REST |
| `UNSUPPORTED_VERSION` | `v ≠ 1`: кадр `error`, затем закрытие `4400` |

Больше 10 кадров `error` за минуту → закрытие `4400`.

### 5.5 Клиент → сервер
| `type` | payload | Ответ |
|---|---|---|
| `auth` | `{accessToken, deviceId, appVersion}` | `hello` (первый) / `ack` (обновление) или закрытие `4401` / `4426` |
| `ping` | `{}` | `pong` |
| `ack` | `{upToSeq}` (кумулятивно, не больше последнего отправленного `seq`) | — |
| `driver.location` | `{points: [{lat, lng, acc, spd, hdg, ts, mocked?}]}` (1–20 точек) | `ack {corrId}` раз в ~30 с или по запросу |

- **Все команды, меняющие состояние (accept, статусы, отмена, online, чат, звонок, фото), идут только через REST.** У них один путь для идемпотентности, ошибок и офлайн-очереди. WS — только доставка событий, ack, ping и поток координат.
- **Частота координат:** с активным заказом каждые 3–5 с (по умолчанию 4). На линии без заказа раз в 10–15 с или каждые 20–30 м. В офлайне не отправляем. Интервалы приходят в `hello`, сервер может их менять.
- Если буфер точек больше 20 штук или старше 60 с (после обрыва), он уходит через `POST /v1/executor/locations` пачками, а не через WS.
- По `ack` сервер видит, дошло ли предложение. Если `order.offer` не подтверждён за 3 с или у исполнителя нет живого соединения, дублируем предложение high-priority push. TTL предложения при этом не продлеваем.

### 5.6 Пропуски, переподключение, фон
- **Обнаружение пропуска:** клиент хранит `lastSeq`. Пришло событие с `seq > lastSeq + 1` — что-то пропущено, нужен `GET /v1/me/state`. Событие с `seq ≤ lastSeq` выбрасывается. Как применять событие заказа по `version` — правило применения в §5.4.
- **Сервер не переигрывает пропущенные события.** После любого переподключения клиент ресинхронизируется через REST (§3). Повтор из буфера (`resume {lastSeq}`) можно добавить позже, не меняя конверт.
- **Backoff:** 1 → 2 → 4 → 8 → 16 → 30 с (потолок), full jitter. Сброс после 60 с стабильного соединения. Мгновенная попытка при смене сети (NetInfo) и при выходе в foreground. После 3 неудач подряд — REST fallback: опрос `/me/state` каждые 5–10 с при активном заказе, координаты через `POST /executor/locations` каждые 15–30 с. Попытки WS не прекращаются.
- **Коды закрытия** (`x-close-codes`):

| Код | Имя | Когда | Клиент |
|---|---|---|---|
| `1012` | `service_restart` | Рестарт сервера | Backoff |
| `4400` | `protocol_error` | `UNSUPPORTED_VERSION` или > 10 `error` за минуту | Backoff |
| `4401` | `unauthorized` | Кадр до `auth`, нет `auth` за 10 с, неверный/истёкший токен, чужой повторный `auth` | Refresh, затем переподключиться |
| `4403` | `session_revoked` | **Только отзыв сессии** (`REFRESH_REUSED`, logout, отзыв оператором; с 0.5.0 — запрос удаления аккаунта: все сессии, кроме текущей, и завершение очистки: все) | Не переподключаться, экран входа |
| `4408` | `idle_timeout` | 60 с без кадров от клиента | Сразу переподключиться |
| `4409` | `replaced` | Новое соединение с тем же `deviceId` | Не переподключаться |
| `4426` | `upgrade_required` | Нужно обновить приложение | Не переподключаться, экран обновления |

- **Блокировка — не закрытие.** Приостановка исполнителя (спор, решение оператора) соединение не рвёт: приходит `executor.state` (`reason: dispute | blocked`), а снятие — `executor.state` с `reason: unblocked`.
- **Что уходит в push, когда WS нет** (приложение в фоне или закрыто; сервер проверяет живое соединение):
  - клиенту: водитель назначен, водитель прибыл, поездка завершена (сумма), курьер забрал / доставил, заказ отменён водителем или оператором, водитель не найден, новое сообщение чата, спор открыт / решён;
  - исполнителю: новое предложение (канал `orders`, high priority, в данных `expiresAt`; просроченный push приложение игнорирует), клиент отменил заказ, сообщение оператора, новое сообщение чата, приостановка и снятие приостановки.
  - **В push не отправляем** координаты, персональные данные (телефоны, точные адреса), текст сообщений чата и код вручения. В теле только короткий текст, в данных `{type, orderId, version}`. По тапу приложение открывается и вызывает `/me/state`.

---

## 6. Машина состояний заказа
Источник истины — `contract/state-machine.json` (переходы, роли, таймауты, матрица `allowedActions`, раздел `deliveryAntiLoss`). Диаграммы ниже — для чтения.

### 6.1 Такси
```mermaid
stateDiagram-v2
    [*] --> searching: создан, любой канал
    [*] --> scheduled: создан с scheduledAt
    scheduled --> searching: system, за T_lead до подачи
    scheduled --> cancelled: client / operator
    searching --> assigned: executor accept / operator assign
    searching --> expired: system, поиск дольше T_search
    searching --> cancelled: client / operator
    assigned --> arrived: executor
    assigned --> searching: executor отказался / operator снял, повторный поиск
    assigned --> cancelled: client / operator
    arrived --> in_progress: executor start
    arrived --> cancelled: client / executor no_show после T_noshow / operator
    in_progress --> completed: executor cash_received, затем complete / operator
    in_progress --> cancelled: только operator
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
```

### 6.2 Доставка
```mermaid
stateDiagram-v2
    [*] --> searching: создан, любой канал
    [*] --> scheduled: создан с scheduledAt
    scheduled --> searching: system, за T_lead до подачи
    scheduled --> cancelled: client / operator
    searching --> assigned: executor accept / operator assign
    searching --> expired: system, поиск дольше T_search
    searching --> cancelled: client / operator
    assigned --> arrived: executor у отправителя
    assigned --> searching: executor отказался, повторный поиск
    assigned --> cancelled: client / operator
    arrived --> picked_up: executor pickup (нужно фото pickup), SMS с кодом получателю
    arrived --> cancelled: client / executor отправитель не вышел после T_noshow / operator
    picked_up --> arrived_dropoff: executor у получателя
    picked_up --> completed: executor complete (фото dropoff + код), шаг arrived_dropoff можно пропустить
    arrived_dropoff --> completed: executor complete (фото dropoff + код) / supervisor transition handover_verified_by_operator
    arrived_dropoff --> returning: executor fail_delivery после T_dropoff_wait / supervisor transition
    picked_up --> returning: supervisor transition
    returning --> returned: executor вернул отправителю / supervisor transition
    picked_up --> disputed: claim / ops dispute
    arrived_dropoff --> disputed: claim / ops dispute
    returning --> disputed: claim / ops dispute
    completed --> disputed: claim / ops dispute, до claimDeadlineAt
    disputed --> completed: resolve, если statusBeforeDispute = completed
    disputed --> picked_up: resolve courier_not_at_fault
    disputed --> arrived_dropoff: resolve courier_not_at_fault
    disputed --> returning: resolve courier_not_at_fault
    disputed --> returned: resolve compensated / courier_liable (спор во время доставки)
    completed --> [*]
    cancelled --> [*]
    expired --> [*]
    returned --> [*]
```

### 6.3 Правила
- Права на переходы проверяет сервер; клиент видит их в `allowedActions`. В диаграммах и в `state-machine.json` `operator` — сторона «персонал»; конкретные роли — `state-machine.json#/opsRoles`: `assign` и `cancel` — `operator`, `supervisor`, `admin`; принудительный `transition` — только `supervisor` и `admin` (§4.6). После `picked_up` клиент **не может** отменить доставку: посылка у курьера, решение принимает оператор.
- **`completed` для доставки — финальный, кроме претензии:** из него можно перейти только в `disputed` и только до `claimDeadlineAt`. `returned` претензией не открывается.
- **`disputed` заморожен:** действия клиента и исполнителя → `409 ORDER_FROZEN`; выход — только `dispute/resolve` (§4.9). Курьер приостановлен (`EXECUTOR_BLOCKED`, `details.reason: dispute`). Открытие и решение спора — обычные переходы: событие `order.status` с `version`+1 (§5.4); пока спор открыт, заказ в `activeOrders` обеих сторон (§3).
- Отказ исполнителя после принятия (`assigned → searching`) не завершает заказ: идёт повторный поиск без этого исполнителя, клиент получает `order.status` с `reason: executor_cancelled`. Это снижает acceptance/completion rate исполнителя.
- У отмены обязательна `reason` из закрытого справочника `CancelReason` и опциональный текст; для `fail_delivery` — `FailDeliveryReason`; для отказа от предложения — необязательный `DeclineReason`. **Списки `CancelReason` и `FailDeliveryReason` — черновик, ждёт Мухаммада** (`contract/schemas/enums.json`).
- `cash_received` — не переход статуса, а платёжное действие (§4.5). На диаграмме не показано, но для такси без него `complete` не пройдёт (`409 PAYMENT_PENDING`).
- Предзаказ (`scheduled`) до начала поиска можно отменить бесплатно. Заранее закреплять водителя за предзаказом — **[ОТКР]**.
- Исполнитель в момент заказа работает в одном режиме и получает предложения только своего типа. Переключить режим при активном заказе нельзя.

### 6.4 Таймауты (значения по умолчанию, настраиваются в админке) [ДОП]
| Параметр | Значение | Что происходит |
|---|---|---|
| `T_offer` | 15 с | Предложение истекает (`order.offer.revoked: expired`), уходит следующему кандидату. В MVP рассылка последовательная |
| Оповещение оператора | 90 с в `searching` | Заказ подсвечивается в админке для ручного назначения |
| `T_search` | 3 мин в городе, 5 мин для межгорода и доставки | `expired`, клиенту push «водитель не найден» |
| `T_lead` (предзаказ) | 20 мин в городе, 60 мин для межгорода | `scheduled → searching`. Задача pg-boss на `scheduledAt − T_lead` |
| Предзаказ без водителя | `scheduledAt − 10 мин` | Оповещение оператору |
| Опция «женщина-водитель» | 90 с поиска | `notice` клиенту с предложением снять опцию |
| Бесплатное ожидание | 3 мин после `arrived` | Дальше возможна плата за ожидание **[ОТКР]** |
| `T_noshow` | 5 мин после `arrived` | Раньше этого срока `cancel` с `client_no_show` → `409 INVALID_TRANSITION` |
| `T_dropoff_wait` | 10 мин после `arrived_dropoff` | После этого разрешён `fail_delivery` |
| Окно звонков и чата | 30 мин после конца заказа | `callState`/`chatState` → `closed` (событие `order.updated`), дедлайны `callAvailableUntil` / `chatClosesAt`; дальше `CALL_NOT_AVAILABLE` / `CHAT_CLOSED` |
| Окно претензии | 72 ч после `completed` | `claimDeadlineAt`; дальше `CLAIM_WINDOW_CLOSED` |
| Окно жалобы | С назначения исполнителя до 72 ч после конца заказа (**черновик, ждёт Мухаммада**) | `complaintDeadlineAt`; `complain` уходит из `allowedActions`; дальше `409 INVALID_TRANSITION` (`rule: complaint_window_closed`) |
| Повтор кода вручения | 60 с между отправками, 3 на заказ | `resendAvailableAt`, `resendsLeft`; дальше `HANDOVER_CODE_RESEND_LIMIT` |
| Устаревший исполнитель | Нет координат 60 с | Исключается из подбора. Через 10 мин без связи и без заказа — офлайн. С активным заказом через 2 мин — оповещение оператору |

Все окна считает сервер и отдаёт готовыми полями (§5.2).

---

## 7. Безопасность [X]
- **Доступ к объектам.** Заказ читает только его клиент, исполнитель, назначенный на него сейчас, и персонал с нужной ролью. Для всех остальных — `404`, а не `403`, чтобы нельзя было проверить существование ID. Правило проверяется в сервисном слое для каждого запроса. Такие тесты обязательны (§8.1).
- **Аудитория токенов.** `aud` токена — `client`, `executor` или `ops`. `/v1/ops/*` принимает только `aud = ops` (`401 TOKEN_AUDIENCE_MISMATCH`). Персонал входит по логину, паролю и TOTP, чувствительные действия требуют step-up (§4.10).
- **Номера телефонов.** Реальные номера сторон не раскрываются ни в одном представлении контрагента, ни в WS, ни в push. Связь — только прокси-номер (§4.8). Позицию исполнителя клиент видит только от `assigned` до завершения.
- **Фото посылок.** Приватный S3-бакет UzCloud, доступ только через presigned GET URL с TTL 5 мин и только персоналу; EXIF удаляется на сервере. Пути бакета наружу не отдаются. Срок хранения — **TODO «ждёт Мухаммада и юриста»**.
- **Код вручения.** В БД только хеш; открытый код не хранится, в логах, `evidence-export`, кадрах и представлениях исполнителя его нет. 5 неверных попыток на заказ — жёсткий предел, повторная отправка его не сбрасывает; разблокирует только оператор с записью в аудит.
- **Селфи и биометрию не храним.** Верификация исполнителя — очно; `POST /v1/ops/executors/{id}/verification` принимает только статус, причину и заметку, без фото документов и селфи.
- **Причина верификации у исполнителя (0.3.1).** Исполнитель видит только код `verificationReason` (`ExecutorVerificationReason`); заметку проверяющего (`note`) — никогда. **`fraud_suspected` не доходит до исполнителя ни в одном канале:** `executor.state`, `/v1/me/state`, `GET /v1/executor/me`, push, SMS — вместо него `other`. Схема `ExecutorVerificationReason` этого значения не содержит, поэтому кадр с ним не проходит валидацию (негативный пример `examples/ws/invalid/server-executor-state-fraud-suspected.json`).
- **Телефоны в админке [X, A-2/A-3].** В списках персонала (`/v1/ops/orders`, `/v1/ops/executors`) номера только замаскированы (`+998 90 *** ** 67`, схема `MaskedPhone`). Полный номер — в карточке заказа (`GET /v1/orders/{id}`, `view: ops`) и карточке исполнителя (`GET /v1/ops/executors/{id}`, аудит `executor_card_view`). Поиск по номеру (`q`) пишется в аудит (`phone_search`) и ограничен 30 запросами за 10 мин на сотрудника. В жалобах телефонов нет.
- **OTP (вход и удаление аккаунта).** Правила одни и те же для всех целей (`login`, `deletion_app`, `deletion_web`): 6 цифр, TTL 3 мин, в базе только HMAC кода, сравнение за константное время, открытый код не хранится и не логируется. На один `requestId` до 5 попыток, затем `429 OTP_ATTEMPTS_EXCEEDED` + `Retry-After`. Новый запрос инвалидирует предыдущий незавершённый OTP той же цели на этот номер. Код удаления не принимается в `verifyOtp` и наоборот. Повторная отправка — экспоненциальный `resendAfterSec`: 60, 120, 240, 900 с (`TestConfig.otpResendBackoffSec`). На номер: 3 SMS / 15 мин и общий счётчик `sharedOtpSms` 10 / 86400 с на `requestOtp` + `requestDeletionOtp` + `startPublicDeletionRequest` (только реально отправленные SMS; «пустые» ответы на неизвестный номер в бюджет не входят). 10 неверных попыток за скользящие 15 мин на номер по одной цели → блокировка 1 ч, повторно 6 ч, затем 24 ч (`TestConfig.otpLockout`); цели друг друга не глушат. Алерт, если по сервису много неверных кодов за 5 мин. Только номера +998. Глобальный скользящий бюджет OTP-SMS — `TestConfig.smsBudget.otpDaily` = 5000 / сутки для пилота (Янгиер/Хаваст), правится `.env` через PR; алерт 80%, отсечка 100% в порядке публичная форма → `requestDeletionOtp` → вход. Входит в общий бюджет SMS платформы (не только OTP). Для входа в приложении `perIp` 300 / 10 мин оставлен из‑за NAT; публичная форма удаления — `perIp` 30 / 10 мин и `perSubnet` 60 / 10 мин (/24 IPv4, /48 IPv6). Публичная форма: CAPTCHA обязательна (Turnstile, запасной hCaptcha); анти-перебор — одинаковый ответ и паддинг времени (~300 мс / p95), хранение пустых `requestId` с TTL 3 мин, `requestId` привязан к номеру, неизвестный id → `400 OTP_INVALID` (не `404`), SMS на неизвестный номер (в том числе «нейтральная») не шлётся. Тестовые номера с фиксированным кодом — **только на staging**; в production фиксированные коды, в том числе для удаления, недопустимы **[X]**.
- **Атрибут «женщина-водитель» — чувствительные данные [X].** Ставит только оператор после проверки документов и при явном согласии исполнителя (согласие хранится с датой и версией текста, отзывается в любой момент). Используется только фильтром подбора; его нет ни в одном ответе, событии или предложении для пассажиров и чужих исполнителей.
- **Telegram (фаза 1.5) [X].** Токен бота только на backend. `initData` проверяется по подписи и `auth_date`, повтор отклоняется. Привязка к аккаунту — только после SMS-подтверждения.
- **Каналы.** `source` и `createdBy` ставит сервер. Создание заказа на чужой номер — только персонал, каждое такое создание пишется в аудит.
- **Токены.** Access 15 мин, refresh 30 дней с ротацией и обнаружением повторного использования (`REFRESH_REUSED` → отзыв сессии и WS `4403`); окно гонки refresh — 30 с (§4.2). Refresh хранится хешем. Ops-сессия: TTL 15 мин, простой 30 мин, предел 12 ч.
- **Аудит.** Разблокировка кода (с причиной), ops-переходы, споры, блокировки курьеров, выдачи `evidence-export`, смена верификации и статуса жалоб, открытие карточки исполнителя и поиск по телефону пишутся в неизменяемый аудит-лог (`GET /v1/ops/audit`, только `supervisor`).
- **Хранение координат [X + юрист].** Живая позиция — `executor_positions` (UPSERT, GiST по `geography`, подбор через `ST_DWithin` + KNN). Позиция старше 2 мин недействительна. Трек заказов — 90 дней (нужен для `evidence-export`), затем агрегаты. Точки «на линии без заказа» — 7 дней или не храним — решить.
- **Логи.** Телефоны и точные координаты в логах и Sentry маскируются. Токены, коды и тексты чата не логируются. Хостинг в РУз.
- **Гео-инфраструктура.** OSRM и Nominatim закрыты от внешней сети. Тайлы публичны (только данные OSM), Caddy ограничивает частоту по IP.
- **Лимиты.** Общий лимит на пользователя и IP; лимиты конкретных эндпоинтов — `x-rate-limit` в `openapi.yaml`. Лимиты OTP и кода вручения считаются в PostgreSQL, чтобы переживать рестарт.

---

## 8. Заметки для QA и мобайла

### 8.1 Sara: что должны проверять контрактные тесты
- **Схемы.** Spec-first: `contract/openapi.yaml`, `contract/asyncapi.yaml`, `contract/schemas/**`, `contract/state-machine.json` — источник истины. `npm run validate` (Redocly, AsyncAPI CLI, `tools/check-schemas.mjs`: примеры, `$ref`, коды ошибок и `x-http-status`, матрица `allowedActions`, единая версия контракта в 8 местах: `openapi.yaml`, `asyncapi.yaml`, `state-machine.json`, `package.json`, `package-lock.json` (дважды), заголовок `README.md` и заголовок этого документа) — в CI вместе с проверкой ломающих изменений.
- **Строгость.** Неизвестное поле в теле или WS-кадре → `400 VALIDATION_FAILED` / `error BAD_FRAME`.
- **Идемпотентность.** Тот же `Idempotency-Key` → тот же `orderId` и заголовок `Idempotent-Replayed: true` (поля `replayed` в теле нет). Другое тело с тем же ключом → `422 IDEMPOTENCY_KEY_REUSED`. 10 параллельных запросов → ровно 1 заказ. `createOrder` отвечает `{order}`.
- **`clientActionId`.** Повтор действия, фото, сообщения, повторной отправки кода → тот же ответ + `Idempotent-Replayed: true`, `version` не растёт.
- **Версии и матрица переходов.** Каждый статус × действие × роль: `200` / `409 INVALID_TRANSITION` / `409 ORDER_FROZEN` / `404`. Устаревший `expectedVersion` → `409 VERSION_CONFLICT` со снимком. Порядок проверок — §2.3 (N-11): например, `POST /call` или `/messages` в `disputed` → `409 ORDER_FROZEN`, а не `CALL_NOT_AVAILABLE` / `CHAT_CLOSED`.
- **Роли (N-05).** Без токена или с недействительным → `401`; действующий токен чужой роли в своей аудитории (клиент на эндпоинте исполнителя, `operator` на `transition`, `resolve`, `block`/`unblock`, `audit`, `evidence-export`) → `403 FORBIDDEN`. `403` есть в `x-error-codes` каждой такой операции. Токен приложения (клиента или исполнителя) на `/v1/ops/*` → `401 TOKEN_AUDIENCE_MISMATCH`, как в §1 и схемах (N-18, исправлено в 0.4.2). Уточнено в 0.3.1: операции, открытые всем ролям своих аудиторий (`listOrders`, `rateOrder`, `createOrderCall`, `listOrderMessages`, `sendOrderMessage`, `listChatTemplates`, `complainOrder`, `getSupportContact`), `403` за роль не дают — тест ждёт `404` для не участника и `401 TOKEN_AUDIENCE_MISMATCH` для ops-токена (кроме `getSupportContact`); `getOrder` с ops-токеном `landmark_editor` / `tariff_admin` / `driver_verifier` → `403 FORBIDDEN` (список — §1).
- **Гонки.** Accept против `force`-назначения; отмена против `arrived`; accept на границе TTL; два refresh одним токеном в пределах 30 с → одна и та же пара.
- **WS.** `auth` за 10 с или `4401`; кадр до `auth` → `4401`; 60 с тишины → `4408`; `seq` монотонны и есть у всех адресных событий, включая `order.message`; пропуск `seq` → `/me/state`; блокировка курьера не закрывает соединение. Сценарии — `examples/ws/scenarios.json`.
- **Звонки и чат.** Переходы `callState`/`chatState` `not_yet → available → closed` (с `/v1/test/clock`) и `unavailable` (без приложения, отмена до назначения, спор); на границе окна — `order.updated` без смены `version`; внутри — `200`/`201`, после — `409 CALL_NOT_AVAILABLE` / `CHAT_CLOSED`; `call` ∈ `allowedActions` ⇔ `callState = available` (так же для чата). `target`: курьер в доставке без `target` → `400` (`target_required`), клиент или такси с `target` → `400` (`target_not_allowed`), `recipient` без номера → `409 CALL_NOT_AVAILABLE`; `503 CALL_PROVIDER_UNAVAILABLE` через `/v1/test/faults`. Ни одного реального номера контрагента в ответах и кадрах.
- **Доставка.** `pickup` без фото → `409 PHOTO_REQUIRED`; `complete` (N-03): без `handoverCode` в теле → `400 VALIDATION_FAILED` (`path: body.payload.handoverCode`, `rule: required`), без фото `dropoff` → `409 PHOTO_REQUIRED`, неверный код → `422 HANDOVER_CODE_INVALID` с убывающим `attemptsLeft`; 6-я попытка → `409 HANDOVER_CODE_LOCKED`; resend не сбрасывает счётчик; 2 resend за 60 с → `429` с `Retry-After`; 4-й resend → `429` без `Retry-After`, `limit: per_order`; unlock → старый код сразу недействителен, `unlockCount` + 1, новый код есть у отправителя и в SMS получателю (`/v1/test/outbox`, в тексте `****`), но не у курьера; unlock без `reason` или с `reason: other` без `note` → `400`. **Лимит при `operatorUnlockLimit = 1`** (значение — `GET /v1/test/config`): 1-я разблокировка `operator` → `200`; 2-я разблокировка того же заказа `operator` → `403 FORBIDDEN` (`details.rule: supervisor_required`), `supervisor` → `200`; если 1-ю сделал `supervisor`, 2-я `operator` → тоже `403`. В аудите `handover_unlock` есть `actorRole`, `reason`, `note`. Фото > 1 048 576 байт → `413` с `details.maxBytes: 1048576`, PNG → `415`, EXIF в сохранённом файле отсутствует. Код не появляется ни в одном ответе и кадре исполнителя и в `evidence-export`.
- **Спор.** Claim до `picked_up` → `409 INVALID_TRANSITION`; после `claimDeadlineAt` → `409 CLAIM_WINDOW_CLOSED`; в `disputed` все действия → `409 ORDER_FROZEN`; курьер → `409 EXECUTOR_BLOCKED` (`reason: dispute`); каждый `outcome` × (`completed` / во время доставки) даёт статус из таблицы §4.9; `version` растёт при открытии и решении, оба раза приходит `order.status` (не `order.updated`; `order.updated` с `changes.status` отклоняется схемой); заказ со спором, открытым после `completed`, есть в `/me/state.activeOrders` отправителя и курьера и уходит оттуда после решения с финальным статусом; resolve не-supervisor → `403`; `courier_liable` → `unblock` от `operator` → `403`, от `supervisor` → `200`.
- **Поддержка.** `GET /v1/support/contact` с любым токеном (клиент, исполнитель, ops) → `200`; повтор с `If-None-Match` → `304`; чужой `orderId` → `404`.
- **Аудит.** Каждое действие из `x-audit` появляется в `GET /v1/ops/audit`; `evidence-export` и аудит недоступны никому, кроме `supervisor`. Открытие `GET /v1/ops/executors/{id}` → `executor_card_view`; `q` по телефону в списках → `phone_search`.
- **Админка (ops, с 0.3.0).** `GET /v1/ops/orders` и `/v1/ops/executors`: фильтры, `attention`, сортировка, курсор (`nextCursor`, последняя страница — `null`, испорченный курсор → `400 CURSOR_INVALID`); телефоны только `MaskedPhone`, полного номера нет нигде в списках; `limit` > 50 → `400 VALIDATION_FAILED`. Верификация: допустимые переходы `verificationStatus` (§4.6) → `200` и кадр `executor.state` с `reason: verification_changed`; недопустимый → `409 INVALID_TRANSITION`; `blocked` выводит исполнителя офлайн; `driver_verifier` без прав на заказы → `403` на `/v1/ops/orders`. Жалобы: `POST /v1/orders/{id}/complaint` — от назначения исполнителя до 72 ч после конца заказа; раньше, позже или вторая жалоба того же автора → `409 INVALID_TRANSITION` (с 0.3.1 — с `details.rule`, см. ниже), заказ в споре → `409 ORDER_FROZEN`, повтор с тем же `clientActionId` → тот же ответ; `version` заказа не меняется; в `OpsComplaint` нет телефонов; смена статуса пишет `complaint_status`; жалоба не замораживает заказ (в отличие от спора).
- **0.3.1 (замечания Edit).**
  - Разблокировка кода: при `operatorUnlockLimit = 1` у `operator` ровно одна разблокировка на заказ (тесты из «Доставки» выше без изменений); в описаниях `OpsRole`, `ErrorDetails.rule`, `state-machine.json` больше нет «до 2 раз» / «3-я и следующие».
  - Жалоба: `complaintDeadlineAt` и `myComplaint` есть во всех представлениях `client`/`executor` (в том числе `null`); `complain` ∈ `allowedActions` ⇔ исполнитель назначен, окно открыто, не спор, `myComplaint = null`; до назначения → `409 INVALID_TRANSITION` (`rule: complaint_window_not_open`), после `complaintDeadlineAt` (`/v1/test/clock`) → `complaint_window_closed`, вторая жалоба с новым `clientActionId` → `complaint_already_filed`, во всех трёх `details.order` с актуальным `myComplaint`; после `201` автор получает `order.updated {myComplaint, allowedActions}` без смены `version`, контрагент — ничего; жалоба контрагента в его `myComplaint` не видна.
  - Разблокировка кода — события: отправитель получает `order.updated` с полным `changes.handoverCode` и `changes.handover` без смены `version`, курьер — `changes.handover` (`attemptsLeft: 5`, `locked: false`) и `allowedActions` без `handoverCode` (схема `OrderUpdated` его в кадре курьера не запрещает, поэтому тест проверяет отсутствие поля явно); `resendsLeft` после разблокировки не меняется, `resendAvailableAt` = разблокировка + 60 с.
  - Верификация: `executor.state` с `reason: verification_changed` без `verificationStatus` или `verificationReason` отклоняется схемой; `verificationReason: fraud_suspected` не проходит схему (`ExecutorVerificationReason`) — проверить, что сервер на `reason: fraud_suspected` в `POST /v1/ops/executors/{id}/verification` отдаёт исполнителю `other` во всех каналах (WS, `/v1/me/state`, `GET /v1/executor/me`, а если уходят push или SMS — их тексты в `/v1/test/outbox`), а `note` не уходит никуда.
  - `isNew`: первый `verify` номера → `isNew: true`; повторный вход без введённого имени → `isNew: false` и нет `user.firstName`.
- **`cashChangeFrom`.** Только при `paymentMethod: cash`, иначе `400` (`rule: cash_change_requires_cash`); меньше оценки цены → `400` (`rule: cash_change_below_price`); `null` и отсутствие поля равнозначны; приходит в `order.offer` и представлении исполнителя; изменить после создания нельзя (поля нет в запросах изменения).
- **Наличные, предзаказ, женщина-водитель, гео, координаты** — как в v0.1: `cash_received ≠ fare.final` → `422`; `complete` такси без него → `409 PAYMENT_PENDING`; граница окна `scheduledAt`; атрибут не утекает; `geo/search` вне зоны → `200` с `inServiceArea: false`; `geo/route` без маршрута → `422 ROUTE_NOT_FOUND`; точка из будущего отклоняется.
- **Тестовые хуки** — §4.11 (`clock`, `faults`, `outbox`, `deps`, `reset`, `config`), только staging. `GET /v1/test/config` → `200` с `operatorUnlockLimit`; в production `/v1/test/*` → `404`.

### 8.2 Edit: что должны обрабатывать клиенты
- **Генерация типов.** REST — из OpenAPI, WS — из JSON Schema, оба в `packages/api-client`.
- **Время.** `serverOffset` из `hello.serverTime`, `pong`, `/me/state.serverTime` или заголовка `Date`. Таймеры — только по серверным дедлайнам (`expiresAt`, `claimDeadlineAt`, `chatClosesAt`, `callAvailableUntil`, `resendAvailableAt`); `null` — дедлайна пока нет или не применимо. Доступность кнопок связи — **только по `callState`/`chatState`**, а не по дедлайнам. Свои окна не вычислять.
- **Создание заказа.** Ключ хранится с черновиком; после убийства приложения — повтор с тем же ключом или `/me/state`. Ответ — `{order}`, повтор узнаётся по заголовку `Idempotent-Replayed`.
- **Офлайн-очередь.** `clientActionId` назначается при постановке в очередь, `expectedVersion` — из ответа на предыдущее действие. При `409` применить `details.order`, выбросить действие, показать сообщение. Фото посылки ставятся в очередь до `pickup` / `complete`.
- **Переподключение:** WS → `hello` → `/me/state` → события с `seq > lastSeq`. Коды `4403`, `4409`, `4426` — без автопереподключения; `4401` — refresh и снова; `4408` — сразу.
- **Совместимость.** Неизвестные поля и `type` игнорировать. Неизвестный `status` — «заказ выполняется» + `/me/state`.
- **Кнопки — по `allowedActions`**, а не по локальной логике.
- **Звонок и чат.** «Позвонить» видно при `callState = available` → `POST /call` и набор `proxyNumber`; номер не кешировать дольше `expiresAt`. Курьер в доставке выбирает «Отправителю» / «Получателю» (`target`); «Получателю» скрыть при `recipient.hasPhone: false`. Клиент и такси — без `target`. Чат: при `chatState = available`; шаблоны из `/v1/chat/templates` (кэш по `ETag`), текст ≤ 300; при `closed`/`unavailable` поле ввода скрыть, история остаётся.
- **События.** Статус заказа меняется только по `order.status` (включая спор); `order.updated` статус не меняет никогда. Патч `changes` и события без `version` — по правилам §5.4 (объекты сливаются, массивы заменяются целиком). `order.updated` с `version` = локальной + 1 — применить патч и сохранить `version`; ≥ + 2 — применить и перезапросить заказ (§5.4 п.4, N-10). `executor.state` с `reason: verification_changed` — обновить `verificationStatus` и экран допуска. `413` без тела `Error` (отсёк прокси) — как `PAYLOAD_TOO_LARGE` (§1).
- **0.3.1.**
  - **Онбординг** — по отсутствию `user.firstName` в ответе `verify` (и в `GET /v1/me`), а не по `isNew`: после убийства приложения до ввода имени следующий вход придёт с `isNew: false`.
  - **Жалоба.** Кнопка «Пожаловаться» — только по `complain` ∈ `allowedActions` (в карточке и истории); `myComplaint ≠ null` — вместо кнопки «Жалоба отправлена» и статус (`open`, `in_review`, `resolved`, `rejected`); срок «Пожаловаться можно до …» — по `complaintDeadlineAt` с поправкой `serverOffset` (`null` — срок не показывать). На `409 INVALID_TRANSITION` применить `details.order` (кнопка исчезнет сама), текст — по `details.rule`. После `201` приходит `order.updated` с `myComplaint` — применить как обычный патч.
  - **Код вручения после разблокировки.** Отправитель: `order.updated` с `changes.handoverCode` — заменить код на экране целиком, старый больше не показывать. Курьер: `changes.handover` с `locked: false` и `attemptsLeft: 5` — снять экран «Код заблокирован», снова дать ввести код; самого кода у курьера нет и не будет.
  - **Причина верификации.** `verificationReason` из `executor.state` / `/v1/me/state` — показать локализованный текст по коду на экране допуска; `null` — без причины; неизвестный код (список — черновик) — общий текст «Обратитесь в поддержку». Свободного текста проверяющего в API нет.
- **Поддержка.** Экран «Связаться с поддержкой» — из `GET /v1/support/contact` (кэш по `ETag`), `orderId` передавать, если экран открыт из заказа.
- **Курьер.** Камера с сжатием до ≤ 1 МБ = 1 048 576 байт (JPEG/WebP) перед `pickup` и `complete`; ввод 4-значного кода; `HANDOVER_CODE_INVALID` — показать `attemptsLeft`; `HANDOVER_CODE_LOCKED` — «свяжитесь с оператором». Экран приостановки по `executor.blockReason` и `EXECUTOR_BLOCKED`, снятие — по `executor.state`.
- **Сдача (`cashChangeFrom`).** Клиент: поле «С какой купюры» только при оплате наличными, не меньше оценки цены. Водитель/курьер: строка «Клиент платит с 100 000 · сдача 88 000», сдачу считать на клиенте как `cashChangeFrom − fare.final` (до завершения — от `price` оффера / оценки); если итоговая цена больше `cashChangeFrom`, сдачу не показывать, только «Клиент платит с 100 000».
- **Отправитель.** Код вручения (`handoverCode.code`) с кнопкой «Поделиться»; после разблокировки персоналом старый код недействителен — показывать код только из свежего представления заказа; кнопка «Отправить код ещё раз» активна по `resendAvailableAt` и `resendsLeft`. «Претензия» — до `claimDeadlineAt`. После разблокировки код приходит в `order.updated` (`changes.handoverCode`, с 0.3.1).
- **Исполнитель, пассажир, карта** — как в v0.1: значок канала по `source`; экран завершения такси (`cash_received`, `complete`); предзаказ +30 мин…+7 дней; `driver.location` — отбрасывать старые точки и интерполировать; MapLibre по `/v1/geo/map-manifest`, офлайн-пакет по Wi-Fi с проверкой `sha256`; подпись пина из `geo/reverse`.

---

## 9. Открытые вопросы
Решения v0.2 / v0.2.1 / v0.2.2 / v0.3.0 / v0.3.1 и полный список изменений — `contract/README.md`, раздел «Changelog».

**Ждёт Мухаммада:**
1. Провайдер прокси-номеров и стоимость звонков (§4.8).
2. Предел `declaredValue` и предел компенсации; суммы по `compensated`, депозит и дальнейшие действия по `courier_liable` (№85–86).
3. Срок хранения фото посылок (вместе с юристом).
4. Оплата доставки при `payer: recipient`.
5. Списки `CancelReason`, `FailDeliveryReason` и `ClaimReason` (черновик); с 0.3.0 также `ComplaintReason` и `VerificationReason` (черновики) и окно подачи жалобы после завершения заказа (72 ч, `complaintDeadlineAt`); с 0.3.1 — `ExecutorVerificationReason` (тот же список без `fraud_suspected`) и тексты причин для исполнителя.
6. Модель тарифов: зоны, межгород, округление (до 500 или 1000 сум), формула расстояния; размеры и категории посылок, запрещённые вложения.

Также ждёт Мухаммада (без номера, чтобы не сдвигать ссылки «§9 п.N»): **каналы поддержки** для `GET /v1/support/contact` — номер телефона, аккаунт Telegram, чат в приложении, часы работы (вопрос №88 в списке S.I.A). До решения сервер отдаёт пустой список `channels`.

Также ждёт Мухаммада (без номера): **верхний предел `cashChangeFrom`** и можно ли менять его после создания заказа (вопрос №89 в списке S.I.A). До решения: предела нет, кроме общего предела `Money`; изменить после создания нельзя.

**Открыто [ОТКР]:**
7. **Межгород:** маршруты MVP; цена за машину или за место.
8. **Подбор:** последовательные предложения или рассылка нескольким; действие при «водитель не найден».
9. **Отмены и ожидание:** платное ожидание, штраф за отмену.
10. **SMS звонящим клиентам** — кто оплачивает, шаблоны.
11. ~~**Транспорт WS:** чистый WS или Socket.IO~~ — **закрыт в v0.2.1: чистый WebSocket** (RFC 6455, `@nestjs/platform-ws`, §5.1).
12. **Сроки хранения** треков и точек «на линии без заказа», истории заказов: X + юрист.
13. **Лимиты активных заказов:** 1 такси + 3 доставки + 3 предзаказа.
14. **Наличные:** комиссия и баланс исполнителя (леджер не описан).
15. **Узбекская кириллица** (`uz-Cyrl`).
16. **Политика минимальной версии** (`426`).
17. **Справочник ориентиров:** кто наполняет до запуска.
18. **Офлайн-пакет:** бюджет размера и зумы, мобильные данные.
19. **Женщина-водитель:** поведение без таких водителей; документы и текст согласия.
20. **Telegram (1.5):** бот, Mini App или оба; доверие к `request_contact`.
21. **Предзаказ:** окно, `T_lead`, закрепление водителя, штраф за неявку.

22. **[0.4] Межгород: встречная цена и private-поездки.** Может ли пассажир предложить свою цену по опубликованной поездке (торг по пути B)? Публиковать ли свободные места поездки, созданной из ставки? Можно ли заказать «всю машину» через торг?
23. **[0.4] Отмена брони и неявка.** До какого времени отмена бесплатна (`freeCancelUntil`), штраф или рейтинг за позднюю отмену, неявку пассажира и отмену поездки водителем.
24. **[0.4] Коридоры цен и таймауты межгорода.** Кто и как задаёт мин./макс. цену за место по маршрутам; подтвердить TTL ставки (30 мин), лимиты ставок и `T_booking_confirm` (15 мин).
25. **[0.4] Комиссия с попутчиков** (за бронь, за место, с водителя) и оплата: только наличные при посадке или предоплата.
26. **[0.4] Правила водителя `rideshare_driver`.** Текст и версии (uz/ru) утверждает Мухаммад; нужна ли проверка лицензионной карточки водителя-попутчика при верификации или достаточно согласия.

27. **[0.4.2, решено] Q-77, Q-79, Q-81.** Проигравший в гонке выбора ставки → `409 BID_NOT_AVAILABLE`, повтор победителя — `200` тот же ответ; бронь `requested` держит места до `T_booking_confirm` (15 мин [ДОП]); все окна включительны; `POST/DELETE /v1/test/clock` (`offsetSec` или `freezeAt`) меняет только часы приложения на staging.
28. **[0.4.2, ждёт X] Q-85.** До `matched` водители видят только зону/район и расстояние с шагом 0,5 км; точная точка — только выбранному водителю (черновик Ella).
29. **[0.5] Ops-эндпоинты межгорода** (N-24): модерация, отмена персоналом, просмотр согласий; переходы с `actor: operator` в `state-machine.json#/intercity` помечены `phase: 0.5`.

30. **[0.4.2, решено X 05.12.2026] Лимиты OTP по IP (вход в приложении).** Основные лимиты `otp/request` и `otp/verify` — по номеру и устройству; per-IP — только защита от флуда, 300 / 10 мин оставлен из‑за NAT мобильных операторов. `perDevice` для `otp/request` — 5 / 15 мин; `perPhone` для `otp/verify` — 10 / 10 мин (rate) плюс 10 неверных / 15 мин и ступенчатый lockout. Дневной потолок SMS входа входит в общий `sharedOtpSms` 10 / 86400 с. Публичная форма удаления — отдельные, более жёсткие лимиты (п. 33).

31. **[0.5, решено S.I.A 05.12.2026] Удаление аккаунта: параметры.** Льготный период 30 суток, напоминание за 3 суток до очистки. Отменить может пользователь в приложении (`DELETE /v1/me/deletion`) и поддержка только по его просьбе после проверки личности (`POST /v1/ops/deletion-requests/{id}/cancel`, step-up, аудит `account_deletion_cancelled_by_support`). Отмена с сайта не предусмотрена. Заблокированный за мошенничество аккаунт может подать запрос: он принимается в `on_hold` с блокером `fraud_hold`, данные для дела удерживаются до закрытия расследования, очистка и `expedite` ждут (`409 DELETION_BLOCKED_FRAUD_HOLD`). Любой долг > 0 блокирует подачу (`409 DELETION_BLOCKED_DEBT`); невыплаченный остаток нужно сначала выплатить (`409 DELETION_BLOCKED_PENDING_PAYOUT`). Открытые жалобы не блокируют.
32. **[0.5, частично: сроки по-прежнему ждут юриста] Удаление аккаунта: хранение данных.** Срок хранения обезличенных финансовых и налоговых записей и согласий (допущение — 5 лет), хеш телефона или полное удаление, архив документов исполнителей, пакеты доказательств закрытых споров — без изменений, [ДОП], ждут юриста. Решено отдельно: материалы открытого расследования мошенничества удерживаются до его закрытия; организация-партнёр удаляется ops-процедурой (§4.14, ТЗ superapp §6.10.4).
33. **[0.5, решено X и S.I.A 05.12.2026] Удаление аккаунта: безопасность.** Веб-страница — статика и форма на `driveuz.uz`, деплой на Vercel, хостинг позже ведёт Viki (DevOps). CAPTCHA на публичной форме обязательна: Cloudflare Turnstile, запасной — hCaptcha (`captchaToken`, при ошибке — `400 CAPTCHA_INVALID`). Лимиты OTP/SMS: `sharedOtpSms` 10/сутки на номер; публичная форма дополнительно 3/15 мин и 5/сутки, `perIp` 30/10 мин, `perSubnet` 60/10 мин; confirm `perIp` 60/10 мин; пилотный глобальный бюджет 5000 OTP-SMS/сутки (`smsBudget`); TTL кода 3 мин, 5 попыток на `requestId`, 10 неверных / 15 мин → lockout 1 ч / 6 ч / 24 ч; новый код инвалидирует предыдущий; анти-перебор (пустой `requestId`, паддинг времени, `requestId` привязан к номеру). SMS при отмене обязательна. Доступность Turnstile/hCaptcha из Узбекистана X не проверял — остаточный риск реализации страницы, провайдер выбран.

**Следующие шаги (Jarvis):** скелет NestJS (`auth`, `orders`, `dispatch`, `pricing`, `geo`, `realtime`, `ops`, `delivery`, `communication`) + Docker Compose → перенести `contract/` в репозиторий backend, `npm run validate` и проверка ломающих изменений в CI → staging с тестовыми номерами и `/v1/test/*` для Sara → ревью §7 с X.
