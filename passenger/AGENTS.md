# passenger/ — DriveUz client app · AGENTS.md

> v2 · 05.12.2026 (locked decisions applied: contract 0.4.2 is truth, `api.driveuz.uz`, MapLibre everywhere). Target: `D:\www\Projects\zoomer\passenger\AGENTS.md` (replaces the 3-line "Expo HAS CHANGED" file; keep `CLAUDE.md` = `@AGENTS.md`).
> Read the root `AGENTS.md` first — contract, shared conventions, definition of done and prohibitions live there.

## 1. Stack (from package.json, verified with `npm ci` on 05.12.2026)

- **Expo SDK 58.0.25**, React Native **0.88.1**, React **19.3.0**, TypeScript **~6.0.3** (`strict: true`, extends `expo/tsconfig.base`). Docs: https://docs.expo.dev/versions/v58.0.0/ (the old file said v57 — wrong for this app).
- Dev client build (`expo-dev-client`), **not Expo Go**. Native `android/` folder is committed (prebuild output) — see §8.
- Navigation: `@react-navigation/native` 7 + `native-stack` 7 (`bottom-tabs` installed, used only by dead `TabNavigator.tsx`). Not Expo Router.
- State: `zustand` 5 (+ `persist` with AsyncStorage). `@tanstack/react-query` 5 is wired in `App.tsx` but **has zero `useQuery`/`useMutation` usages**.
- HTTP: `axios` 1.19 (`src/services/api.ts`).
- Map: `@maplibre/maplibre-react-native` 11.5 with OpenFreeMap / Esri styles (`src/ui/mapStyles.ts`). `expo-location` 58.
- Other: `expo-notifications`, `expo-haptics`, `expo-blur`, `expo-navigation-bar`, `expo-image-picker`, `react-native-svg` 15.16, `react-native-reanimated` 4.7, `react-native-gesture-handler` 3.3, `@react-native-community/netinfo`, `@expo-google-fonts/inter`.
- Installed but unused: `socket.io-client` (contract is plain WS), `react-native-webview` (only in dead legacy screens).
- `patches/react-native-yamap+4.8.3.patch` exists but `react-native-yamap` is **not a dependency** and `postinstall` is empty — orphan; don't rely on it.

## 2. Folder structure — what is live

```
App.tsx                      providers: SafeArea → QueryClient → Theme → GestureHandler; push on login
src/navigation/index.tsx     Root: token ? Main : Auth
src/navigation/AuthNavigator.tsx   routes a1…a9, m1–m3, h1–h4, q1–q4, b1–b4, sent  → flows/good/Login.tsx, Kirish.tsx
src/navigation/MainNavigator.tsx   'dash' + routes keyed by Figma frame ids (c*, t*, m*, d*, j*, x*, s*, i*, p*, y*) → flows/good/*
src/flows/good/              ★ LIVE screens: Login, Kirish (onboarding/roles), Dashboard+Home, Ride (taxi t1–t9),
                             Market (m/d/j/x/s), Intercity (i1–i5), Peregon (p1–p5), Cargo (y1–y3), Client (c*), MapScreen, frames.ts
src/services/                api.ts (axios + refresh), auth.ts, orders.ts, geo.ts, push.ts, config.ts (API_URL)
src/store/                   authStore (persisted), prefsStore (theme/lang/demo/mapMode, persisted), cartStore, dashStore (tab index)
src/ui/                      theme.tsx (tokens, usePaint, som), fonts.tsx (Inter Text/TextInput), components.tsx, states.tsx,
                             offline.tsx, LiveMap.tsx, mapChrome.tsx, mapStyles.ts, useDriverLocation.tsx (simulated car),
                             copy.ts / kirishCopy.ts (i18n), *Svg.ts (generated SVG strings), FigmaFrame.tsx
scripts/                     gen-*-svg.js (generate src/ui/*Svg.ts from assets), fetch-otp.mjs (staging OTP helper)
assets/                      SVG icons (home/, login/), app icons, figma/*.png (frame screenshots used by frames.tsx)
```

