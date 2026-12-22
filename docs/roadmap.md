# DriveUz — roadmap (P0 → P1 → P2), as ready-to-paste Cursor Agent prompts

> 05.12.2026 · Jarvis · based on `code-audit.md`, `staging-vs-contract.md`, `store-readiness.md` and the locked decisions (root `AGENTS.md` §0).
> **How to use:** do the steps in order (dependencies are listed). Open the repo `D:\www\Projects\zoomer` in Cursor, start a new Agent chat per step, paste the block under "Prompt" as is. One step = one branch + one PR. The AGENTS.md files from `/workspace/driveuz/` must be copied into the repo first (step P0-00).
> Every prompt already says: follow AGENTS.md, no new dependencies unless named in the step, finish with the verification commands.

Total: **26 steps** — P0: 14 (P0-00 … P0-13), P1: 7 (P1-01 … P1-07), P2: 5 (P2-01 … P2-05).

| Step | Title | Apps | Depends on |
|---|---|---|---|
| P0-00 | Install the AGENTS.md files | all | — |
| P0-01 | Remove build caches and generated native folders from git | driver, passenger | P0-00 |
| P0-02 | Lint / typecheck / test scripts + CI | all | P0-01 |
| P0-03 | EAS projectId, eas.json, dev client | driver, passenger, partners/native | P0-01 |
| P0-04 | Release keystore → EAS credentials + Play App Signing | driver, passenger | P0-03 |
| P0-05 | Environment config (API URL per build profile) | all | P0-03 |
| P0-06 | Remove demo paths from release builds | driver, passenger, admin | P0-02 |
| P0-07 | Tokens in SecureStore | passenger, driver | P0-05 |
| P0-08 | Contract API layer (errors, headers, auth, geo) | passenger | P0-07 |
| P0-09 | Idempotency keys and clientActionId | passenger (+ shared helper) | P0-08 |
| P0-10 | Server-driven order state | passenger | P0-09 |
| P0-11 | MapLibre in driver (remove react-native-maps + Google key) | driver | P0-03 |
| P0-12 | Native Kotlin background-location Expo Module (+ iOS side) | driver | P0-11 |
| P0-13 | Permissions, purpose strings (uz/ru/en), prominent disclosure, account-deletion UI | passenger, driver | P0-12 |
| P1-01 | Driver real auth + executor API + WebSocket | driver | P0-12, backend |
| P1-02 | Split `Drive.tsx` into features; align driver on Expo SDK 58 | driver | P1-01 |
| P1-03 | Delete dead code and `driver/native/` | driver, passenger | P0-02 |
| P1-04 | Admin: contract ops auth, API client hardening, routes | taksiadmin | P0-05 |
| P1-05 | iOS store config: privacy manifest, encryption flag, backups | passenger, driver | P0-13 |
| P1-06 | Partners: PartnerApi interface + shared model | partners | P0-02 |
| P1-07 | Offline action queue for executor actions | driver | P1-01 |
| P2-01 | Driver + partners i18n (uz/ru) | driver, partners | P1-02 |
| P2-02 | Map style/tiles from `/v1/geo/map-manifest` | passenger, driver, admin | P0-11, backend |
| P2-03 | Partners desktop: Electron upgrade, hardening, packaging, signing, auto-update | partners/desktop | P1-06 |
| P2-04 | Type cleanup (`any`, typed navigation) | passenger, driver | P1-02 |
| P2-05 | Release rehearsal: internal/closed testing tracks + TestFlight | passenger, driver | all P0 |

Backend items the app steps wait for are in `staging-vs-contract.md` (P0 rows). Where a step needs a backend change that isn't live, the step keeps a mapper tagged `TODO(staging-drift: <id>)` as AGENTS.md describes.

---

## P0 — must be done before any store upload

### P0-00 · Install the AGENTS.md files
```text
Goal: put the agent guides into the repo so every later step follows them.
Files: AGENTS.md (root), passenger/AGENTS.md, driver/AGENTS.md, partners/AGENTS.md, taksiadmin/AGENTS.md (content will be pasted by me), CLAUDE.md next to each containing exactly "@AGENTS.md"; driver/native/README.md.
Do:
1. Replace the existing root/passenger/driver AGENTS.md with the provided text; create partners/AGENTS.md and taksiadmin/AGENTS.md.
2. Create or update CLAUDE.md files so each is the single line "@AGENTS.md".
3. Replace driver/native/README.md with one line: "Legacy prototype — not the path forward. See driver/AGENTS.md §0."
4. In zoomer-mobile.md and zoomer-admin.md add a first line: "Superseded by AGENTS.md (05.12.2026)."
Constraints: documentation only; don't change code; no new dependencies.
Verify: git diff --stat shows only .md files; open each AGENTS.md and check the "Locked decisions" section is present.
```

