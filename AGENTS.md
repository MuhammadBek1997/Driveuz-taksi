# DriveUz — root AGENTS.md (Cursor Agent mode)

> v2 · 05.12.2026 · written from a read-only copy of `D:\www\Projects\zoomer`; decisions below are final (S.I.A, delegated by Muhammad, 05.12.2026).
> Target location: `D:\www\Projects\zoomer\AGENTS.md`. Per-app files live next to each app.
> Product name is **DriveUz** (formerly Zoomer / Good Drive). Code, bundle ids and slugs still say `zoomer` / `good-drive` — do **not** rename them unless asked (store ids are hard to change).

## 0. Locked decisions (rules, not suggestions)

1. **Contract 0.4.2 is the source of truth.** Apps follow the contract; where the running backend differs, the backend is changed (see `staging-vs-contract.md`), not the client contract. Domain is **`api.driveuz.uz`** everywhere (production `https://api.driveuz.uz`, staging `https://api.staging.driveuz.uz`, WS `wss://…/v1/ws`), including the contract.
2. **Driver app stays Expo / React Native (dev build), no rewrite.** Background location + Android foreground service live in a **native Kotlin Expo Module** inside the driver app (`driver/modules/driveuz-location/`); iOS uses Background Modes `location` (`UIBackgroundModes: ["location"]`). `driver/native/` (SwiftUI demo, empty Gradle shell) is **not** the path forward — don't build on it.
3. **MapLibre in every app**: `@maplibre/maplibre-react-native` on mobile, MapLibre GL JS on web. `react-native-maps` and any Google Maps API key are removed and must not come back.
4. **Dizayn majburiy va bitta — `docs/design-system.md`.** Barcha ilovalar (passenger, driver, kuryer, partners) AYNAN shu uslubда: taksi = Yandex Go, marketplace = Yandex Market, brend sarig'i `#FFCE3A` (Yandex sarig'iga yaqin), iliq oq fon, yumshoq soya/radius. Rang faqat `theme.tsx` tokenidan — komponentда yangi hex yo'q; sariq tugмада doim qora matn. `.claude/rules/dizayn.md` buni avtomatik majbur qiladi. O'zingdan boshqa uslub/rang to'qima.

You are working in a small superapp codebase (taxi, delivery, marketplace, intercity, car ferrying "peregon", cargo) for Yangiyer and Khavast, Uzbekistan. Write code the way a senior mobile/web team would: typed, small, tested, contract-driven, no surprises.

## 1. Repository map (what actually exists today)

This is **one git repo with independent npm projects**. There is **no root `package.json`, no workspaces, no Turborepo, no shared packages**. Run every command inside the app folder.

| Folder | What it is | Stack (from package.json) | Status |
|---|---|---|---|
| `passenger/` | Client app (taxi, market, intercity, peregon, cargo) | Expo SDK **58.0.25**, RN **0.88.1**, React 19.3, TS 6.0, MapLibre RN 11.5 | Most advanced. Real API for auth/geo/fares/orders, rest is demo data. |
| `driver/` | Executor app (taxi + courier + cargo) | Expo SDK **57.0.14**, RN **0.86.2**, React 19.2.3, TS 6.0, react-native-maps 1.29 (→ MapLibre, decision 3) | Clickable prototype. No real auth, no API except push registration. **The** driver app (decision 2). |
| `driver/native/` | SwiftUI demo (`ios/`) + empty Android Gradle scaffold (`android/`, no sources) | Swift / Kotlin | Legacy, not the path forward. Read-only; removal is a roadmap step. |
| `partners/native/` | Partner (shop/pharmacy) mobile app | Expo SDK 57, RN 0.86.2, TS 5.9 | Local mock data only. |
| `partners/desktop/` | Partner desktop app | Electron 33 + Vite 6 + React 19.2.3, TS 5.9 | Local mock data only. |
| `taksiadmin/` | Admin / ops panel | Vite 8 + React 19.2 + react-router 7 + i18next 26, **plain JS (JSX)** | Static mock UI; API client exists but pages don't use it. |
| root `*.md` | Specs and notes: `tz-backend.md`, `tz-backend-superapp.md`, `mobile-architecture-draft.md`, `figma-gaps-analysis.md`, `kamchiliklar.md` (design gaps, Uzbek) | — | Read before touching a feature. |
| root `zoomer-admin.md`, `zoomer-mobile.md` | Claude Code sub-agent definitions (front-matter + prompt). They belong in `.claude/agents/`. | — | Partly outdated (see §7). |
| root `backend-secrets.env`, `figma-token.env` | Local secrets (git-ignored by root `.gitignore`) | — | **Never read, print, copy or commit.** |

