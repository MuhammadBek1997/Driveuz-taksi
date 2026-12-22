# driver/ — DriveUz executor app (taxi · courier · cargo) · AGENTS.md

> v2 · 05.12.2026. Target: `D:\www\Projects\zoomer\driver\AGENTS.md` (replaces the old "native Kotlin/Swift" file). Keep `CLAUDE.md` = `@AGENTS.md`. Also replace `driver/native/README.md` with a one-line "legacy, see AGENTS.md".
> Read the root `AGENTS.md` first (locked decisions §0, contract §2, conventions §3).

## 0. Rules from the locked decisions

- **This Expo / React Native app is the driver app.** It runs as a **dev build** (`expo-dev-client`), not Expo Go. No rewrite: improve and split the existing code.
- **Background location + foreground service = native Kotlin Expo Module** at `driver/modules/driveuz-location/` (Expo Modules API, `expo-module.config.json`, Kotlin in `android/src/main/java/uz/driveuz/location/`, Swift stub in `ios/`). It is autolinked as a local module; JS API in `driver/modules/driveuz-location/index.ts`. iOS uses Background Modes `location` (+ `CLLocationManager` with `allowsBackgroundLocationUpdates`) — implemented in the same module's Swift side.
- **`driver/native/` is legacy** (SwiftUI demo `native/ios`, empty Gradle shell `native/android` with no `app/` module, `native/tools/gen_copy.py`). Don't read it for patterns, don't extend it. Deleting it is a roadmap step.
- **Map = MapLibre** (`@maplibre/maplibre-react-native`, same version line as passenger). `react-native-maps` and the placeholder Google key (`AndroidManifest.xml:23`) are removed.
- **API = contract 0.4.2 executor endpoints** on `api.driveuz.uz` (staging `api.staging.driveuz.uz`).

## 1. Stack (package.json, verified with `npm ci`)

- **Expo SDK 57.0.14**, React Native **0.86.2**, React **19.2.3**, TypeScript **~6.0.3** (`strict: true`). Docs: https://docs.expo.dev/versions/v57.0.0/. Passenger is on SDK 58 — align both on one SDK (roadmap) before sharing native code.
- Navigation: React Navigation 7 (`native-stack`); tabs are custom `ui/DriverTabs.tsx`.
- State: `zustand` 5 (no persistence yet). `@tanstack/react-query` provider in `App.tsx`, no queries yet — use it for all server state.
- HTTP: `axios` (`src/services/api.ts`).
- Today also: `react-native-maps` 1.29 (to remove), `expo-location` 57, `expo-notifications`, `expo-image-picker`, `expo-haptics`, `expo-blur`, `react-native-svg`, `reanimated` 4.5, `gesture-handler` 3.2, `netinfo`, Inter fonts.
- Unused, to remove: `socket.io-client` (contract WS is plain WebSocket), `react-native-webview`.
- Approved additions (each still goes in its own roadmap step): `expo-dev-client`, `@maplibre/maplibre-react-native`, `expo-secure-store`, `expo-build-properties` (if needed for SDK levels), `expo-crypto` (UUIDs). Anything else: ask.

## 2. Folder structure

```
App.tsx                         providers; registerPush when token set
modules/driveuz-location/       ★ (to create) Kotlin/Swift Expo Module: bg location + FGS
src/navigation/index.tsx        token ? Main : Auth
src/navigation/AuthNavigator    Join → CourierJoin → Review
src/navigation/MainNavigator    Home, Profile, Offer, Pickup, Trip, Cash, Earn, NewRide, Bids, Courier*, StorePickup,
                                Drop, Code, CourierEarn, CargoAsk/Check/Done
src/flows/good/Drive.tsx        LIVE: all 21 screens in one 561-line file (split per roadmap)
src/services/api.ts, push.ts    axios instance (API_URL hard-coded → config), push registration
src/store/authStore.ts          token + driver (memory only → SecureStore)
src/store/prefsStore.ts         dark mode; useWork (mode/vehicle/online — unused by Drive.tsx)
src/hooks/useLocation.ts        foreground watcher (legacy HomeScreen only; has an unmount leak)
src/ui/                         theme.tsx (tokens + som), fonts.tsx, components.tsx, states.tsx, offline.tsx,
                                LiveMap.tsx, mapChrome.tsx, DriverTabs.tsx
android/                        prebuild output — to be removed from git (CNG), never hand-edited
native/                         legacy (see §0)
```