### P0-01 · Remove build caches and generated native folders from git
```text
Goal: stop committing build output (android/app/.cxx is 133 MB in driver and 200 MB in passenger) and move driver/passenger to Continuous Native Generation (native folders generated from app.json/config plugins).
Files: .gitignore (root), driver/.gitignore, passenger/.gitignore, driver/android/**, passenger/android/**, driver/app.json, passenger/app.json.
Do:
1. Before deleting, list every hand edit in driver/android and passenger/android that is NOT reproducible from app.json (compare with `npx expo prebuild --no-install` output in a temp copy). Known: placeholder Google Maps key in driver AndroidManifest.xml (to be dropped, decision 3), debug signing (replaced in P0-04), FOREGROUND_SERVICE_LOCATION permission (move to app.json "android.permissions"). Move every needed setting into app.json or a config plugin.
2. Add to driver/.gitignore and passenger/.gitignore: /android, /ios, .cxx/, .kotlin/, *.keystore, *.jks, .env*, !.env.example.
3. `git rm -r --cached driver/android passenger/android` (files stay on disk; they become generated).
4. Root .gitignore: ensure node_modules/, dist/, build/, .expo/, *.log are ignored.
Constraints: follow AGENTS.md; no new dependencies; never commit keystores or .env files; don't touch partners or taksiadmin.
Verify: `git status` shows the deletions; `cd driver && npx expo prebuild --clean --platform android && npx expo run:android` builds and starts; same for passenger; `git count-objects -vH` for size; manual: app opens and shows the home screen.
```

### P0-02 · Lint / typecheck / test scripts + CI
```text
Goal: every app has the same quality gates and CI runs them on every PR.
Files: driver/package.json, passenger/package.json, partners/native/package.json, partners/desktop/package.json, taksiadmin/package.json, eslint.config.js per Expo app, jest config, .github/workflows/ci.yml (new).
Do:
1. Expo apps (driver, passenger, partners/native): add devDependencies eslint, eslint-config-expo, jest, jest-expo, @testing-library/react-native (versions from `npx expo install --check` for the app's SDK). Scripts: "lint": "eslint .", "typecheck": "tsc --noEmit", "test": "jest".
2. partners/desktop: "typecheck": "tsc --noEmit", keep "build". taksiadmin: keep "lint", add "build" check.
3. Write one smoke test per Expo app (render App inside providers with mocked navigation) and one unit test for a pure function (e.g. `som()` formatter).
4. Passenger has 9 known TS errors only in dead src/screens/** — exclude src/screens from tsconfig "include" for now (deleted in P1-03).
5. Fix the 6 unused-React lint errors in taksiadmin.
6. .github/workflows/ci.yml: matrix over the 5 app folders; `npm ci`, then lint, typecheck, test, build where defined; Node 22; cache npm.
Constraints: follow AGENTS.md; only the dependencies named here; don't change app behaviour.
Verify: in each folder `npm run lint && npm run typecheck && npm test` pass; `cd taksiadmin && npm run lint && npm run build`; push a branch and see the CI workflow green.
```

### P0-03 · EAS projectId, eas.json, dev client
```text
Goal: all three mobile apps are linked to EAS so builds, credentials and Expo push tokens work.
Files: driver/app.json, passenger/app.json, partners/native/app.json, partners/native/eas.json (new), driver/package.json.
Do:
1. In each app run `eas init` (Expo account owner: Muhammad) → writes expo.extra.eas.projectId and expo.owner. Without projectId services/push.ts returns early and push is never registered.
2. Copy passenger/eas.json to partners/native/eas.json (development/preview/production, appVersionSource remote, autoIncrement).
3. driver: `npx expo install expo-dev-client` (eas development profile already uses developmentClient: true); add "start": "expo start --dev-client".
4. Don't change package names/bundle ids here (decision in store-readiness.md §0.1).
Constraints: follow AGENTS.md; only expo-dev-client is added; no credentials in git.
Verify: `npx expo config --type public | grep projectId` prints an id in each app; `eas build -p android --profile development` succeeds for driver; manual: dev build opens, push permission prompt appears and PUT /v1/me/devices is sent (check network log).
```

### P0-04 · Release keystore → EAS credentials + Play App Signing
```text
Goal: release builds are signed with a real upload key managed by EAS; Google Play App Signing holds the app signing key.
Files: driver/eas.json, passenger/eas.json, credentials only in EAS (no repo files); docs/release.md (new, short).
Do:
1. Since android/ is generated (P0-01), the debug.keystore release signing in android/app/build.gradle disappears; confirm prebuild output has no `signingConfig signingConfigs.debug` in the release block.
2. `eas credentials -p android` for each app → "Generate new keystore" (EAS-managed). Never download it into the repo; if a local backup is needed, store it in the team password manager.
3. production profile: "android": {"buildType": "app-bundle"}.
4. docs/release.md: Play Console → create app → upload the first AAB from `eas build -p android --profile production` to Internal testing → accept Play App Signing (Google-generated app signing key); record the upload key SHA-1/SHA-256 from `eas credentials` and Play Console App integrity for later API keys.
5. iOS: `eas credentials -p ios` (distribution certificate + provisioning profile, EAS-managed) — only when an Apple account exists.
Constraints: follow AGENTS.md; no new dependencies; no keystore, .jks, .p12 or passwords in git or in chat.
Verify: `eas build -p android --profile production` → AAB; `eas credentials -p android` shows a keystore that is not the debug one; manual: upload to Internal testing succeeds and Play shows "Signing by Google Play".
```