The backend is **not in this repo**. Apps call `https://api.driveuz.uz` (hard-coded). Today that host answers `{"env":"staging"}` and serves a different API (`superapp-backend 0.1.0`, public spec at `https://api.driveuz.uz/openapi.yaml`); the differences from the contract and the backend work to close them are in `staging-vs-contract.md`. A raw IP host `https://104-248-28-168.sslip.io` appears in `passenger/scripts/fetch-otp.mjs` — replace with `api.staging.driveuz.uz`.

Planned (not done, don't start without being asked): pnpm + Turborepo monorepo `apps/*` + `packages/{contract,api-client,tokens,ui,i18n}` — see `/workspace/zoomer/existing-code-review.md` §4 on Jarvis's box.

## 2. API contract — source of truth

- Contract **0.4.2-draft**: OpenAPI 3.1 `openapi.yaml`, AsyncAPI 3.0 `asyncapi.yaml` (WS `/v1/ws`, ops WS `/v1/ops/ws`), `state-machine.json`, `schemas/*.json`. It currently lives outside this repo (Jarvis's box `/workspace/zoomer/contract/`). Ask Muhammad to copy it into `contract/` in this repo; until then, ask for the relevant snippet instead of guessing.
- Product specs: `tz-backend.md` (taxi/intercity, contract 0.4.x) and `tz-backend-superapp.md` (taxi, delivery car/moto/cargo, marketplace, tire repair, peregon, bargaining mode, rideshare; endpoints there are **described only, not yet in the contract**).
- Rules:
  - Never invent endpoints, fields, enums or error codes. If the contract and the running backend disagree, stop and report it — do not "fix" it on the client silently.
  - Every request sends the contract headers: `Accept-Language` (`uz`/`ru`), `X-App-Version`, `X-Platform`, `X-Device-Id`, `X-Request-Id`. (Target — no app does this yet.)
  - Mutations that the contract marks idempotent send `Idempotency-Key` / `clientActionId` that is **generated once per user action and reused on retry**.
  - Optimistic concurrency: send `expectedVersion` from the last server state.
  - Errors use the envelope `{ error: { code, message, details, traceId } }`. Branch on `error.code`, show `error.message` (already localized by `Accept-Language`).
  - 429: wait `Retry-After` seconds (also `retryAfterSec` in the body); otherwise exponential backoff with jitter.
  - Realtime is **plain WebSocket per AsyncAPI** — not socket.io (socket.io-client is installed in both Expo apps but unused; don't build on it).
  - Order/trip state comes from the server (`state-machine.json`). The client never advances an order on its own.

### Known drift between apps and contract 0.4.2 (do not copy these patterns)

| App call (today) | Contract 0.4.2 |
|---|---|
| `POST /v1/auth/otp/request` → `{challengeId, retryAfterSec}`; verify sends `{challengeId, code, audience}` | verify requires `{requestId, phone, code, deviceId}` |
| `PUT /v1/me/devices` `{platform, pushToken, locale}` (passenger + driver) | `PUT /v1/me/devices/{deviceId}/push-token` `{provider, token}` |
| `GET /v1/geo/route?from=&to=` | `POST /v1/geo/route` |
| `GET /v1/geo/reverse?at=` | `GET /v1/geo/reverse?lat=&lng=` |
| `POST /v1/fares/estimate` `{serviceType, from, to}` with `{lat, lon}` | `{type, pickup: PlaceInput, dropoff: PlaceInput}` with `LatLng` |
| `POST /v1/orders/{id}/cancel` `{reason, expectedVersion}` | also requires `clientActionId` |
| Error parsing reads top-level `data.message` / `data.code` | `data.error.message` / `data.error.code` |
| Admin: `/v1/ops/me`, `/v1/ops/skills/queue`, `/v1/ops/skills/{id}/decision`, `/v1/ops/executors/{id}/documents/{docId}` | not in contract (contract has `/v1/ops/executors/{id}/verification`); ops login is `{login, password}` then `/v1/ops/auth/2fa`, admin sends `{email, password, totp}` |
| Base URL hard-coded `api.driveuz.uz` (currently the staging env) | servers `api.driveuz.uz` / `api.staging.driveuz.uz` — config per build profile |

The passenger and admin code was written against the deployed staging backend. **Rule (decision 1): migrate the client to the contract shape.** While the backend still speaks the old shape, keep the adaptation in one place (`services/*` mappers), never in screens, and mark it `// TODO(staging-drift: <item id in staging-vs-contract.md>)` so it can be deleted when the backend is fixed. Never add calls to staging-only endpoints (market, partner, payments, ops catalog, disputes…) — they are not in 0.4.2; they enter contract 0.5 first. Account deletion is missing from both (store blocker, see `store-readiness.md`).

## 3. Shared conventions (all apps)

**Language & typing**
- TypeScript `strict` everywhere (admin is JS today; new admin files go in TS only after the migration is approved). No `any`, no `as never`/`as any` casts to silence errors, no `@ts-ignore`. Prefer `unknown` + narrowing.
- Typed navigation: a `ParamList` per navigator; no `useNavigation<any>()`.
- No business logic in screens. Order of layers: `services/` (HTTP, pure) → hooks (`useXxx` with React Query) → screens/components.

**State**
- Server state: **@tanstack/react-query** (installed in both Expo apps, currently unused — start using it for every new API call). Client/UI state: **zustand** (already used). Do not add Redux/MobX/Context stores.
- Never pass server entities (orders, tokens) through navigation params; pass ids and read from the query cache.

**Errors & network**
- One API client per app with: base URL from config (`app.config` / env), auth header, single-flight token refresh, contract headers, error mapping to a typed `ApiError { status, code, message, traceId }`.
- Every screen that loads data handles loading / empty / error / offline states (components exist in `src/ui/states.tsx` and `src/ui/offline.tsx`). Users are on weak rural networks.
- Never swallow errors silently except for genuinely optional work (e.g. push registration) — and comment why.

**i18n (uz / ru)**
- Primary language Uzbek Latin (`uz`), second Russian (`ru`). Use the correct apostrophes `oʻ gʻ` (U+02BB) in new copy.
- No user-visible string literals in components. Today each app has its own ad-hoc dictionaries (see per-app files); add keys there, in **both** `UZ` and `RU`, until a shared i18n package exists.
- Money: format via one helper (`som()` in mobile theme files) — thousands separated by a (non-breaking) space, suffix `soʻm` / `сум`, never `UZS` in UI. Amounts are integers in UZS.

**UI**
- Figma is the source of truth. Use the **Figma MCP** (`get_design_context`, `get_screenshot`, variables) for the exact frame before building or changing a screen, and implement it 1:1 (spacing, radii, type, states). If a frame or state is missing, do not invent one — add it to `kamchiliklar.md` / `figma-gaps-analysis.md` and ask.
- Colors, radii, spacing, typography come from theme tokens (`useTheme()` / `usePaint()` in mobile, CSS variables in web). **No new hex literals in components.**
- Accessibility: touch targets ≥ 44 pt, `accessibilityRole`/`accessibilityLabel` on icon buttons, contrast AA.

**Maps & location**
- **MapLibre only** (decision 3): `@maplibre/maplibre-react-native` in Expo apps, MapLibre GL JS in web apps. No `react-native-maps`, no Google/Yandex map SDKs or keys.
- Don't fight the user's map gestures: never animate/recenter the camera while the user is panning; recenter only on explicit action ("my location" button) or when a new route/target arrives. Pattern exists in both `LiveMap.tsx` files (`useMapPan`, `userInteraction` / `programmatic` flags) — reuse it.
- Default region is Yangiyer/Khavast, not Tashkent (current code defaults to Tashkent — fix when touching).
- No public OSM/OSRM/Nominatim/Esri endpoints in production paths (passenger uses them as fallbacks today) — routing/geocoding go through the backend `/v1/geo/*`.
- Ask for location permission with a pre-permission explanation screen; handle "denied" and "approximate" states.

**Security**
- Tokens: `expo-secure-store` on mobile (not installed yet — needs approval), never AsyncStorage; httpOnly cookie or memory on web, not `localStorage`.
- No secrets in code, `app.json`, or git. Config via `app.config.ts` + EAS env/secrets; web via `import.meta.env` (`VITE_*` is public — no secrets there).
- No PII (phone, name, exact location, OTP, handover codes, tokens) in logs, analytics, crash reports or test fixtures.
- Demo/dev bypasses must be behind `__DEV__` (mobile) or `import.meta.env.DEV` (web) and must not ship in release builds.
- Release builds are never signed with `debug.keystore`.

## 4. Commands (per app; there is no root runner)

| App | dev | typecheck | lint | test | build |
|---|---|---|---|---|---|
| passenger | `npm start` (dev client), `npm run start:lan` | `npx tsc --noEmit` (no script) | none | none | `eas build -p android --profile preview` / `development` / `production`; local `npm run apk:debug` |
| driver | `npm start` | `npx tsc --noEmit` (no script) | none | none | `eas build --profile …` (eas.json present) |
| partners/native | `npm start` | `npx tsc --noEmit` (no script) | none | none | no `eas.json` |
| partners/desktop | `npm run dev`, `npm run app` (Electron) | `npx tsc --noEmit` | none | none | `npm run build` (renderer only; no packager) |
| taksiadmin | `npm run dev` | n/a (JS) | `npm run lint` | none | `npm run build` |

Baseline measured 05.12.2026 on a clean `npm ci`: tsc — driver 0, passenger 9 errors (all in unused legacy `src/screens/**`), partners 0/0; admin lint 6 errors (unused `React` imports); both web builds succeed.

## 5. Definition of done (every change)

1. Scope matches the request; no drive-by refactors or renames.
2. `npx tsc --noEmit` passes with **no new errors** in the touched app; admin: `npm run lint` and `npm run build` pass.
3. New/changed API calls match the contract (or the drift is reported, not hidden).
4. Loading/empty/error/offline states present; strings in `UZ` and `RU`; colors from tokens.
5. No secrets, no PII in logs, dev bypasses guarded.
6. Tested on a real Android device or emulator for mobile UI changes (say if you couldn't).
7. Summary lists changed files, why, and anything left open.

## 6. Prohibitions — ask Muhammad first

- **No new dependencies** (npm, CocoaPods, Gradle) and no SDK upgrades without approval. Use `npx expo install` (not `npm i`) for Expo packages once approved.
- **No destructive git**: no `reset --hard`, `push --force`, `rebase` of pushed branches, `clean -fd`, branch deletion, history rewrites. Don't commit unless asked.
- Don't edit generated/native output: `android/` (incl. `app/.cxx`, `.kotlin`, `local.properties`), `ios/`, `dist/`, `.expo/`, `node_modules/`, `package-lock.json` by hand. Prefer config plugins / `app.json` over editing `android/`.
- Don't touch another app's folder from a task scoped to one app. Don't change the backend or the contract from the client side.
- Don't open, print or move `*.env` files, keystores, `google-services.json`.
- Don't delete legacy code you think is dead without listing it and asking (see audit).

## 7. Notes on existing agent files

- Old `driver/AGENTS.md`, `driver/native/README.md` and `zoomer-mobile.md` say the real driver app is native Kotlin/Swift. **Superseded by decision 2** — replace them with the new driver/AGENTS.md; native code is only allowed inside the Expo Module `driver/modules/driveuz-location/`.
- `passenger/AGENTS.md` points to Expo **v57** docs, but passenger is on **SDK 58**. Use https://docs.expo.dev/versions/v58.0.0/ for passenger and v57 for driver/partners.
- `zoomer-mobile.md` / `zoomer-admin.md` sub-agents: native-driver claim is obsolete (decision 2); otherwise their rules (no PII in logs, validate money inputs, check build after changes, think about weak networks) are merged here.
- `CLAUDE.md` files contain only `@AGENTS.md` — keep that, so Claude Code and Cursor read the same rules.

Per-app details: `passenger/AGENTS.md`, `driver/AGENTS.md`, `partners/AGENTS.md`, `taksiadmin/AGENTS.md`. Known issues: `code-audit.md`.

## 8. Release & store compliance (all apps — details per app and in `store-readiness.md`)

- **Accounts:** every app that lets people sign up (passenger, driver, partners) needs real in-app account deletion (not logout) plus a public web deletion page for Google Play; backend endpoint goes into contract 0.5. Privacy policy URL is required in both stores and inside the apps.
- **Signing:** Android release = EAS-managed upload key + Play App Signing; never `debug.keystore`. iOS = EAS-managed distribution certificate + provisioning. Credentials never in git.
- **Platform floors (checked 05.12.2026):** Google Play — new apps/updates must target **API 36** (Android 16) since 31.08.2026 (current RN defaults already give `targetSdk 36`; don't lower it). App Store — uploads must be built with **Xcode 26 / iOS 26 SDK** since 28.04.2026 (use an EAS image with Xcode 26).
- **Permissions:** request only what the feature needs, with a pre-permission explanation; purpose strings in uz/ru/en. Background location and foreground-service location exist **only in the driver app**.
- **Privacy disclosures:** Play Data safety and Apple App Privacy must match what the code actually sends (location, phone, name, photos/documents, device id, push token, crash data). Update them in the same PR that adds a new data flow.
- **No tracking:** no ad SDKs or cross-app tracking → no ATT prompt; if that ever changes, ask first.
- **Web/desktop:** admin and partner desktop releases go through CI build + env-based config + CSP/HTTPS; Electron builds are code-signed (Windows Authenticode) before distribution.