**Dead code (not imported anywhere, ~6 250 lines):** `src/screens/**` (19 files, legacy, contains the only TS errors and calls non-contract `/auth/send-otp`, OSRM/Nominatim directly, WebView), `src/flows/*Flow.tsx` (5), `src/flows/good/{Shell,Services,Taxi,Auth}.tsx`, `src/navigation/TabNavigator.tsx`, `src/hooks/useLocation.ts`. Don't extend or copy from them; deleting them is a separate approved task.

Where new things go (target convention — current code doesn't follow it yet):
- New feature screens: `src/features/<feature>/screens/*`, hooks in `src/features/<feature>/hooks/*`, API in `src/services/<feature>.ts`. Until that move is approved, add to the matching `src/flows/good/<Flow>.tsx` but keep each new screen < 300 lines and extract components.
- Shared primitives: `src/ui/`. Theme tokens: `src/ui/theme.tsx` only.

## 3. Commands

| Task | Command | Note |
|---|---|---|
| Dev | `npm start` (dev client) · `npm run start:lan` | needs an installed dev-client build |
| Run native | `npm run android` / `npm run ios` (`expo run:*`) | builds locally from `android/` |
| Debug APK | `npm run apk:debug` | `cd android && ./gradlew assembleDebug` (on Windows use `gradlew.bat`) |
| Typecheck | `npx tsc --noEmit` | **no script**; baseline 9 errors, all in dead `src/screens/**` |
| Lint / format | — | **missing** (no ESLint/Prettier). Proposed: `eslint-config-expo` + Prettier (needs approval) |
| Tests | — | **missing**. Proposed: jest-expo + @testing-library/react-native, Maestro for E2E |
| EAS | `eas build -p android --profile development\|preview\|production` | `eas.json`: dev = dev client APK, preview = internal APK channel `preview`, production = autoIncrement, channel `production`. `extra.eas.projectId` is **not set** in `app.json` → push tokens are never obtained |
| Staging OTP | `DOCS_USER=… DOCS_PASS=… X_TEST_TOKEN=… npm run otp -- 901234567` | never hard-code these values |

## 4. Code conventions

- **Types:** strict TS; 195 `any` occurrences today (mostly `useNavigation<any>()` and `ComponentType<any>`). New code: typed `RootStackParamList` / `AuthParamList`, `NativeStackScreenProps<…>`; no new `any`, no `as never`.
- **Routes** are Figma frame ids (`t3`, `c8`, `s2`). Keep the ids (they map to Figma), but declare them in a typed param list with a comment naming the frame.
- **Server state:** new API calls go through React Query hooks (`useServices`, `useFareEstimate`, `useOrder(orderId)` with polling/WS invalidation). Today `Ride.tsx` passes the whole `ride` object (incl. `orderId`, `quoteId`) through navigation params and moves t4→t5→t6→t7→t8 on button taps — that is demo behaviour, not the target. Order state must come from `GET /v1/orders/{id}` / WS.
- **API layer:** only `src/services/*` talks to axios. `services/api.ts` already has single-flight refresh (good — keep it). Use `apiError()` for messages but update it to read the contract envelope `error.message` (today it reads top-level `message`, the staging shape). Add contract headers (`Accept-Language`, `X-App-Version`, `X-Device-Id`, `X-Platform`, `X-Request-Id`) in the request interceptor.
- **Contract is the truth (decision 1):** request/response shapes follow contract 0.4.2 (e.g. `otp/request` → `requestId`, `GeoPoint {lat,lng}`, `POST /v1/geo/route`, `status` not `state`, responses wrapped `{order}`). Where staging still differs, adapt in `services/*` mappers only and tag `// TODO(staging-drift: S-xx)` with the id from `staging-vs-contract.md`. No calls to staging-only endpoints.
- **Idempotency:** `createOrder` generates a new `Idempotency-Key` per call (`Math.random`) — a retry creates a new key. Generate the key once per user action (UUID v4 via `expo-crypto`, approved in the roadmap step) and reuse it on retry; same for `clientActionId` on cancel.
- **Errors:** every awaited call has user-visible handling (`StateCard`, inline error text styled like the login/courier-code examples in Figma). No empty `catch {}` except for optional work, with a comment.
- **Demo data:** `prefsStore.demo` (default `true`, persisted) toggles fake lists in Client/History/Notifications. Demo toggles UI only when `__DEV__`; production must start with `demo: false`.
- **Dev bypasses:** `Login.tsx` `devSession()` / "DEV: roʻyxatdan oʻtmay kirish" are `__DEV__`-guarded (good). `frames.tsx` `go === 'auth'` → `setAuth('demo', …)` is **not** guarded — don't add more of these.

## 5. i18n

- `Lang = 'UZ' | 'CY' | 'RU' | 'EN'` in `prefsStore`. Dictionaries: `src/ui/copy.ts` (`t(lang, key)`, 69 keys × 4 langs), `src/ui/kirishCopy.ts` (`k()`), plus a private `s(lang, key)` dictionary inside each of Ride, Market, Intercity, Peregon, Cargo, Client, and `modeLabel` in LiveMap.
- ~420 JSX lines still contain hard-coded Uzbek text. When you touch a screen, move its strings into the dictionary of that flow; add **UZ and RU** at minimum (CY/EN may fall back to UZ — say so in the PR).
- `kamchiliklar.md` says no Russian copy until Russian frames exist — ask before shipping RU-only strings that differ from design.
- Money via `som()` in `ui/theme.tsx` (outputs `so'm` with ASCII apostrophe — target is `soʻm`/`сум` with NBSP; fix centrally, not per screen).

## 6. UI rules

- Figma 1:1 via the Figma MCP for the frame id that equals the route name (e.g. route `t3` → frame "t3"). Check `figma-gaps-analysis.md` and `kamchiliklar.md` first; if the frame/state is missing, stop and list it.
- Tokens: `useTheme().colors` and `usePaint()` (semantic aliases; note `teal` is actually the orange accent `#FF5A36` — a legacy name, don't add more misleading aliases). Today there are ~750 hex literals and ~1 850 inline `style={{…}}` objects in `src/`. New code: no hex literals outside `theme.tsx`; static styles in `StyleSheet.create`; inline only for dynamic values.
- Text: always `Text`/`TextInput` from `src/ui/fonts.tsx` (maps `fontWeight` to the Inter family). Don't import RN `Text` in new code.
- Icons/illustrations: SVG strings generated into `src/ui/*Svg.ts` by `scripts/gen-*-svg.js` — regenerate, don't hand-edit those files.
- Dark mode: all colors must come from tokens so `theme: 'system' | 'dark'` works.
- `FigmaFrame` (PNG screenshot + hotspots) is a prototyping tool. Never ship a screen as a FigmaFrame; all 53 frames already have real screens, so `frames.tsx` only needs to provide route ids — the PNG `require`s bloat the bundle.

## 7. Maps & geolocation

- Use `src/ui/LiveMap.tsx` (MapLibre). It already does gestures right: `onRegionWillChange` with `userInteraction` sets `useMapPan.panning`, overlays (`MapChrome`) fade while panning, camera moves only on new `center`/`route` or the "my location" button. Keep that contract; never call `easeTo`/`fitBounds` from a timer or on every location tick.
- Center-pin picking: `showCenterPin` + `onIdleCenter` (debounced 280 ms) → `reverseGeocode`. Don't reverse-geocode on every frame.
- Default center is Tashkent (`TASHKENT` const) — product region is Yangiyer/Khavast; change the default when touching.
- Routing: `services/geo.ts getRoute()` → backend first, then **public OSRM** (`router.project-osrm.org`), then straight line. Public OSRM, OpenFreeMap and Esri tiles are not allowed for production traffic (ToS/rate limits, data leaves the country) — keep as dev fallback only; production uses backend `/v1/geo/*` and our own tile host (tile host is an infra task; the map library is decided: MapLibre).
- Passenger needs **foreground** location only. `app.json` declares `NSLocationAlwaysUsageDescription` and `locationAlwaysAndWhenInUsePermission` — not needed; don't request background permission.
- `useDriverLocation` simulates the car along the route — replace with WS `driver.location` when the backend is ready; don't build features on the simulation.

## 8. Security

- **Tokens are persisted in AsyncStorage** (`authStore`, key `good-drive-auth`: access + refresh token + user). Rule: refresh/access token in `expo-secure-store` (approved, roadmap step); migrate existing AsyncStorage tokens once and delete them, profile can stay in AsyncStorage.
- `API_URL` hard-coded in `services/config.ts`. Target: `app.config.ts` + `EXPO_PUBLIC_API_URL` per EAS profile (staging vs production).
- `android/app/build.gradle` signs **release with `debug.keystore`**; `allowBackup="true"`. Never distribute such builds; release signing via EAS credentials.
- No PII/tokens/OTP in `console.*` (none today — keep it so). `fetch-otp.mjs` takes secrets from env only.

## 9. Definition of done (passenger specifics)

Root DoD + : `npx tsc --noEmit` shows no errors outside `src/screens/**`; screen checked against its Figma frame in light **and** dark; UZ + RU strings; tested on an Android device/emulator via dev client; API calls match contract 0.4.2 or the drift is reported.

## 10. Don'ts (passenger specifics)

- Don't import from `src/screens/**`, `src/flows/*Flow.tsx`, `Shell/Services/Taxi/Auth.tsx`.
- Don't hand-edit `android/`, `src/ui/*Svg.ts`, `package-lock.json`.
- Don't add libraries (incl. `expo-secure-store`, i18next, ESLint) without approval — propose them.
- Don't add other map SDKs (Yandex/Google, `react-native-maps`) — MapLibre is the map in every app (decision 3).

## 11. Release & store compliance (passenger)

- **Permissions:** foreground location only. Remove `NSLocationAlwaysUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription` and `locationAlwaysAndWhenInUsePermission`; set `isAndroidBackgroundLocationEnabled: false` and block `ACCESS_BACKGROUND_LOCATION` (`android.blockedPermissions`). Purpose strings (`NSLocationWhenInUseUsageDescription`, camera/photos if the complaint/photo flow ships) in uz/ru/en — wording in `store-readiness.md`.
- **Account deletion:** the "Hisobni o‘chirish" button in `flows/good/Client.tsx:742` currently only calls `logout()` — that fails both stores. Wire it to the contract deletion endpoint (contract 0.5) with confirmation, then sign out; provide the public web deletion URL for Play.
- **Privacy labels:** phone number, name, precise location (foreground), saved places/addresses, order history, chat messages, photos (complaints), device id, push token, crash diagnostics; payment info only when card payments ship. Linked to the user, not used for tracking → no ATT.
- **Legal links:** privacy policy + terms reachable from login and from Settings, same URL as in store listings. Today the only consent text is in dead `flows/good/Auth.tsx:160`; the live login (`Login.tsx`) has none — add it.
- **Signing / SDK:** EAS upload key + Play App Signing (remove `debug.keystore` release signing); `targetSdk 36` (RN 0.88 default, keep); iOS built with Xcode 26 SDK; `extra.eas.projectId` set; versions via EAS remote `autoIncrement`; `allowBackup: false`.
- **Identity:** store name "DriveUz", Android package/iOS bundle id are permanent after the first upload — confirm `uz.driveuz.passenger` vs current `uz.zoomer.passenger` **before** the first Play upload.
- **Review access:** demo phone + fixed OTP on a review-enabled backend, a route in Yangiyer that returns a price; no demo shortcuts in release (`prefsStore.demo` false, `frames.tsx` `setAuth('demo')` removed).