### P0-05 · Environment config (API URL per build profile)
```text
Goal: no hard-coded API host; staging and production builds talk to api.staging.driveuz.uz and api.driveuz.uz.
Files: passenger/src/services/config.ts, driver/src/services/api.ts, driver/src/services/push.ts, eas.json (driver, passenger, partners/native), .env.example per app, taksiadmin/src/api/config.js, taksiadmin/.env.example, passenger/scripts/fetch-otp.mjs.
Do:
1. Expo apps: read `process.env.EXPO_PUBLIC_API_URL` (fallback https://api.staging.driveuz.uz only when __DEV__); set "env": {"EXPO_PUBLIC_API_URL": …} in each eas.json profile (development/preview → staging, production → https://api.driveuz.uz). Same for EXPO_PUBLIC_WS_URL (wss://…/v1/ws).
2. Driver: move API_URL out of services/api.ts into src/services/config.ts like passenger.
3. Admin: API_URL = import.meta.env.VITE_API_URL; fail fast with a clear error if missing in production build.
4. fetch-otp.mjs: replace the sslip.io host with api.staging.driveuz.uz (from env).
5. Add .env.example files (no secrets).
Constraints: follow AGENTS.md; no new dependencies; no secrets in EXPO_PUBLIC_*/VITE_* variables.
Verify: lint/typecheck/test pass; `EXPO_PUBLIC_API_URL=https://api.staging.driveuz.uz npx expo start` and check requests go to that host; `cd taksiadmin && VITE_API_URL=https://api.staging.driveuz.uz npm run build`; grep -r "api.driveuz.uz" src shows no hard-coded hosts outside config.
```

### P0-06 · Remove demo paths from release builds
```text
Goal: a store build can't show fake data or bypass login (Apple 2.1 / Play deceptive behaviour).
Files: driver/src/flows/good/Drive.tsx (~lines 88-90 setAuth('demo'), ~133 fake offer setTimeout), driver/src/services/api.ts (lines 21-26 demo 401 bypass), passenger/src/store/prefsStore.ts (demo default true, line ~36), passenger/src/flows/good/frames.tsx (lines 133-135 setAuth('demo')), passenger/src/flows/good/Client.tsx (demo toggle), taksiadmin/src/api/auth.jsx (enterTestMode, line ~54), taksiadmin/src/pages/Login.jsx (test-mode button, line ~64).
Do:
1. Wrap every demo shortcut in `if (__DEV__)` (Expo) / `import.meta.env.DEV` (admin) so it is tree-shaken from release; prefsStore.demo default false and forced false when !__DEV__ (also on rehydrate).
2. Driver: until P1-01 lands, the "Liniyaga chiqish" login only works in __DEV__; release shows the real login screen placeholder (phone input → OTP, wired in P1-01).
3. Remove the token === 'demo' exception from the 401 handler.
4. Add a unit test that the release config (`__DEV__ = false`) has demo false and no demo token path.
Constraints: follow AGENTS.md; no new dependencies; don't remove the dev conveniences, only guard them.
Verify: lint/typecheck/test pass; `npx expo export --platform android` then `grep -r "setAuth('demo'" dist` finds nothing; admin `npm run build` and grep dist for "enterTestMode" finds nothing; manual: release (preview) build shows no demo toggle and no fake offer after 6 s.
```

### P0-07 · Tokens in SecureStore
```text
Goal: access/refresh tokens are stored in the OS keystore, not AsyncStorage.
Files: passenger/src/store/authStore.ts (persist key 'good-drive-auth', lines ~63-67), passenger/src/services/api.ts, driver/src/store/authStore.ts, new src/services/secureTokens.ts in both apps.
Do:
1. `npx expo install expo-secure-store` in passenger and driver (the only new dependency).
2. secureTokens.ts: getTokens/setTokens/clearTokens using SecureStore (keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY), keys `driveuz.accessToken`, `driveuz.refreshToken`.
3. authStore: persist only non-secret profile fields in AsyncStorage (partialize); tokens live in SecureStore + memory. On startup hydrate tokens from SecureStore before rendering navigation (splash until ready).
4. One-time migration: if the old 'good-drive-auth' JSON has tokens, move them to SecureStore and rewrite the AsyncStorage entry without tokens.
5. logout clears SecureStore and the query cache; the single-flight refresh in api.ts keeps working and writes the new pair to SecureStore.
6. Tests: mock expo-secure-store; test migration and logout.
Constraints: follow AGENTS.md; only expo-secure-store is added; never log tokens.
Verify: lint/typecheck/test pass; manual on device: log in, kill app, reopen → still logged in; `adb shell run-as uz.zoomer.passenger ls` + check AsyncStorage DB has no token strings (or React Native debugger); logout → reopen → login screen.
```

### P0-08 · Contract API layer (errors, headers, auth, geo) — passenger
```text
Goal: passenger services speak contract 0.4.2 (contract/openapi.yaml) and keep any staging adaptation in one mapper file.
Files: passenger/src/services/{api.ts,auth.ts,geo.ts,orders.ts,push.ts}, new passenger/src/services/contract.ts (types), new passenger/src/services/stagingDrift.ts (temporary mappers), contract files in /contract (read only; copy the needed schemas/types by hand).
Do:
1. Types from contract: GeoPoint {lat, lng}; Order with `status`; Error envelope {error:{code,message,details,traceId}}. Replace `lon` with `lng` across services and callers.
2. api.ts request interceptor: Accept-Language (app language), X-App-Version (expo-application nativeApplicationVersion — already available through expo-constants; no new dep), X-Platform, X-Device-Id (stable id stored in SecureStore, generated once), X-Request-Id (uuid). apiError() reads error.message/error.code and falls back to the staging top-level shape.
3. auth.ts: otp/request {phone, app:'client'} → requestId; otp/verify {requestId, phone, code, deviceId} → user from response (drop the extra GET /v1/me); refresh sends deviceId; logout sends {refreshToken}.
4. geo.ts: reverse with lat/lng; route via POST /v1/geo/route; remove the public OSRM fallback from release (keep only in __DEV__); straight-line fallback stays.
5. push.ts: PUT /v1/me/devices/{deviceId}/push-token {provider:'expo', token}; fall back to legacy PUT /v1/me/devices on 404 (tag TODO(staging-drift: M-01)).
6. Wherever staging still answers in the old shape, convert in stagingDrift.ts with `// TODO(staging-drift: <id>)` ids from staging-vs-contract.md (E-01, E-02, E-08, E-10, E-11, E-13, G-01, G-06, G-07). Screens only see contract types.
7. Unit tests for each mapper with fixtures from contract/examples.
Constraints: follow AGENTS.md; no new dependencies (uuid via expo-crypto comes in P0-09 — until then use a local helper); don't call staging-only endpoints.
Verify: lint/typecheck/test pass; manual against staging: login with OTP (scripts/fetch-otp.mjs), address search, reverse geocode on map drag, fare estimate, create + cancel order.
```

### P0-09 · Idempotency keys and clientActionId
```text
Goal: retries never create duplicate orders or duplicate actions.
Files: passenger/src/services/orders.ts (idempotencyKey() lines ~60-77, cancel ~88-90), new passenger/src/services/ids.ts, passenger/src/flows/good/Ride.tsx (order creation/cancel call sites).
Do:
1. `npx expo install expo-crypto` (the only new dependency); ids.ts exports newId() = Crypto.randomUUID().
2. createOrder(input, idempotencyKey): the key is created once when the user taps "Buyurtma berish" and kept in component/store state until success or a non-retryable error; retries (network error, 5xx, 429 after Retry-After) reuse it. Same pattern for cancel (clientActionId) and every future executor action.
3. Handle the contract response for a replayed key (stored response) and the conflict error when the body changed.
4. Disable the submit button while a request is in flight.
5. Tests: retry after a simulated network error sends the same Idempotency-Key; a new tap after success sends a new key.
Constraints: follow AGENTS.md; only expo-crypto added.
Verify: lint/typecheck/test pass; manual: turn on airplane mode after tapping "order", turn it off, retry → exactly one order on staging (GET /v1/orders).
```

### P0-10 · Server-driven order state — passenger
```text
Goal: the ride screens show what the server says (status + version), not what the client assumes.
Files: passenger/src/flows/good/Ride.tsx (state passed via navigation params, lines ~765-1020), passenger/src/ui/useDriverLocation.tsx (simulation), new passenger/src/features/order/{useOrder.ts,useActiveOrder.ts,orderSocket.ts,statusToScreen.ts}, passenger/App.tsx (QueryClient already there).
Do:
1. useOrder(orderId): React Query GET /v1/orders/{orderId}; refetch on WS order_status/order_updated for that order, on app foreground, and every 10 s as fallback while active.
2. orderSocket.ts: plain WebSocket to EXPO_PUBLIC_WS_URL; first frame `auth` with the access token (no token in URL); handle hello/ack/pong, auth_expiring (refresh and re-auth), sync_required (refetch). Until the backend implements contract WS (staging-vs-contract G-08/G-09) keep polling only — guard WS behind a flag.
3. Navigation params carry only orderId. statusToScreen maps contract statuses (searching, assigned, arrived, in_progress, completed, cancelled, expired …) to the t4…t8 frames; the screen re-routes when status changes. Buttons that change state call the API and wait for the server response (pending UI).
4. App start: GET /v1/me/state → if an active order exists, open its screen (survives app kill).
5. useDriverLocation: use driver_location WS / order.executor.location; keep the simulation only in __DEV__.
6. Tests: statusToScreen table test; useOrder with mocked API transitions.
Constraints: follow AGENTS.md; no new dependencies; no local state machine that advances without the server.
Verify: lint/typecheck/test pass; manual on staging: create order, move it with ops/test endpoints (or the driver app) and watch the passenger screens follow; kill and reopen the app mid-ride → returns to the right screen.
```

### P0-11 · MapLibre in driver (remove react-native-maps + Google key)
```text
Goal: decision 3 — driver uses @maplibre/maplibre-react-native with the same behaviour as passenger.
Files: driver/src/ui/LiveMap.tsx, driver/src/ui/mapChrome.tsx, driver/src/flows/good/Drive.tsx (map usages), driver/package.json, driver/app.json; reference: passenger/src/ui/{LiveMap.tsx,mapChrome.tsx,mapStyles.ts}.
Do:
1. `npm uninstall react-native-maps`; `npx expo install @maplibre/maplibre-react-native` (same major as passenger, 11.x); add the plugin to driver/app.json plugins.
2. Port passenger LiveMap: onRegionWillChange + userInteraction → useMapPan.panning; MapChrome fades while panning; camera moves only on explicit "my location", new target or route. Add follow-mode for active trips that turns off on user pan and a recenter button that turns it back on.
3. Default region Yangiyer/Khavast (not Tashkent). Style URL from config (same source as passenger mapStyles.ts for now; tile host is P2-02).
4. Remove every Google Maps key/meta-data (old AndroidManifest placeholder) — with CNG it must not appear in prebuild output.
Constraints: follow AGENTS.md; only the MapLibre package is added; react-native-maps must not remain in package.json or lockfile.
Verify: lint/typecheck/test pass; `grep -ri "react-native-maps\|com.google.android.geo.API_KEY" driver --exclude-dir=node_modules` → nothing; `npx expo prebuild --clean` then check android/app/src/main/AndroidManifest.xml has no Maps key; manual on device: map renders, pan doesn't snap back, recenter works, route line draws.
```

### P0-12 · Native Kotlin background-location Expo Module (+ iOS side)
```text
Goal: decision 2 — reliable background location for online drivers via our own Expo Module (Kotlin foreground service on Android, CLLocationManager on iOS).
Files: driver/modules/driveuz-location/** (new: expo-module.config.json, index.ts, src/DriveuzLocationModule.ts, android/build.gradle, android/src/main/AndroidManifest.xml, android/src/main/java/uz/driveuz/location/{DriveuzLocationModule.kt,LocationService.kt,LocationBuffer.kt,Uploader.kt}, ios/DriveuzLocationModule.swift, app.plugin.js), driver/app.json, driver/src/features/shift/location.ts (new).
Do:
1. `npx create-expo-module@latest --local driveuz-location` inside driver/.
2. Android: LocationService = foreground Service, android:foregroundServiceType="location", startForeground(id, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); FusedLocationProviderClient (play-services-location, declared in the module's build.gradle — the only new native dependency); profiles: trip = PRIORITY_HIGH_ACCURACY 4 s / 10 m, online-idle = BALANCED 20 s / 50 m. Persistent notification (channel "shift", low importance) "DriveUz: siz liniyadasiz" with a "Liniyadan chiqish" action. Start only from JS while app is foreground; stop on stop(), logout or 401.
3. Uploader: batch points, POST {apiUrl}/v1/executor/locations with {clientActionId, points[]} and Authorization header passed from JS (setAuth(token) method; update on refresh); on failure keep points in LocationBuffer (file-backed, max 2 000 points, drop older than 10 min) and retry with backoff; on 401 stop and emit 'stopped' {reason:'unauthorized'}.
4. Config plugin app.plugin.js adds: ACCESS_FINE/COARSE/BACKGROUND_LOCATION, FOREGROUND_SERVICE, FOREGROUND_SERVICE_LOCATION, POST_NOTIFICATIONS, the <service> entry; iOS: UIBackgroundModes ["location"].
5. iOS Swift: CLLocationManager, allowsBackgroundLocationUpdates = true, pausesLocationUpdatesAutomatically = false, activityType .automotiveNavigation, showsBackgroundLocationIndicator = true; same JS API and uploader logic (URLSession).
6. JS API (index.ts): requestPermissions() → {foreground, background}, start({mode:'trip'|'idle', apiUrl}), setMode(), setAuth(token), stop(), getStatus(), addListener('location'|'error'|'stopped').
7. location.ts glue: called when the driver goes online/offline; shows the prominent disclosure screen before background permission (screen built in P0-13).
8. Remove expo-location's isAndroidBackgroundLocationEnabled from app.json (foreground reads still use expo-location).
Constraints: follow AGENTS.md (driver §7); no third-party background-geolocation libraries; Kotlin/Swift only inside modules/driveuz-location; no hand edits in android/ or ios/.
Verify: lint/typecheck/test pass; `npx expo prebuild --clean` → manifest contains the service with foregroundServiceType="location"; `eas build -p android --profile development`; manual on an Android 14+ phone: go online, lock screen 10+ min, check staging receives points (GET /v1/ops/executors/live or test outbox), notification visible, offline stops it; `adb shell dumpsys activity services uz.zoomer.driver` shows the FGS; iOS device: blue indicator while online, points arrive with the app in background.
```

### P0-13 · Permissions, purpose strings (uz/ru/en), prominent disclosure, account-deletion UI
```text
Goal: everything the stores check about permissions and account deletion is in the apps (texts in store-readiness.md §4.6).
Files: passenger/app.json, driver/app.json, passenger/locales/{uz,ru}.json + driver/locales/{uz,ru}.json (new, for expo.locales), driver/src/features/shift/BackgroundLocationDisclosure.tsx (new), passenger/src/flows/good/Client.tsx (delete account button, line ~742), driver profile screen in Drive.tsx, passenger/src/flows/good/Login.tsx (legal links), src/services/account.ts (new, both apps).
Do:
1. passenger/app.json: remove NSLocationAlwaysUsageDescription and expo-location locationAlwaysAndWhenInUsePermission; add "android.blockedPermissions": ["android.permission.ACCESS_BACKGROUND_LOCATION"]; add expo-image-picker plugin with photosPermission/cameraPermission strings.
2. driver/app.json: NSLocationWhenInUseUsageDescription, NSLocationAlwaysAndWhenInUseUsageDescription, camera/photos strings; expo.locales uz/ru with the same keys (English base in app.json).
3. BackgroundLocationDisclosure: full-screen explanation (texts from store-readiness.md §4.6, uz/ru), buttons "Davom etish" → foreground prompt → second explanation → background prompt; "Hozir emas" keeps the app usable in foreground with a warning banner.
4. Account deletion (contract 0.5.0-draft; backend pending — staging-vs-contract X-01): add src/services/account.ts that calls GET /v1/me/deletion (getAccountDeletion — show blockers before asking for the code), POST /v1/me/deletion/otp (requestDeletionOtp), POST /v1/me/deletion (requestAccountDeletion, Idempotency-Key + otp), DELETE /v1/me/deletion (cancelAccountDeletion). After a successful request, show scheduledPurgeAt (30-day grace, decided) and a Cancel button; treat 403 ACCOUNT_DELETION_PENDING as a restricted session (profile + cancel only); surface 409 DELETION_BLOCKED_* from details.blockers (debt and pending_payout are different codes; fraud_hold arrives as 201 on_hold, not a filing error). Until the backend ships these endpoints, the button opens the public web page https://driveuz.uz/account/delete (EXPO_PUBLIC_ACCOUNT_DELETION_URL) — never just logout. Confirmation dialog + explanation of retained data (anonymised orders/payments kept, period [ДОП] pending a lawyer).
5. Login and Settings: links to privacy policy and terms (EXPO_PUBLIC_PRIVACY_URL, EXPO_PUBLIC_TERMS_URL), opened with expo-web-browser if already installed, otherwise Linking.openURL.
Constraints: follow AGENTS.md; no new dependencies; texts exactly as in store-readiness.md unless the designer changes them.
Verify: lint/typecheck/test pass; `npx expo config --type introspect` shows the infoPlist keys and blocked permission; prebuild passenger manifest has no ACCESS_BACKGROUND_LOCATION; manual: fresh install on Android 14 → disclosure appears before the system dialog; iOS Settings → app shows uz/ru strings with device language; delete-account opens the flow, not logout.
```

---

## P1 — needed for a working product / smoother review

### P1-01 · Driver real auth + executor API + WebSocket
```text
Goal: the driver app works against contract 0.4.2 executor endpoints instead of mocks.
Files: driver/src/services/{api.ts,auth.ts,executor.ts,ws.ts} (new auth/executor/ws), driver/src/store/authStore.ts, driver/src/flows/good/Drive.tsx (Join/Home/Offer/Pickup/Trip/Cash screens), driver/src/features/shift/location.ts. Reuse patterns from passenger/src/services (single-flight refresh, stagingDrift mappers).
Do:
1. Auth: otp/request {phone, app:'executor'}, otp/verify → executor; refresh/logout as in passenger P0-08.
2. executor.ts: getMe(), goOnline({mode, location, clientActionId}) (also starts the location module), goOffline, setMode, acceptOffer/declineOffer(offerId, clientActionId), orderAction(orderId, {action, clientActionId, expectedVersion}).
3. ws.ts: contract WS with auth frame; handle order_offer (show Offer with countdown from expiresAt + server time offset from /v1/me/state serverTime), order_offer_revoked, order_status, executor_state.
4. Replace the fake 6 s offer; every action shows pending UI and applies the returned order/version; handle OFFER_TAKEN and 409.
5. Map staging shapes in stagingDrift.ts with TODO ids (E-17…E-21, M-03).
Constraints: follow AGENTS.md; no new dependencies (expo-secure-store/expo-crypto already added in P0); no socket.io.
Verify: lint/typecheck/test pass; manual on staging with a passenger build: passenger orders → driver gets offer → accept → arrive → start → complete → cash; both apps show the same statuses.
```

### P1-02 · Split Drive.tsx into features; align driver on Expo SDK 58
```text
Goal: maintainable driver code and one SDK across mobile apps.
Files: driver/src/flows/good/Drive.tsx (561 lines, 21 screens) → driver/src/features/{onboarding,shift,offers,trip,courier,cargo,earnings}/screens/*.tsx; driver/src/navigation/MainNavigator.tsx; driver/package.json.
Do:
1. Move each screen into its own file without behaviour changes; typed param list (no useNavigation<any>).
2. Then upgrade: `npx expo install expo@^58.0.0 --fix` following the SDK 58 changelog; rebuild the dev client; run the module from P0-12 again.
Constraints: follow AGENTS.md; no new dependencies besides the SDK upgrade; two commits (split, upgrade).
Verify: lint/typecheck/test pass; `npx expo-doctor` clean; manual regression of the full order flow from P1-01 and background location check from P0-12.
```

### P1-03 · Delete dead code and driver/native
```text
Goal: remove ~6 250 dead lines in passenger and ~2 570 in driver, plus the legacy native prototype.
Files: passenger/src/screens/**, passenger/src/flows/*Flow.tsx, passenger/src/flows/good/{Shell,Services,Taxi,Auth}.tsx, passenger/src/navigation/TabNavigator.tsx, passenger/src/hooks/useLocation.ts; driver/src/screens/**, driver/src/flows/{WorkFlow,PartnerFlow,GapsFlow}.tsx; driver/native/**.
Do:
1. Prove each file is unused: no imports (`npx tsc --noEmit` after deletion and a grep for the file name).
2. Delete; remove src/screens exclusion added in P0-02 from tsconfig; remove unused dependencies that only dead code used (react-native-webview, socket.io-client) with `npm uninstall`.
Constraints: follow AGENTS.md; no behaviour change.
Verify: lint/typecheck (passenger now 0 errors)/test pass; app starts and main flows work.
```

### P1-04 · Admin: contract ops auth, API client hardening, routes
```text
Goal: taksiadmin follows the contract ops API and fails safely.
Files: taksiadmin/src/api/{auth.jsx,client.js,ops.js,config.js}, taksiadmin/src/pages/Login.jsx, taksiadmin/src/App.jsx (routes rendering null, lines ~33-39), locale files.
Do:
1. Login: step 1 POST /v1/ops/auth/login {login, password} → challengeToken; step 2 POST /v1/ops/auth/2fa → tokens + staff; renew before expiry (/renew), logout (/logout). Map staging's one-step login only in a drift adapter (E-22, M-06).
2. client.js line ~35: guard JSON.parse (non-JSON/empty bodies), read the contract error envelope, 401 → renew once then logout; 426 → "update" banner.
3. Executors page: GET /v1/ops/executors with contract filters; verification via POST /v1/ops/executors/{executorId}/verification. Remove calls to /v1/ops/me, /v1/ops/skills/*, executor documents until contract 0.5 (show "not available yet").
4. Routes that render null: show a "Coming soon" page instead of a blank screen.
5. Token: keep in memory + sessionStorage (not localStorage) until the backend offers httpOnly cookies.
Constraints: follow AGENTS.md (taksiadmin); no new dependencies.
Verify: `npm run lint && npm run build`; manual on staging: login with 2FA, list executors, verify one, logout.
```

### P1-05 · iOS store config: privacy manifest, encryption flag, backups
```text
Goal: close store-readiness.md items 6.5, 6.9, 7.1.
Files: passenger/app.json, driver/app.json, partners/native/app.json.
Do:
1. expo.ios.config.usesNonExemptEncryption = false.
2. expo.ios.privacyManifests: NSPrivacyAccessedAPITypes for UserDefaults (CA92.1), FileTimestamp (C617.1), SystemBootTime (35F9.1), DiskSpace (E174.1) as needed by our own code; NSPrivacyTracking false; NSPrivacyCollectedDataTypes matching store-readiness.md §3.
3. Android: "android.allowBackup": false.
Constraints: follow AGENTS.md; no new dependencies.
Verify: `npx expo prebuild --clean -p ios` → ios/<app>/PrivacyInfo.xcprivacy exists with the entries; Android manifest allowBackup="false"; an EAS iOS build uploads to TestFlight without the export-compliance question.
```

### P1-06 · Partners: PartnerApi interface + shared model
```text
Goal: partner screens don't depend on mocks directly; model.ts stops being duplicated.
Files: partners/native/src/model.ts, partners/desktop/src/model.ts, new partners/native/src/api/{PartnerApi.ts,mock.ts}, partners/desktop/src/api/{PartnerApi.ts,mock.ts}, screens using seedOrders/seedProducts/seedStaff.
Do:
1. Define PartnerApi (listOrders, orderAction, listProducts, …) from tz-backend-superapp.md §6.4 names; implement mock.ts with the current seeds; screens use the interface via a provider.
2. Keep model.ts identical in both apps (normalise line endings to LF via .gitattributes); add a CI check that diffs them.
Constraints: follow AGENTS.md (partners); no HTTP implementation until contract 0.5; no new dependencies.
Verify: both apps typecheck; desktop `npm run build`; CI diff check passes; manual: screens look the same.
```

### P1-07 · Offline action queue for executor actions
```text
Goal: driver actions (arrived, picked up, completed, cash) survive a lost connection.
Files: driver/src/services/actionQueue.ts (new), driver/src/services/executor.ts, driver trip screens.
Do:
1. Persisted FIFO (AsyncStorage) of {orderId, action, clientActionId, expectedVersion, createdAt}; replay in order on reconnect (NetInfo); stop the queue for an order on 409 and refetch the order; respect Retry-After on 429; drop after the contract offline-action window (staging exposes it as test config offlineActionWindowSec; confirm the contract value) with a visible error.
2. UI shows "will be sent" state; new orders/offers are never queued.
Constraints: follow AGENTS.md; no new dependencies.
Verify: tests for ordering, 409 and expiry; manual: airplane mode during a trip, tap "arrived", reconnect → server shows arrived once.
```

---

## P2 — quality and scale

### P2-01 · Driver + partners i18n (uz/ru)
```text
Goal: driver and partners apps support uz and ru like passenger.
Files: driver/src/i18n/copy.ts (new), partners/native/src/i18n/*, partners/desktop/src/i18n/*, all screens with hard-coded strings; push registration locale.
Do: extract strings to UZ/RU dictionaries with the same Lang type as passenger; language switch in profile; send Accept-Language and push locale from the chosen language.
Constraints: follow AGENTS.md; no i18n library (plain dictionaries); no new dependencies.
Verify: lint/typecheck/test (a test that UZ and RU have the same keys); manual: switch language, every screen changes.
```

### P2-02 · Map style/tiles from /v1/geo/map-manifest
```text
Goal: production maps use our own tile/style host announced by the backend, not public OpenFreeMap/Esri/OSRM.
Files: passenger/src/ui/mapStyles.ts, driver/src/ui/LiveMap.tsx, taksiadmin map page (MapLibre GL JS when built), new src/services/mapManifest.ts in mobile apps.
Do: fetch GET /v1/geo/map-manifest on start (cache, ETag), use its style URL; fallback to bundled minimal style offline; remove public tile URLs from release builds.
Constraints: follow AGENTS.md; no new dependencies (maplibre-gl in admin only when the map page step is approved).
Verify: lint/typecheck/test; release bundle grep shows no openfreemap/arcgisonline/project-osrm hosts; manual: maps load on staging.
```

### P2-03 · Partners desktop: Electron upgrade, hardening, packaging, signing, auto-update
```text
Goal: a signed, auto-updating Windows installer for partners/desktop.
Files: partners/desktop/package.json, main.cjs, preload, index.html, electron-builder.yml (new).
Do: upgrade Electron 33 to the current supported major; sandbox: true, CSP meta, deny will-navigate/new windows, validate IPC; add electron-builder (NSIS) and electron-updater (named new deps); appId uz.driveuz.partner.desktop; publish to our HTTPS feed; Windows Authenticode signing via CI secrets.
Constraints: follow AGENTS.md (partners); only electron-builder and electron-updater are added; certificates only in CI secrets.
Verify: `npm run build && npx electron-builder --win`; installer runs on Windows 10/11 without SmartScreen "unknown publisher" (once signed); update from vN to vN+1 works.
```

### P2-04 · Type cleanup (any, typed navigation)
```text
Goal: remove the 195 `any` in passenger and 66 in driver.
Files: navigation param lists and screens in passenger/src and driver/src.
Do: RootStackParamList/AuthParamList per app, NativeStackScreenProps, no useNavigation<any>, no `as never`; turn on @typescript-eslint/no-explicit-any as error.
Constraints: follow AGENTS.md; no behaviour change; no new dependencies.
Verify: lint (no-explicit-any) / typecheck / test pass; grep -c ": any\|<any>" → 0.
```

### P2-05 · Release rehearsal: testing tracks + TestFlight
```text
Goal: practise the full release path before the public launch (store-readiness.md).
Files: docs/release.md, store listing texts (docs/store/{uz,ru,en}.md), review notes.
Do: production builds of passenger and driver to Play Internal testing → Closed testing (≥ 12 testers × 14 days if the Play account is personal); fill Data safety, content rating, background location + FGS declarations (video), privacy policy and deletion URLs; TestFlight external testing with review notes and the review phone/OTP.
Constraints: follow AGENTS.md; no new dependencies; no secrets in docs.
Verify: Play pre-launch report without crashes; Play Console "App content" all green; TestFlight build approved for external testing.
```