Dead code (~2 570 lines, not imported): `src/screens/**`, `src/flows/{WorkFlow,PartnerFlow,GapsFlow}.tsx`. Don't extend; delete in the dead-code step.

Target layout (apply to new code): `src/features/{onboarding,shift,offers,trip,courier,cargo,intercity,earnings}/{screens,hooks,components}/`, one screen per file; `src/services/executor.ts`, `src/services/ws.ts`; location JS glue in `src/features/shift/location.ts` calling the module.

## 3. Commands

| Task | Command | Note |
|---|---|---|
| Dev | `npx expo start --dev-client` (add `"start": "expo start --dev-client"`) | needs a dev build installed: `eas build -p android --profile development` |
| Native run | `npm run android` / `npm run ios` | regenerates native projects from config (CNG) |
| Typecheck | `npx tsc --noEmit` → add `"typecheck"` script | baseline **0 errors** — keep it at 0 |
| Lint / tests | to add (`lint`, `test`: eslint-config-expo, jest-expo + RNTL) | roadmap P1 |
| EAS | `eas build -p android --profile development\|preview\|production`, `eas submit -p android` | `extra.eas.projectId` must be set (`eas init`) — missing today |
| Module | `npx create-expo-module@latest --local driveuz-location` (once, in the module step) | |

## 4. Code conventions

- Root §3 applies. Specific rules:
  - **No demo paths in release code.** Today: login = "Liniyaga chiqish" → `setAuth('demo')` (`Drive.tsx:88-90`), fake offer after 6 s (`Drive.tsx:133`), 401 handler skips `token === 'demo'` (`services/api.ts:21-26`). Replace with real flows; any dev shortcut must be behind `__DEV__`.
  - Executor endpoints (contract 0.4.2): `GET /v1/executor/me`, `POST /v1/executor/shift/online|offline` (`clientActionId`, `location`, `mode`), `PUT /v1/executor/mode`, `POST /v1/executor/offers/{offerId}/accept|decline` (`clientActionId`), `POST /v1/executor/orders/{orderId}/actions` (`clientActionId`, `expectedVersion`), `POST /v1/executor/locations` (`clientActionId`, `points[]`), intercity `GET /v1/executor/intercity/requests`, `POST …/bids`, `POST /v1/executor/bids/{bidId}/withdraw`, trips/bookings `…/actions`, `GET/POST /v1/executor/policies/rideshare-driver(/accept)`. WS `/v1/ws` per `asyncapi.yaml` (`order_offer`, `order_offer_revoked`, `order_status`, `executor_state`, …).
  - Offers: countdown from server `expiresAt` + server time offset; handle `OFFER_TAKEN`, `409`, expired offers.
  - Order/trip actions are server-confirmed (pending UI → apply returned state/version). Never advance state locally.
  - Offline: executor actions (arrived/picked up/boarded) go to a persisted queue with their `clientActionId` and replay in order; respect `Retry-After` on 429. New orders are never queued.
  - Types: no `useNavigation<any>()` (66 `any` today); typed param lists.

## 5. i18n

- Today: no i18n; all `Drive.tsx` strings are hard-coded Uzbek; `registerPush('uz')` hard-codes locale.
- Rule: new/edited screens use `src/i18n/copy.ts` (`UZ`, `RU` required; same `Lang` type as passenger) and `t(lang, key)`. Pass the user language to push registration and `Accept-Language`.

## 6. UI rules

- Figma 1:1 via Figma MCP. `kamchiliklar.md`: offline, waiting, "arrived" and between-trips screens are not drawn — don't invent them; list them.
- Tokens: `src/ui/theme.tsx` (`lightColors`/`darkColors`, accent `#FF5A36`); no new hex in components; `StyleSheet.create` for static styles.
- Primitives: `Text` from `ui/fonts.tsx`; `Screen`, `Button`, `Field`, `Header`, `Card`, `Segment`; `StateCard`/`Loading`.
- In-car use: primary actions ≥ 48 dp, one-thumb reachable, high contrast (night mode via tokens).

## 7. Maps & geolocation

