# DriveUz — store readiness checklist (Google Play + App Store)

> 05.12.2026 · Jarvis · status read from the box copy of `D:\www\Projects\zoomer` (not from a running build).
> Apps: **P** = passenger (`passenger/`, "DriveUz", `uz.zoomer.passenger`), **D** = driver (`driver/`, "Zoomer Driver", `uz.zoomer.driver`), **H** = partners mobile (`partners/native/`, "Zoomer Hamkor", `uz.zoomer.partner`). Web admin and partners desktop are not store apps (see their AGENTS.md §11).
> Status: ✅ done · ❌ missing · ⚠ partial / wrong · ❓ can't tell from code · 🔍 = rule verified on the official page on 05.12.2026 (link given).

## 0. Decide before the first upload (irreversible)

| # | Item | Apps | Status |
|---|---|---|---|
| 0.1 | Final Android `package` / iOS `bundleIdentifier`. Today `uz.zoomer.*`; brand is DriveUz. Once uploaded, the package can never change. Proposal: `uz.driveuz.client`, `uz.driveuz.driver`, `uz.driveuz.partner`. | P D H | ❌ decision needed |
| 0.2 | Store names: "DriveUz" (P), "DriveUz Driver" (D), "DriveUz Hamkor" (H) — `app.json` `name` still says "Zoomer Driver"/"Zoomer Hamkor". | D H | ❌ |
| 0.3 | Developer account type: **organization** (needs D-U-N-S) vs **personal**. See §11. | all | ❓ |
| 0.4 | Which apps go to iOS at all (driver on iOS needs Always location review — consider Android-first for D). | D H | ❓ |

## 1. Privacy policy & legal

