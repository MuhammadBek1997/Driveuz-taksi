# DriveUz — staging backend vs contract 0.4.2-draft

> For: the backend developer · 05.12.2026 · prepared by Jarvis.
> **Rule (decision 1, S.I.A on Muhammad's behalf, 05.12.2026): contract 0.4.2 is the source of truth; the apps follow the contract.** Every item below is therefore a backend change unless it says otherwise. If you think the contract is wrong, raise it with S.I.A/Edit; don't ship a different shape.

**Sources**
- Contract: `/workspace/zoomer/contract` (`openapi.yaml`, `asyncapi.yaml`, `schemas/*.json`), version 0.4.2-draft, servers `https://api.driveuz.uz/v1` / `https://api.staging.driveuz.uz/v1`.
- Staging: public `https://api.driveuz.uz/openapi.yaml` (OpenAPI 3.1, `superapp-backend` 0.1.0) and `/asyncapi.yaml` (0.4.0), fetched read-only on 05.12.2026; `/health` → `{"status":"ok","env":"staging"}`. Copies: `staging/staging-openapi.yaml`, `staging/staging-asyncapi.yaml`; machine diff: `staging/cmp.txt`, `staging/opsdiff.json`.
- Client code (box copy of `D:\www\Projects\zoomer`): what passenger/driver/admin call today.
- The comparison is spec-to-spec (what each OpenAPI declares), not black-box testing of staging.

## Summary

| | Count |
|---|---|
| Operations in contract / in staging | 103 / 239 |
| Same operation in both | 36 (34 with shape differences, 2 differ only in the global headers/errors) |
| Contract operations **missing** on staging | 67 |
| Staging-only operations (not in contract) | 203 |
| **Numbered items in this document** | **58** — 12 global (G), 34 per-endpoint (E), 9 missing-endpoint groups (M) covering all 67 operations, 3 items missing in both (X; X-01 is now in contract 0.5.0-draft, backend pending) |

Priority for the apps: **P0** = blocks the passenger/driver/admin release flows (auth, geo, fares, orders, executor shift/offers/actions/locations, WS, push, errors). **P1** = intercity/rideshare, ops tools, test endpoints. Staging-only operations are not blockers (§S).

---

## G. Global differences (apply to every endpoint)

| # | Topic | Contract 0.4.2 | Staging today | Backend change | Prio |
|---|---|---|---|---|---|
| G-01 | Error envelope | `{"error": {"code", "message", "details", "traceId"}}` | top-level `{"code","message","details","traceId"}` + `X-Trace-Id` header | Wrap in `error`; keep `X-Trace-Id` header too (harmless). | P0 |
| G-02 | Error codes | 63 codes (`schemas/common.json`, `x-error-codes`) | 81 codes, many renamed: `VALIDATION_ERROR`, `INTERNAL`, `AUDIENCE_MISMATCH`, `TOKEN_REUSED`, `UNAUTHENTICATED`, `SEATS_UNAVAILABLE`, `ALREADY_RATED`, `CALL_UNAVAILABLE`, `SERVICE_NOT_AVAILABLE`, … | Use contract names: `VALIDATION_FAILED`, `INTERNAL_ERROR`, `TOKEN_AUDIENCE_MISMATCH`, `REFRESH_REUSED`, `UNAUTHORIZED`, `SEATS_NOT_AVAILABLE`, `RATING_ALREADY_SUBMITTED`, `CALL_NOT_AVAILABLE`, `SERVICE_UNAVAILABLE`. Staging-only codes used by staging-only endpoints can stay until 0.5. | P0 |
| G-03 | Request headers | `Accept-Language`, `X-App-Version`, `X-Device-Id`, `X-Platform`, `X-Request-Id` declared on every operation | not declared on any operation | Accept and use them: language for messages/push, `X-App-Version` + `X-Platform` for the 426 check, `X-Device-Id` bound to the refresh token, `X-Request-Id` echoed into logs/traceId. | P0 |
| G-04 | Standard error responses | 426 `UPGRADE_REQUIRED`, 429 + `Retry-After`, 500, 503 on (almost) every operation; 400 on most | missing on most operations | Implement min-version gate (426), rate limits per `x-rate-limit` (429 + `Retry-After`), 503 for dependency outages. | P0 |
| G-05 | Response wrapping | single resources wrapped: `{ "order": {…} }`, `{ "executor": {…} }` | flat object | Wrap as in contract (orders, executor, offers, ops order/executor actions). | P0 |
| G-06 | Order status | field `status`, enum `scheduled, searching, assigned, arrived, in_progress, picked_up, arrived_dropoff, returning, returned, completed, cancelled, expired, disputed` (`state-machine.json`) | field `state`, enum `awaiting_payment, scheduled, searching, assigned, arrived, in_progress, at_dropoff, returning, completed, returned, cancelled, expired` | Rename field to `status`; `at_dropoff` → `arrived_dropoff`; add `picked_up`, `disputed`; `awaiting_payment` is not in 0.4.2 (card prepay is 0.5 — keep it internal, never expose it to 0.4.2 clients). Transitions per `state-machine.json`. | P0 |
| G-07 | Coordinates | `GeoPoint {lat, lng}` in bodies; `lat`/`lng` query params | `Point {lat, lon}`; `"<lat>,<lon>"` strings in query (`at`, `from`, `to`, `near`) | Use `lng`; separate `lat`/`lng` query params where the contract has them. | P0 |
| G-08 | WebSocket auth | first frame `auth` within 10 s; **token never in URL** | `Sec-WebSocket-Protocol: bearer, <token>` or `?token=` | Implement the `auth` frame; remove `?token=` (tokens end up in proxy/access logs). | P0 |
| G-09 | WebSocket envelope & names | contract messages (snake_case): `hello`, `ack`, `order_status`, `order_updated`, `order_offer`, `order_offer_revoked`, `driver_location`, `executor_state`, `order_message`, `intercity_*`, `booking_status`, `trip_updated`, `notice`, `sync_required`, `auth_expiring`, `auth_expired`, `pong`, `error` | frames `{seq,type,id,version,payload}`, `Ready`, `?since`; camelCase types: `OrderUpdated`, `OrderOffer`, `OrderOfferCancelled`, `OrderBid`, `ChatMessage`, `PaymentUpdated`, `Ops*` … | Emit contract message names and payloads (`asyncapi.yaml`); resume via the contract mechanism (`sync_required` + REST refetch). Staging-only events (market/payments/ops) stay off the 0.4.2 channel. | P0 |
| G-10 | Path parameter names | `{orderId}`, `{offerId}`, `{executorId}`, `{placeId}` | `{id}` | Cosmetic for HTTP, but rename in the OpenAPI so generated clients match. | P1 |
| G-11 | Published spec / servers | servers `api.driveuz.uz`, `api.staging.driveuz.uz` | servers `/`, `localhost:8000`, `127.0.0.1:8000`, `api.example.uz` (placeholder); `api.driveuz.uz` answers `env: staging`; `/docs` public | Run staging on `api.staging.driveuz.uz` and production on `api.driveuz.uz`; publish the contract version in the spec (`info.version`), not 0.1.0; disable `/docs` and `/openapi.yaml` in production (or protect them). | P0 |
| G-12 | Auth audiences | `app` in OTP request (`client`/`executor`), JWT audience checked → `TOKEN_AUDIENCE_MISMATCH` | `audience` sent at verify; 4 bearer schemes (client, executor, ops, partner) | Take `app` at `otp/request` per contract; keep audience checks; the partner audience waits for 0.5. | P0 |

---

## E. Endpoints present in both, with different shapes (34)

Columns: what the contract says → what staging does (and what the app sends today) → what to change on the backend.

### Auth & profile

| # | Endpoint | Contract | Staging (app today) | Backend change | Prio |
|---|---|---|---|---|---|
| E-01 | `POST /v1/auth/otp/request` | body `{phone, app}` (both required) → `{requestId, codeLength, expiresInSec, resendAfterSec}` | body `{phone}` → `{challengeId, retryAfterSec}` (passenger `services/auth.ts:13` uses this) | Require `app`; return contract fields (`requestId` instead of `challengeId`). | P0 |
| E-02 | `POST /v1/auth/otp/verify` | body `{requestId, phone, code, deviceId, linkToken?}` → `{accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, user, executor}` | body `{challengeId, code, audience}` → `{…, expiresIn}` (passenger then calls `GET /v1/me` to get the user) | Accept contract body, bind tokens to `deviceId`, return `user`/`executor` and absolute expiry times. | P0 |
| E-03 | `POST /v1/auth/refresh` | `{refreshToken, deviceId}` (both required) → `accessExpiresAt`, `refreshExpiresAt` | `{refreshToken}` → `expiresIn` | Require/check `deviceId`; absolute expiries; reuse detection → `REFRESH_REUSED`. | P0 |
| E-04 | `POST /v1/auth/logout` | body `{refreshToken}` (revoke that session) | no body | Accept body and revoke the given refresh token. | P0 |
| E-05 | `GET /v1/me` | `id, phone, firstName, lastName, avatarUrl, language, roles, telegramLinked` | adds `audience, createdAt`; lacks names/avatar/language/roles/telegramLinked | Return contract fields. | P0 |
| E-06 | `GET /v1/me/state` | `serverTime, role, executor, intercity, unreadNotices` (+ active order per contract) | `{activeOrder}` only | Return contract shape; `serverTime` is needed by the apps for offer countdowns. | P0 |
| E-07 | `POST /v1/me/places` | `{kind, title, place}` | `{label, address, point}` | Contract body/response. | P1 |

### Geo, services, fares

| # | Endpoint | Contract | Staging (app today) | Backend change | Prio |
|---|---|---|---|---|---|
| E-08 | `GET /v1/geo/reverse` | query `lat`, `lng` → `street, mahalla, settlement, zoneId, inServiceArea, nearestLandmark, otherLandmarks, suggestedLandmarkText` | query `at="lat,lon"` → `{address, point}` (passenger `geo.ts:23`) | Contract params + response (landmark-based addresses are the core of Yangiyer/Khavast addressing). | P0 |
| E-09 | `GET /v1/geo/search` | `q` required, `near` optional, `limit`; response has `inServiceArea`, `partial` | `near` required, no `limit` | `near` optional, add `limit`, contract response fields. | P0 |
| E-10 | `GET /v1/services` | `near` → `{items}` | `near` → `{regionId, services}` (passenger `orders.ts:43`) | Return `items` per contract. | P0 |
| E-11 | `POST /v1/fares/estimate` | `{type, pickup, dropoff, options?, scheduledAt?}` → `{…, route, options, availablePaymentMethods}` | `{serviceType, from, to, at?, cargo?, items?}` → `{price, breakdown, distanceM, durationS, approx, bargain}` (passenger `orders.ts:56`) | Contract body/response. Taxi is fixed-price (no `bargain` in taxi responses). | P0 |

### Client orders

| # | Endpoint | Contract | Staging (app today) | Backend change | Prio |
|---|---|---|---|---|---|
| E-12 | `POST /v1/orders` | `Idempotency-Key` header; body oneOf Taxi/Delivery: `pickup, dropoff, payment, options, tariff, passenger/sender/recipient, parcel, notifyBySms, …` → 201 `{order}` | `Idempotency-Key`; body `{quoteId, type, paymentMethod, pricingMode, clientPrice, cardId, paymentProvider, cargo, delivery}` → flat order (passenger `orders.ts:73`) | Contract body; same key + same body → stored response, same key + different body → contract conflict code. Card payment fields wait for 0.5. | P0 |
| E-13 | `GET /v1/orders/{orderId}` | `{order}` with `status`, `version` | flat order with `state` | G-05 + G-06. | P0 |
| E-14 | `GET /v1/orders` | `scope`, `limit`, `cursor` | no `scope` | Add `scope` (active/history). | P1 |
| E-15 | `POST /v1/orders/{orderId}/cancel` | `{reason, expectedVersion, clientActionId, comment?}` → `{order}` | `clientActionId` not required, no `comment`; flat order (passenger `orders.ts:89` sends no `clientActionId`) | Require and de-duplicate by `clientActionId`; `{order}`. | P0 |
| E-16 | `POST /v1/orders/{orderId}/call` | 200 | 201 | Return 200 per contract. | P1 |

### Executor (driver app)

| # | Endpoint | Contract | Staging | Backend change | Prio |
|---|---|---|---|---|---|
| E-17 | `POST /v1/executor/shift/online` | `{mode, location: GeoPoint, clientActionId}` → `{executor}` | `{mode, lat, lon, vehicleId}` → flat shift state | Contract body; vehicle comes from the executor profile, not the request. | P0 |
| E-18 | `POST /v1/executor/shift/offline` | `{clientActionId}` → `{executor}`; 409/422 defined | no body; flat state | Contract body/response/errors. | P0 |
| E-19 | `POST /v1/executor/offers/{offerId}/accept` | `{clientActionId}` → `{order}` | no body → offer object | Contract. Race loser gets the contract `OFFER_*` error. | P0 |
| E-20 | `POST /v1/executor/offers/{offerId}/decline` | `{clientActionId}` → `{executor}` | no body → offer object | Contract. | P0 |
| E-21 | `POST /v1/executor/locations` | `{clientActionId, points[]}` → 200 (ack body) | `{points[]}` → 204 | Require `clientActionId` (batches are retried from the device buffer), return 200 body. | P0 |

### Ops (admin panel)

| # | Endpoint | Contract | Staging (admin today) | Backend change | Prio |
|---|---|---|---|---|---|
| E-22 | `POST /v1/ops/auth/login` | `{login, password}` → `{challengeToken, method, expiresInSec}`, then `POST /v1/ops/auth/2fa` | `{email, password, totp}` → `{accessToken, expiresIn}` in one step (admin `auth.jsx:38`) | Two-step login per contract (see M-06). | P0 |
| E-23 | `POST /v1/ops/auth/step-up` | → `{accessExpiresAt, sessionExpiresAt, stepUpValidUntil, staff}` | → `{expiresIn}` | Contract response. | P1 |
| E-24 | `GET /v1/ops/executors` | filters `online, mode, verificationStatus, blocked, blockReason, q, limit, cursor` | `regionId, status, cursor, limit` | Contract filters. | P0 |
| E-25 | `GET /v1/ops/executors/live` | `bbox` (required) | `regionId` | Contract `bbox`. | P1 |
| E-26 | `POST /v1/ops/executors/{executorId}/block` | `{reason, note, orderId?}` → `{executor}` | `{reason}` → flat | Contract. | P1 |
| E-27 | `POST /v1/ops/executors/{executorId}/unblock` | `{note}` → `{executor}` | no body → flat | Contract. | P1 |
| E-28 | `GET /v1/ops/orders` | `status, type, source, zoneId, executorId, createdFrom, createdTo, attention, q, sort, limit, cursor` | `regionId, state, type, cursor, limit` | Contract filters. | P0 |
| E-29 | `POST /v1/ops/orders/{orderId}/assign` | `{executorId, expectedVersion, mode, reason}` → `{order}` | `{executorId, expectedVersion}` → flat | Contract. | P1 |
| E-30 | `POST /v1/ops/orders/{orderId}/cancel` | `{reason, expectedVersion, comment}` → `{order}` | no `comment`, flat | Contract. | P1 |
| E-31 | `POST /v1/ops/orders/{orderId}/transition` | `{toStatus, reason, reasonCode, expectedVersion}` → `{order}` | `{action, cashCollected, expectedVersion}` | Contract (target status, not action). | P1 |

### Test endpoints (staging only by design)

| # | Endpoint | Contract | Staging | Backend change | Prio |
|---|---|---|---|---|---|
| E-32 | `POST /v1/test/clock` | `{offsetSec | freezeAt}` → `{serverTime, offsetSec, frozenAt}` | `{advanceMs | setTo}` → `{now}` | Contract. | P1 |
| E-33 | `GET /v1/test/config` | no params → `timeoutsSec, operatorUnlockLimit, intercity, …` | `regionId` required, different fields | Contract (extra fields allowed only if the schema allows them). | P1 |
| E-34 | `GET /v1/test/outbox` | `userId` | `stream, since` | Contract. | P1 |

`GET /v1/me/places` and `DELETE /v1/me/places/{placeId}` match except for G-03/G-04/G-10.

---

## M. Contract operations missing on staging (67, in 9 groups)

| # | Contract operations | Nearest staging equivalent | Backend change | Prio |
|---|---|---|---|---|
| M-01 | `PUT /v1/me/devices/{deviceId}/push-token` `{provider:"expo", token}` | `PUT /v1/me/devices` `{platform, pushToken, locale}` (both apps call this today) | Implement the contract route; keep the old one temporarily for the current builds, remove after the apps migrate. | P0 |
| M-02 | `POST /v1/geo/route` `{from, to}` (GeoPoint) | `GET /v1/geo/route?from=&to=` | Implement POST per contract. Passenger currently falls back to public OSRM when this fails — a working route endpoint removes that. | P0 |
| M-03 | `GET /v1/executor/me`, `PUT /v1/executor/mode`, `POST /v1/executor/orders/{orderId}/actions` (`{action, clientActionId, expectedVersion, …}`) | `GET /executor/profile`, `/shift`, `/vehicles`, `/offers/current`, `/orders/current`; 12 per-action routes `/executor/orders/{id}/arrive|pickup|start|arrive_dropoff|complete|cash_received|no_show|cancel|start_return|return_complete|rate|extras` | Implement the single actions endpoint (actions per `state-machine.json`), `executor/me` aggregate and `mode`. Per-action routes become internal/deprecated. | P0 |
| M-04 | Client order extras: `PATCH /v1/orders/{orderId}/options`, `POST …/rating`, `GET/POST …/messages`, `GET /v1/chat/templates`, `POST …/photos`, `POST …/handover-code/resend`, `POST …/claim`, `POST …/complaint`, `GET /v1/support/contact` | `/orders/{id}/rate`, `/chat`, `/chat/templates`, `/photos` (+ upload-url), `/handover-code`, `/complaints` | Rename/reshape to contract routes and bodies; add `options`, `claim`, `support/contact`. | P0 (messages, rating, support) / P1 |
| M-05 | Profile & geo data: `PATCH /v1/me`, `PATCH /v1/me/places/{placeId}`, `POST /v1/auth/telegram`, `DELETE /v1/me/telegram`, `GET /v1/geo/zones`, `GET /v1/geo/landmarks`, `GET /v1/geo/map-manifest` | `/ops/catalog/zones` (ops only) | Implement. `map-manifest` tells the apps which MapLibre style/tiles to use (decision 3) — needed before release. | P0 (me, map-manifest) / P1 |
| M-06 | Ops auth & tools: `POST /v1/ops/auth/2fa`, `/renew`, `/logout`; `GET /v1/ops/executors/{executorId}`, `POST …/verification`; `GET /v1/ops/complaints`, `GET …/{complaintId}`, `POST …/status`; `GET/POST /v1/ops/landmarks`, `PATCH/DELETE …/{landmarkId}`; `GET/PUT /v1/ops/zones/{zoneId}`; `GET /v1/ops/audit`; `GET /v1/ops/orders/{orderId}/evidence-export`; `POST …/dispute`, `…/dispute/resolve`, `…/handover-code/unlock` | `/ops/me`, `/ops/skills/queue`, `/ops/skills/{id}/decision`, `/ops/executors/{id}/documents/{docId}` (admin calls these today), `/ops/disputes/*`, `/ops/catalog/zones` | Implement contract ops routes; executor verification goes through `POST /v1/ops/executors/{executorId}/verification`. Operator profile comes from the login/2fa response. | P0 (auth, executor verification) / P1 |
| M-07 | Intercity (client): `POST /v1/intercity/requests`, `GET …/{requestId}`, `POST …/cancel`, `GET …/bids`, `POST …/bids/{bidId}/accept|reject`; executor: `GET /v1/executor/intercity/requests`, `POST …/{requestId}/bids`, `POST /v1/executor/bids/{bidId}/withdraw` | `/v1/orders/{id}/bids`, `/orders/{id}/bids/{bidId}/accept`, `/orders/{id}/raise-price`, `/executor/bid-requests`, `/executor/bid-requests/{id}/bid`, `DELETE /executor/bids/{id}` | Implement contract request/bid model (bargaining only intercity/rideshare; taxi fixed-price — decided 22.10.2026). | P1 |
| M-08 | Rideshare trips/bookings: `GET /v1/executor/policies/rideshare-driver`, `POST …/accept`; `GET/POST /v1/executor/trips`, `GET/PATCH …/{tripId}`, `POST …/{tripId}/actions`, `POST /v1/executor/bookings/{bookingId}/actions`; client `GET /v1/trips`, `GET /v1/trips/{tripId}`, `POST …/bookings`, `GET /v1/bookings/{bookingId}`, `POST …/cancel` | `/v1/intercity/trips`, `/intercity/bookings/*`, `/executor/intercity/trips/*`, `/executor/intercity/bookings/{id}/board|confirm|decline|no_show|rate` | Implement contract paths; actions endpoints instead of per-action routes; policy consent before first trip. Behind the rideshare feature flag. | P1 |
| M-09 | Test harness: `POST /v1/test/deps`, `POST /v1/test/faults`, `POST /v1/test/reset`, `DELETE /v1/test/clock` | `GET /v1/test/clock`, `/test/otp`, `/test/handover-code`, `/test/jobs/run-due` | Implement; all `/v1/test/*` only when `env=staging` (contract `x-staging-only`). | P1 |

---

## X. Missing in both (needed for store release)

| # | What | Why | Proposal (contract 0.5, ask S.I.A/Edit to add) | Prio |
|---|---|---|---|---|
| X-01 | **Account deletion** — **now in contract 0.5.0-draft (05.12.2026); backend pending, not on staging** | Apple 5.1.1(v) and Google Play require in-app deletion plus a web deletion path; the passenger "Hisobni o‘chirish" button only logs out today | Added to the contract (see "Contract 0.5.0-draft additions" below): `requestDeletionOtp`, `requestAccountDeletion`, `getAccountDeletion`, `cancelAccountDeletion`, `startPublicDeletionRequest`, `confirmPublicDeletionRequest`, `opsListDeletionRequests`, `opsGetDeletionRequest`, `opsExpediteDeletionRequest`. 30-day grace period [ДОП], blockers (409), pg-boss purge job, orders/financial records kept anonymised. Backend spec: `tz-backend-superapp.md` §6.10. | P0 |
| X-02 | **Store-review login** | Reviewers can't receive SMS OTP; `/v1/test/otp` must not exist in production | Production allow-list of review phone numbers with a fixed OTP (config, not code), rate-limited, audit-logged, mapped to a sandbox region so no real driver gets orders. | P0 |
| X-03 | **Privacy/legal URLs & consent** | Stores need privacy policy URL; apps must record consent | `GET /v1/legal` (current policy/terms versions + URLs, uz/ru) and consent version in `otp/verify`; host pages on `driveuz.uz/legal`. | P1 |


### Contract 0.5.0-draft additions (account deletion) — all missing on staging, status: **in contract 0.5, backend pending**

Contract folder: `/workspace/zoomer/contract` (version 0.5.0-draft; the comparison above is against 0.4.2). Spec for the backend developer: `/workspace/zoomer/tz-backend-superapp.md` §6.10 and `api-ws-contract-draft.md` §4.14. The apps follow the contract: use these endpoints, do not invent others.

| # | Method and path | operationId | Notes for the backend |
|---|---|---|---|
| X-01a | `POST /v1/me/deletion/otp` | `requestDeletionOtp` | SMS OTP for the number in the token, single-use, valid only for deletion; SMS counter shared with `requestOtp` (≤ 10/day per phone) |
| X-01b | `POST /v1/me/deletion` | `requestAccountDeletion` | `{otp: {requestId, code}, reason?, comment?}` + `Idempotency-Key` → `201 {deletion}`; blockers → `409 DELETION_BLOCKED_ACTIVE_ORDER / _DEBT / _DISPUTE / _PARTNER_OWNER` (all in `details.blockers`), `409 DELETION_ALREADY_REQUESTED` |
| X-01c | `GET /v1/me/deletion` | `getAccountDeletion` | `{deletion \| null, blockers[]}` — status and blocker preview for the delete screen |
| X-01d | `DELETE /v1/me/deletion` | `cancelAccountDeletion` | `204`; `409 DELETION_NOT_PENDING` when none or already purging |
| X-01e | `POST /v1/public/deletion-requests`, `POST /v1/public/deletion-requests/{requestId}/confirm` | `startPublicDeletionRequest`, `confirmPublicDeletionRequest` | Web page `https://driveuz.uz/account/delete` (no token, CORS only for that origin, same OTP mechanics, same blockers, `Idempotency-Key` on confirm) |
| X-01f | `GET /v1/ops/deletion-requests[/{id}]`, `POST /v1/ops/deletion-requests/{id}/expedite`, `POST /v1/ops/deletion-requests/{id}/cancel` | `opsListDeletionRequests`, `opsGetDeletionRequest`, `opsExpediteDeletionRequest`, `opsCancelDeletionRequest` | supervisor/admin, step-up on expedite and cancel; cancel only at the user's request after identity verification (`verificationMethod` + `note`); audit `account_deletion_cancelled_by_support` |
| X-01g | WS `account.deletion` (with `seq`); `403 ACCOUNT_DELETION_PENDING` for restricted sessions; `executor.state` reason `account_deletion_pending`; close code `4403` on all other sessions at request and on all sessions at purge; `GET /v1/test/config → accountDeletion` | — | Session rule: while `scheduled`/`on_hold` only view + cancel are allowed (`state-machine.json#/accountDeletion/sessionRule`) |

Staging-vs-contract numbering above (58 items) is unchanged; X-01a…g are sub-items of X-01.

---

## S. Staging-only operations (203) — not used by 0.4.2 apps

Keep them on the backend, but the apps must not call them until they are in the contract (0.5). Groups: `/v1/market/*` (12), `/v1/partner/*` (31), `/v1/payments/*` (10, Click/Payme/cards/debts), `/v1/ops/*` extra (71: catalog, partners, payments, settlements, ledger, disputes, skills, intercity routes, market orders), `/v1/executor/*` extra (45: profile, documents, vehicles, skills, balance, payouts, per-action routes, bid-requests, intercity), `/v1/orders/*` extra (14: bids, chat, extras, items, raise-price), `/v1/intercity/*` (10), `/v1/disputes` (2), `/v1/field-services/items` (1), `/v1/me/devices` (1, see M-01), `/v1/geo/route` GET (1, see M-02), `/v1/test/*` extra (4), `/health/ready` (1).

Ask for the backend developer: send S.I.A/Edit the list of staging-only endpoints you want the apps to use, so they can be specified in contract 0.5 (`tz-backend-superapp.md` already covers market, partner, payments, ops catalog). Executor documents/vehicles/skills are needed by driver onboarding — propose them first.
