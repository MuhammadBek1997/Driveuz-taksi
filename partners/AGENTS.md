# partners/ — DriveUz partner apps (shops, pharmacies, restaurants) · AGENTS.md

> v2 · 05.12.2026 (locked decisions applied). Target: `D:\www\Projects\zoomer\partners\AGENTS.md` (covers both sub-apps). Add `CLAUDE.md` = `@AGENTS.md` next to it.
> Read the root `AGENTS.md` first.

`partners/` holds **two independent npm projects** that implement the same partner workflow (orders queue → accept/reject → assembly with picked/missing items → hand-off to courier with a code → finance) for roles `picker | manager | owner`:

| | `partners/native/` | `partners/desktop/` |
|---|---|---|
| Purpose | phone/tablet app for pickers | desk app for the shop counter (multi-column, notifications) |
| Stack | Expo SDK **57.0.14** (resolves 57.0.31), RN **0.86.2**, React 19.2.3, TS **~5.9.2**, React Navigation 7 native-stack, zustand 5 | Electron **33.4**, Vite **6.3**, React 19.2.3 + react-dom, TS ~5.9.2, `@vitejs/plugin-react` 4.7, `concurrently` + `wait-on` |
| Entry | `index.ts` → `App.tsx` (Join screen until session, then stack Desk/Order/Handoff/Finance) | `electron/main.cjs` (BrowserWindow, `contextIsolation: true`, preload) → `src/main.tsx` → `src/App.tsx` |
| State | `src/store.ts` (zustand, seeded mock data) | `useDesktopPartner()` hook in `App.tsx` (useState, seeded mock data) |
| UI | `src/screens.tsx` (all screens), `src/theme.ts` (`colors`) | `src/App.tsx` (all views), `src/styles.css` |
| Domain | `src/model.ts` | `src/model.ts` — **byte-identical copy** (only CRLF differs) |
| tsc baseline | 0 errors | 0 errors; `vite build` OK |

**Both apps are pure front-end mocks**: no HTTP client, no auth, login accepts any phone + role, data from `seedOrders()/seedProducts()/seedStaff()`, store name hard-coded `Baraka doʻkoni`, Yangiyer.

## 1. Contract status