- **MapLibre** `LiveMap` (port from `passenger/src/ui/LiveMap.tsx`): same gesture contract — `onRegionWillChange` with `userInteraction` → `useMapPan.panning`, `MapChrome` fades while panning, camera moves only on explicit "Mening joylashuvim", new target or route. Follow-mode only during an active trip and it turns off as soon as the user pans; a "recenter" button turns it back on.
- Default region Yangiyer/Khavast (not Tashkent). Tiles/styles from config (own tile host, decision in infra); no public tile servers in release.
- **Background location (module `driveuz-location`):**
  - Android: a `Service` with `android:foregroundServiceType="location"`, permissions `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `POST_NOTIFICATIONS`; `startForeground(id, notification, FOREGROUND_SERVICE_TYPE_LOCATION)`; FusedLocationProviderClient with priority/interval by state (on trip: high accuracy, 3–5 s / 10 m; online idle: balanced, 15–30 s / 50 m). The service starts **only from a user action** (going online) while the app is in the foreground, stops on offline/logout/token loss, and shows a persistent notification ("DriveUz: siz liniyadasiz").
  - Points are batched (≤ contract max per request) and sent to `POST /v1/executor/locations` with `clientActionId`; on failure kept in a bounded on-disk buffer (drop points older than the contract window); stop sending on 401 and emit an event to JS.
  - JS API: `start(options)`, `stop()`, `getStatus()`, `addListener('location' | 'error' | 'stopped')`, `requestPermissions()` returning foreground/background state. Manifest entries come from the module's config plugin (`app.plugin.js`), not from editing `android/`.
  - iOS: `UIBackgroundModes: ["location"]` via `app.json` `ios.infoPlist`, `allowsBackgroundLocationUpdates = true`, `pausesLocationUpdatesAutomatically = false`, `activityType = .automotiveNavigation`, `showsBackgroundLocationIndicator = true`; request When-In-Use first, then Always.
  - Permission UX: explanation screen (prominent disclosure, exact text in `store-readiness.md`) → foreground prompt → second explanation → background ("Allow all the time"). If background is denied the driver can still work while the app is open — show a persistent warning.
  - Battery: no `BestForNavigation` while idle; respect Doze; no wake locks beyond the FGS.
- `src/hooks/useLocation.ts` unmount leak: if you reuse it, remove the subscription when `watchPositionAsync` resolves after unmount.

## 8. Security

- Tokens in `expo-secure-store` (access + refresh); profile in memory/AsyncStorage; logout and account deletion clear both.
- Driver documents and photos are PII: upload only via contract endpoints, strip EXIF GPS, never log URIs.
- No PII or coordinates in logs/crash reports (coordinates are personal data of the driver).
- Release signing via EAS credentials; `allowBackup: false`.

## 9. Release & store compliance (driver)

- **Background location (Play):** Permissions Declaration Form for `ACCESS_BACKGROUND_LOCATION` describing **one** feature ("sharing the driver's live position with the dispatch system and the passenger while the driver is online / on a trip"); ≤ 30 s video showing the prominent disclosure, the runtime prompt and the feature working in the background. Prominent disclosure screen must appear before the system prompt.
- **Foreground service (Play, Android 14+):** declare `TYPE_LOCATION`, use case "Background Location Updates: Navigation / ride tracking", impact if deferred/interrupted, video of the user going online.
- **iOS:** purpose strings `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription` (uz/ru/en wording in `store-readiness.md`), `NSCameraUsageDescription` / `NSPhotoLibraryUsageDescription` for documents; Background Modes → Location updates; review notes explain why Always is needed.
- **Account deletion:** in-app "Delete account" calling the contract endpoint (to be added in 0.5) + web deletion link; explain retained data (completed trips, payouts for tax/legal periods).
- **Privacy labels:** precise location (incl. background), phone, name, photos (documents, car), driver license/ID data, device id, push token, crash diagnostics — linked to identity, not used for tracking.
- **Signing / SDK:** EAS upload key + Play App Signing; `targetSdk 36` (RN default; don't lower); iOS built with Xcode 26 SDK; `versionCode` / `buildNumber` via `autoIncrement` (remote).
- **Review access:** test driver account with fixed staging OTP, pre-approved documents, and a way to receive a test offer (ops tool) — described in review notes.

## 10. Definition of done (driver)

Root DoD + `npx tsc --noEmit` = 0 errors; location features tested on a real Android 14+ device with the screen off ≥ 10 min and on iOS (background indicator visible); no demo tokens/timers reachable in release; manifest generated by config plugins (check `npx expo prebuild --clean` output, then discard).

## 11. Don'ts

- No Kotlin/Swift outside `modules/driveuz-location/`. No new code in `driver/native/`.
- No `react-native-maps`, Google Maps keys, `socket.io-client`, background-geolocation third-party libraries.
- Don't edit `android/`/`ios/` by hand — use config plugins; don't commit generated native folders after the CNG step.
- No new deps beyond §1 "approved additions" without asking.