| # | Item | Apps | Status / evidence |
|---|---|---|---|
| 1.1 | Public privacy policy URL (HTTPS, not a PDF behind login), in uz + ru (+ en for Apple review), naming DriveUz and the legal entity, listing data in §3, retention and deletion. Entered in Play Console (App content → Privacy policy) and App Store Connect. Contract text proposes `driveuz.uz/legal`. | P D H | ❌ no URL anywhere in code |
| 1.2 | Privacy policy + terms reachable **inside** the app (login screen and Settings). | P D H | ❌ P: only in dead `flows/good/Auth.tsx:160`; live `Login.tsx` has none. D, H: none |
| 1.3 | Uzbekistan personal-data law (ЗРУ-547; localisation of citizens' personal data on servers in Uzbekistan) — legal check of where the backend/DB is hosted. | backend | ❓ not verified here — ask a lawyer |

## 2. Account deletion

🔍 Apple guideline 5.1.1(v): apps that support account creation must let users initiate deletion in the app (https://developer.apple.com/app-store/review/guidelines/#5.1.1). 🔍 Google Play: in-app path **and** a web link (entered in the Data safety form) that works without reinstalling; deletion must delete the account and associated data, except data kept for legal reasons, which must be disclosed (https://support.google.com/googleplay/android-developer/answer/13327111).

| # | Item | Apps | Status / evidence |
|---|---|---|---|
| 2.1 | In-app "Delete account" that really deletes (confirmation + OTP re-check, then sign-out). | P D H | ⚠ P: button exists (`Client.tsx:742`) but calls `logout()` only. D, H: ❌. UI flow per contract 0.5.0-draft: `getAccountDeletion` (show blockers before asking for the code) → `requestDeletionOtp` → `requestAccountDeletion` → show `scheduledPurgeAt` and a "Cancel deletion" button (`cancelAccountDeletion`); a restricted session answers `403 ACCOUNT_DELETION_PENDING` for everything else. Until the backend ships, the button must open the web page, never just log out |
| 2.2 | Backend endpoints for deletion. | backend | 🟡 **in contract 0.5.0-draft, backend pending** (not on staging): `POST /v1/me/deletion/otp` (`requestDeletionOtp`) → `POST /v1/me/deletion` (`requestAccountDeletion`), `GET /v1/me/deletion` (`getAccountDeletion`), `DELETE /v1/me/deletion` (`cancelAccountDeletion`); ops: `POST /v1/ops/deletion-requests/{id}/cancel` (`opsCancelDeletionRequest`, support cancel after identity check) and `…/expedite`. Grace period 30 days and reminder 3 days before purge (decided S.I.A 05.12.2026). 409 blockers: active order/trip/booking, debt > 0 (`DELETION_BLOCKED_DEBT`), pending payout (`DELETION_BLOCKED_PENDING_PAYOUT`), open dispute, sole partner owner; fraud-blocked users may file (201, `on_hold`, `fraud_hold`). Spec: `tz-backend-superapp.md` §6.10; `staging-vs-contract.md` X-01 |
| 2.3 | Public web deletion page (phone + OTP → request), URL in Play Data safety. | P D H | 🟡 backend endpoints **in contract 0.5.0-draft, backend pending**: `POST /v1/public/deletion-requests` (`startPublicDeletionRequest`, `{phone, captchaToken, captchaProvider?}`) → `POST /v1/public/deletion-requests/{requestId}/confirm` (`confirmPublicDeletionRequest`). CAPTCHA is mandatory (Cloudflare Turnstile, hCaptcha fallback); missing/invalid token → `400 VALIDATION_FAILED` / `CAPTCHA_INVALID`. Public SMS limits (X review 05.12.2026): 3/15 min and 5/day per number plus shared 10 OTP-SMS/day, `perIp` 30/10 min, `perSubnet` 60/10 min. Page: static page + form at `https://driveuz.uz/account/delete` (uz/ru, no app needed), deploy on Vercel, hosted later by Viki (DevOps) — decided S.I.A 05.12.2026; page itself ❌ not built yet. Enter this URL in Play Console → Data safety → "Delete account URL". Cancellation is not on the web page (app or support only) |
| 2.4 | Disclose retained data (completed orders/payments kept N years for tax/disputes, anonymised). | P D | ❌ (policy text). Contract 0.5.0-draft rule to disclose: personal data (name, phone, photos, documents, addresses, device tokens, location tracks) deleted; orders, payments and consent records kept anonymised for 5 years [ДОП: confirm with a lawyer] |
| 2.5 | Deletion behaviour the review notes and privacy policy must state. | P D H | 🟡 30-day grace period (account deactivated, sign-in only to cancel) and reminder 3 days before purge — decided S.I.A 05.12.2026. Blockers: active order/trip/booking, any executor debt > 0, pending payout (must be paid first), open dispute, sole partner owner; open complaints do not block; a fraud-blocked user may file, and the request stays on hold until the investigation closes (case materials retained). Support may cancel only at the user's request after identity verification. A cancellation (by the user or by support) always sends an SMS "deletion request cancelled". Partner organisations are deleted by ops, not by this request. Retention of anonymised financial records stays [ДОП] pending a lawyer. Spec: `api-ws-contract-draft.md` §4.14 |

## 3. Data safety (Play) / App Privacy (Apple) — what DriveUz collects

Fill both forms from this table; update when code changes. "Linked" = tied to the user's identity. None of it is used for tracking or ads (see §9). Data is encrypted in transit (HTTPS) — ✅ API is HTTPS only.

| Data (Play category → Apple category) | P | D | H | Purpose | Source in code |
|---|---|---|---|---|---|
| Phone number (Personal info → Contact info) | ✅ collected | ✅ | ✅ | account, OTP, calls to driver/client | `auth.ts` OTP |
| Name (Personal info → Contact info) | ✅ | ✅ | ✅ | shown to the other party | `/v1/me` |
| Precise location (Location → Precise location) | ✅ foreground | ✅ **incl. background** | — | pickup point; driver dispatch & live tracking | `expo-location`, `/v1/executor/locations` |
| Addresses / saved places (Location or Personal info → Other) | ✅ | — | ✅ (store address) | orders | `/v1/me/places` |
| Photos (Photos and videos → Photos) | ✅ profile/complaint photos | ✅ documents, car | ✅ product photos (when built) | profile, verification | `expo-image-picker` (P `Login.tsx`) |
| Driver licence / ID documents (Personal info → Other / Sensitive info) | — | ✅ | — | executor verification | onboarding (staging `/executor/documents`) |
| Messages (Messages → Other user content) | ✅ chat | ✅ | — | order chat | contract `/orders/{id}/messages` |
| App activity: order history (App activity → Other user content / Purchases) | ✅ | ✅ | ✅ | service, support, disputes | orders |
| Financial info: earnings/payouts; cards later | ⚠ cards only when Click/Payme ship (0.5) | ✅ earnings/payouts | ✅ settlements | payments | staging `/payments/*` (not in 0.4.2) |
| Device or other IDs (Device ID) + push token | ✅ | ✅ | ✅ | push, session binding (`X-Device-Id`) | `push.ts` |
| Crash logs / diagnostics | ❓ none today (no Sentry etc.) — declare when added | | | | — |

Ephemeral/optional flags: location is required for ordering (P) and for working (D). Users can't opt out of phone number. Data shared with third parties: SMS provider (phone), map/routing provider if not self-hosted (coordinates) — declare as "shared" in Play if the provider is not a service provider acting on our behalf.

## 4. Location permissions

| # | Item | Apps | Status / evidence |
|---|---|---|---|
| 4.1 | Passenger requests **foreground only**. Remove `NSLocationAlwaysUsageDescription`, `locationAlwaysAndWhenInUsePermission`; block `ACCESS_BACKGROUND_LOCATION`. | P | ⚠ `app.json` declares Always strings (not requested at runtime, but Apple flags unused Always strings) |
| 4.2 | 🔍 Play **background location** declaration: one feature only, in-app prominent disclosure before the runtime prompt, ≤ 30 s video showing disclosure → prompt → feature (https://support.google.com/googleplay/android-developer/answer/9799150). Feature text: "While you are online, DriveUz Driver shares your location with the dispatch service and the passenger to offer you nearby orders and show your arrival, even when the app is closed or not in use." | D | ❌ no disclosure screen in `Drive.tsx`; no video |
| 4.3 | 🔍 **Foreground service type `location`** on Android 14+: `foregroundServiceType="location"` + `FOREGROUND_SERVICE_LOCATION`, started from a visible user action; Play Console "Foreground service permissions" declaration with use case, user impact and a video (https://support.google.com/googleplay/android-developer/answer/13392821, https://developer.android.com/develop/background-work/services/fgs/service-types#location). | D | ⚠ permission `FOREGROUND_SERVICE_LOCATION` is in the generated manifest, but there is **no service** (`expo-location` background task not used; no `expo-task-manager`) → native module step in `roadmap.md` |
| 4.4 | iOS `UIBackgroundModes: ["location"]`, `NSLocationAlwaysAndWhenInUseUsageDescription`, blue indicator on; review notes explain the driver use case. | D | ❌ no `UIBackgroundModes`; uses deprecated `NSLocationAlwaysUsageDescription` only |
| 4.5 | `POST_NOTIFICATIONS` runtime prompt (Android 13+) before the FGS notification is needed. | D | ⚠ notifications requested only at push registration |

### 4.6 Purpose strings (Info.plist) and prominent-disclosure text — uz / ru / en

iOS localises Info.plist strings via `expo.locales` (`ios.infoPlist` = English base, `locales/uz.json`, `locales/ru.json`). Uzbek in Latin script.

| Key | uz | ru | en |
|---|---|---|---|
| `NSLocationWhenInUseUsageDescription` (P) | DriveUz sizni olib ketish nuqtasini aniqlash va yaqin haydovchini topish uchun joylashuvingizdan foydalanadi. | DriveUz использует ваше местоположение, чтобы определить точку посадки и найти ближайшего водителя. | DriveUz uses your location to set your pickup point and find the nearest driver. |
| `NSLocationWhenInUseUsageDescription` (D) | DriveUz Driver liniyada bo‘lganingizda yaqin buyurtmalarni taklif qilish va yo‘lni ko‘rsatish uchun joylashuvingizdan foydalanadi. | DriveUz Driver использует ваше местоположение, чтобы предлагать ближайшие заказы и строить маршрут, пока вы на линии. | DriveUz Driver uses your location to offer you nearby orders and navigate while you are online. |
| `NSLocationAlwaysAndWhenInUseUsageDescription` (D) | Liniyada bo‘lganingizda ilova yopiq bo‘lsa ham joylashuvingiz dispetcher va yo‘lovchiga yuboriladi: buyurtmalar uzilmaydi va yo‘lovchi sizni xaritada ko‘radi. Liniyadan chiqsangiz kuzatish to‘xtaydi. | Пока вы на линии, местоположение передаётся диспетчеру и пассажиру даже при закрытом приложении: заказы не теряются, а пассажир видит вас на карте. После выхода с линии отслеживание прекращается. | While you are online, your location is shared with dispatch and the passenger even when the app is closed, so you keep receiving orders and the passenger can see you on the map. Tracking stops when you go offline. |
| `NSCameraUsageDescription` (P D H) | Profil rasmi va hujjatlarni suratga olish uchun kamera kerak. | Камера нужна, чтобы сфотографировать профиль и документы. | The camera is used to take your profile photo and document photos. |
| `NSPhotoLibraryUsageDescription` (P D H) | Galereyadan profil rasmi yoki hujjat tanlash uchun. | Чтобы выбрать фото профиля или документа из галереи. | To choose a profile or document photo from your library. |
| Prominent disclosure (D, Android + iOS, shown before the prompt) | **Joylashuvdan fon rejimida foydalanish.** DriveUz Driver liniyada bo‘lganingizda, ilova yopiq yoki ishlatilmayotgan bo‘lsa ham, joylashuvingizni yig‘adi va dispetcher hamda yo‘lovchiga yuboradi — yaqin buyurtmalarni taklif qilish va yetib kelishingizni ko‘rsatish uchun. Liniyadan chiqqaningizda to‘xtaydi. | **Использование местоположения в фоне.** Пока вы на линии, DriveUz Driver собирает ваше местоположение и передаёт его диспетчеру и пассажиру, даже когда приложение закрыто или не используется, — чтобы предлагать ближайшие заказы и показывать ваше прибытие. Сбор прекращается, когда вы уходите с линии. | **Background location.** While you are online, DriveUz Driver collects your location and shares it with dispatch and the passenger, even when the app is closed or not in use, to offer you nearby orders and show your arrival. It stops when you go offline. |

Status: P ⚠ (uz only, says "Always"), D ⚠ (uz only, "Zoomer"), camera/photo strings ❌ in P and D although `expo-image-picker` is installed (P uses it in `Login.tsx`) — **iOS rejects/crashes without them**.

## 5. Review access (demo account & notes)

| # | Item | Apps | Status |
|---|---|---|---|
| 5.1 | Review phone numbers with fixed OTP on **production** (allow-list in backend config, sandbox region; `/v1/test/otp` must stay staging-only). | P D H | ❌ backend: `staging-vs-contract.md` X-02 |
| 5.2 | Review notes (both stores): test phone + OTP, how to place an order in the sandbox region, how the reviewer gets a driver offer (ops triggers it, or an auto-accepting bot driver), why background location is needed, that the service operates in Yangiyer/Khavast (Uzbekistan). | P D H | ❌ |
| 5.3 | Driver test account already verified (documents approved) so onboarding doesn't block review. | D | ❌ |
| 5.4 | No demo shortcuts in release: D `setAuth('demo')` (`Drive.tsx:90`), fake offer timer (`Drive.tsx:133`), 401 bypass (`api.ts:21-26`); P `prefsStore.demo=true` default, `frames.tsx` `setAuth('demo')`; admin test-mode button. A reviewer finding fake data = rejection (Apple 2.1 "app completeness"). | P D | ❌ |

## 6. Signing & build

| # | Item | Apps | Status / evidence |
|---|---|---|---|
| 6.1 | Release builds signed with an **upload key** (EAS-managed credentials), **Play App Signing** enrolled (mandatory for new apps since 2021, AAB format). | P D H | ❌ `android/app/build.gradle:100-118` signs `release` with `debug.keystore` (P, D) |
| 6.2 | `eas.json` with development / preview / production, `appVersionSource: remote`, `autoIncrement`. | P D H | ✅ P, D · ❌ H |
| 6.3 | `extra.eas.projectId` (`eas init`) — also needed for Expo push tokens: without it `push.ts` returns early and **push never registers**. | P D H | ❌ all |
| 6.4 | `expo-dev-client` installed (eas `development` profile uses `developmentClient: true`). | D | ❌ D (P ✅) |
| 6.5 | `allowBackup` false (tokens/PII), Android 12+ `dataExtractionRules` if backups are kept. | P D | ❌ `allowBackup="true"` |
| 6.6 | Generated native folders / build caches out of git (`android/app/.cxx`, `.kotlin` — 133 MB / 200 MB). | P D | ❌ |
| 6.7 | 🔍 **targetSdk 36** — required for new apps and updates since 31.08.2026 (https://support.google.com/googleplay/android-developer/answer/11926878). Both apps take it from React Native's defaults (`rootProject.ext.targetSdkVersion`); checked in installed RN packages: driver RN 0.86.2 → targetSdk 36 / compileSdk 36, passenger RN 0.88.1 → targetSdk 36 / compileSdk 37, minSdk 24. | P D H | ✅ P, D (keep; don't pin lower) · ❓ H (Expo SDK 57 default, same RN line — verify on first build) |
| 6.8 | 🔍 iOS uploads must be built with **Xcode 26 / iOS 26 SDK** since 28.04.2026 (https://developer.apple.com/news/upcoming-requirements/). Use an EAS image with Xcode 26. | P D H | ❓ (EAS config, no iOS build yet) |
| 6.9 | Apple privacy manifest (`expo.ios.privacyManifests`) covering required-reason APIs (UserDefaults/AsyncStorage, file timestamps, boot time) — Expo merges package manifests; app-level entries for own code (https://docs.expo.dev/guides/apple-privacy/). | P D H | ❌ not configured |

## 7. Encryption export (Apple)

| 7.1 | `ios.config.usesNonExemptEncryption: false` (HTTPS only → exempt), avoids the export-compliance question on each build. | P D H | ❌ |

## 8. Store listing assets

| # | Item | Apps | Status |
|---|---|---|---|
| 8.1 | Play: app icon 512×512 PNG (32-bit, ≤ 1 MB); feature graphic 1024×500 JPG/PNG; 2–8 phone screenshots, 16:9 or 9:16, each side 320–3840 px (1080×1920 recommended for promotion) (https://support.google.com/googleplay/android-developer/answer/9866151). | P D H | ❓ asset images were excluded from the box copy |
| 8.2 | Play: 7" and 10" tablet screenshots only if tablet support is promoted. | H | ❓ |
| 8.3 | 🔍 App Store: iPhone screenshots for the required size class — 1179×2556 or 1206×2622 portrait; larger sets 1320×2868 / 1290×2796 / 1260×2736 are optional (App Store Connect scales down); 1–10 per locale (https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications). | P D H | ❌ |
| 8.4 | App Store: iPad 13" screenshots 2064×2752 or 2048×2732 — required because `supportsTablet: true`. P and D have `supportsTablet: false` (fine). | H | ❌ (or set `supportsTablet: false`) |
| 8.5 | Listing text uz + ru (+ en) — name ≤ 30 chars, Play short description ≤ 80, full ≤ 4000; Apple subtitle ≤ 30, keywords ≤ 100. | P D H | ❌ |
| 8.6 | Screenshots must show real UI (no fake data that differs from the app). | P D H | ❌ |

## 9. App Tracking Transparency

🔍 ATT is required only if the app links user/device data with other companies' data for targeted ads or ad measurement, or shares it with data brokers (https://developer.apple.com/app-store/user-privacy-and-data-use/).

| 9.1 | No ad/attribution SDKs in any `package.json` (checked: no Firebase Analytics, AppsFlyer, Adjust, Facebook SDK) → **no ATT prompt**, App Privacy "Data used to track you: none". Re-check whenever an analytics/ads SDK is added. | P D H | ✅ |

## 10. Content / age rating

| # | Item | Apps | Status |
|---|---|---|---|
| 10.1 | 🔍 Play: IARC content-rating questionnaire is required for every app; unrated apps are removed (https://support.google.com/googleplay/android-developer/answer/9898843). Expected answers: no violence/sex/gambling; **user-to-user communication (chat) = yes**, shares location = yes → likely "Everyone/3+" with interactive elements "Users interact, Shares location". | P D H | ❌ |
| 10.2 | 🔍 Apple: updated age-rating questionnaire (13+/16+/18+ tiers; answers were due by 31.01.2026 for existing apps) — answer in App Store Connect → App Information → Age Ratings. Chat with strangers → mark "user-generated content/messaging" and have report/block in chat. | P D H | ❌ |
| 10.3 | Target audience (Play): 18+ (drivers) / 16+ or 18+ (passengers — confirm with terms); not designed for children → no Families policy. | P D H | ❌ decision |
| 10.4 | Play "Government apps", "Financial features", "Health" declarations: none apply (taxi/delivery). Financial features form: answer "No" until card payments/payouts ship; driver payouts may need "Other". | P D | ❓ |

## 11. Google Play account type (testing gate)

🔍 Personal developer accounts created after 13.11.2023 must run a **closed test with at least 12 testers who stayed opted in for 14 consecutive days** before applying for production access (lowered from 20 on 11.12.2024). **Organization accounts are exempt** (https://support.google.com/googleplay/android-developer/answer/14151465). Organization accounts require a **D-U-N-S number** and organization verification (known requirement; not re-checked today).

| # | Item | Status |
|---|---|---|
| 11.1 | Recommendation: **organization account** (D-U-N-S for the Uzbek legal entity; free, takes days–weeks via Dun & Bradstreet). Avoids the 12×14-day gate for all three apps and shows the company name as developer (better trust for a taxi/payments app). Apple: organization enrollment also needs D-U-N-S. | ❓ which account exists |
| 11.2 | If a personal account is used: plan 14+ days of closed testing per app with ≥ 12 real testers (Muhammad's students can be testers), then the production access form. | ❓ |

## 12. Summary — release blockers by app

- **Passenger (P):** 0.1, 1.1–1.2, 2.1–2.3, 4.1, camera/photo strings, 5.1–5.4, 6.1, 6.3, 6.5, 6.9, 7.1, 8.x, 10.x.
- **Driver (D):** all of P plus 4.2–4.5 (native location module + declarations + video), 5.3, 6.4.
- **Partners (H):** 0.1–0.2, 1.x, 2.x (if self sign-up), 6.2–6.3, 8.4, 10.x.

## Unverified items (state from knowledge, not checked on an official page today)

- Uzbekistan personal-data localisation (1.3) — legal advice needed.
- Exact IARC result (10.1) depends on the questionnaire answers.
- partners/native targetSdk (6.7) — not built; assumed RN default 36.
- Store icons/feature graphic (8.1) — images were not in the box copy.
- Play "Financial features" declaration scope (10.4).
- D-U-N-S requirement for Play/Apple organization accounts (11) — well known, not re-opened today.
- Play listing asset sizes (8.1) were checked on Play Console Help during this session; the Apple-required size class (8.3) is the one App Store Connect shows today and may move with new devices.