- **Rule (decision 1): the contract is the truth.** The partner API is **not in contract 0.4.2** (staging has `/v1/partner/*` endpoints, but staging-only shapes are not a source — don't wire them). It's specified only in `tz-backend-superapp.md` §6.4 (marked "new, contract 0.5"): `/v1/partner/auth/*` (or `/v1/auth/*` with audience `partner`), `/v1/partner/me`, `/stores`, `/stores/{id}/pause|resume`, `/products`, `/products/import`, `/stores/{id}/offers`, `/orders`, `/orders/{id}/actions {accept, reject, start_assembly, item_picked, item_missing, propose_substitution, assembled, handed_to_courier}`, `/settlements`, `/payouts`, `/staff`, `/reports/sales`, WS `/v1/partner/ws`.
- Marketplace order state machine is §7.4. The local `OrderStatus` has 7 states; the spec also has `awaiting_substitution`, `cancelled`, `delivered`, `delivery_failed`, `disputed`, `closed`. Align the type with the spec when the contract lands — don't invent extra states.
- Until contract 0.5 exists: **do not wire a real backend**. UI work on mocks is fine; put the mock behind a `PartnerApi` interface (`src/api/` with `mock.ts` now, `http.ts` later) so screens don't change when the backend arrives (target convention — not done yet).

## 2. Folder conventions (target, apply to new code)

- Shared domain: `model.ts` is duplicated. Don't edit one copy only. Until a shared package is approved, change both files in the same commit and say so; proposal: `packages/partner-core` (types, status labels, `som()`, transitions).
- Split screens: `native/src/screens.tsx` (176 lines) and `desktop/src/App.tsx` (335 lines) hold all views — new screens go into `native/src/screens/<Name>Screen.tsx` and `desktop/src/views/<Name>.tsx`.
- Native navigation is typed (`src/navigation/types.ts` `RootStack`) — the only app in the repo that does this right; keep it.

## 3. Commands

| | native | desktop |
|---|---|---|
| Dev | `npm start`; `npm run android` (= `expo start --android`) | `npm run dev` (Vite :5173, strictPort) · `npm run app` (Vite + Electron) |
| Typecheck | `npx tsc --noEmit` (no script) | `npx tsc --noEmit` (no script) |
| Lint / tests | missing | missing |
| Build | no `eas.json`, no icons/splash in `app.json` → `eas build` not configured | `npm run build` builds the renderer only; **no electron-builder/forge** → no installer; packaged mode loads `../dist/index.html` |

## 4. Code conventions

- Root §3 applies. TS strict is on in both; 0 `any` today — keep it.
- Role-based UI: picker sees assembly only, manager adds stock/prices, owner adds finance/staff. Enforce on the server too; UI hiding is not security.
- Order actions are server-confirmed once the API exists (pending state, server version, 409 handling). New-order alert: desktop repeats a notification until accepted (`window.partnerDesktop.notify`) — keep that behaviour; on mobile use a high-importance notification channel.
- Money integers in UZS via `som()` from `model.ts`.

## 5. i18n

- All strings hard-coded Uzbek (labels in `model.ts` `ROLE_LABEL`, `STATUS_LABEL`, `SUBSTITUTION_LABEL`; ~50 JSX text lines). No language switch.
- Target: `uz` + `ru` dictionaries per app (or the shared package). Partners' staff in Yangiyer may prefer Russian — ask Muhammad which is default.

## 6. UI rules

- Figma 1:1 via Figma MCP. A redesign exists (Ella, `partners-review/audit.md` + `design/` on Jarvis's box) — the current code uses an **old blue palette** (`accent #2563EB`, navy `#172554`) unlike the orange DriveUz brand (`#FF5A36`). Don't restyle piecemeal; ask whether to implement the new design.
- Tokens: native `src/theme.ts` `colors`; desktop CSS currently hard-codes hex in `styles.css` — move to CSS custom properties (`:root { --color-accent: … }`) when touching.
- Desktop target: 1280×800 min 1100×700; keyboard shortcuts for accept/reject/next order; large readable order numbers.

## 7. Maps & location

- If a map is ever added (store pin, courier ETA), it is **MapLibre** (decision 3) — `@maplibre/maplibre-react-native` in native, MapLibre GL JS in desktop; no Google Maps.
- Partners don't need device location. Store address/zone are configured in the admin/partner profile (spec). Don't request location permission in these apps.

## 8. Security

- Electron: keep `contextIsolation: true`, `nodeIntegration` off; add `sandbox: true` explicitly, a strict CSP meta in `index.html`, block navigation/new windows (`will-navigate`, `setWindowOpenHandler` → deny), validate IPC args in `main.cjs` (`notify(title, body)` takes strings only). Never expose `ipcRenderer` itself.
- Tokens: desktop → Electron `safeStorage` in the main process (not `localStorage`); native → `expo-secure-store` (not installed). Staff phone numbers and customer addresses are PII — no logging.
- Customer phone shown to pickers should be masked (spec) — the mock shows full numbers.

## 9. Definition of done

Root DoD + both `model.ts` copies identical (`diff` ignoring CRLF), tsc 0 errors in both, desktop `npm run build` passes, native screen checked on a phone **and** a tablet width.

## 10. Don'ts

- Don't add an HTTP backend or invent `/v1/partner/*` payloads before contract 0.5.
- Don't add i18n libs or new UI kits without approval. A packager (electron-builder) is added only in its roadmap step.
- Don't change `app.json` ids (`uz.zoomer.partner`) on your own — the final DriveUz bundle id is a decision taken before the first store upload.

## 11. Release & store compliance

**partners/native (Expo, iOS + Android, `supportsTablet: true`)**
- Needs `eas.json` (development/preview/production), `extra.eas.projectId`, EAS upload key + Play App Signing, `targetSdk 36` (Expo default — keep), Xcode 26 SDK for iOS.
- Account deletion: partner staff accounts are created by the partner/admin, but if users can sign in with a self-created account the store rules apply — in-app deletion request + web link. Decide with the backend spec (`tz-backend-superapp.md` §6.4).
- No location; camera/photos only if product photo upload ships (purpose strings uz/ru/en). iPad screenshots are required because tablets are supported.
- Privacy labels: staff name/phone, store business data, customer order data shown (names, addresses, phones — masked), crash data.
- Review notes: a test store account with seeded orders; the app is for registered partners — explain in review notes (Apple 2.1 / "business app" note) and provide credentials.

**partners/desktop (Electron 33)**
- Packaging: electron-builder (NSIS for Windows) in its roadmap step; app id `uz.driveuz.partner.desktop`.
- Code signing: Windows Authenticode certificate (OV/EV) — unsigned installers trigger SmartScreen; macOS only if needed (Developer ID + notarization).
- Auto-update: `electron-updater` from a HTTPS feed we control, signed builds only; version from `package.json`.
- Security baseline before release: `sandbox: true`, CSP, navigation/window-open blocked, IPC validation, `safeStorage` for tokens, Electron kept on a supported major (Electron supports the latest 3 majors — upgrade 33 before release).
