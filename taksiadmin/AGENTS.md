# taksiadmin/ — DriveUz admin / ops panel · AGENTS.md

> v2 · 05.12.2026 (locked decisions applied). The admin folder is **`taksiadmin/`** (there is no `admin/`). Target: `D:\www\Projects\zoomer\taksiadmin\AGENTS.md`; add `CLAUDE.md` = `@AGENTS.md`. Replaces the Vite template `README.md` as the agent guide (keep README for humans or rewrite it).
> Read the root `AGENTS.md` first. Merged from root `zoomer-admin.md` (Claude sub-agent).

## 1. Stack (package.json, verified with `npm ci`)

- **Vite 8.3**, `@vitejs/plugin-react` 6.1, **React 19.2.8** + react-dom, **react-router-dom 7.18** (`<Routes>` in `App.jsx`; `BrowserRouter` in `main.jsx`), **i18next 26** + `react-i18next` 17 + browser language detector (localStorage only).
- **Plain JavaScript/JSX — no TypeScript**, no `tsconfig.json`. ESLint 10 flat config (`js.recommended`, `react-hooks`, `react-refresh`).
- Styling: plain CSS per page in `src/styles/*.css` + `App.css`/`index.css`; **no CSS variables** (0 `var(--…)`, ~300 hex literals). Images from `public/images/*.png` (81 references).
- No data-fetching library, no state library, no tests, no charts/table library.

## 2. Folder structure

```
index.html, vite.config.js, eslint.config.js
public/locales/{uz,ru,en}.json   i18n resources (169 keys each, in sync) — imported by src/i18n.jsx
public/images/                   PNG icons used by pages
src/main.jsx                     BrowserRouter + i18n init
src/App.jsx                      AuthProvider → Gate (Login | Panel); routes /dashboard, /drivers, /drivers/add, /drivers/:id, /support;
                                 /map /couriers /stores /orders /clients /reports /settings render null (not built)
src/api/config.js                API_URL ('https://api.driveuz.uz', hard-coded), localStorage keys
src/api/client.js                apiFetch(): fetch + Bearer token from localStorage + ApiError{status, code, message, traceId}
src/api/auth.jsx                 AuthProvider/useAuth: login(email, password, totp), test mode, /v1/ops/me
src/api/ops.js                   getOpsMe, getSkillsQueue, decideSkill, getExecutorDocument — **not used by any page**
src/components/                  Sidebar.jsx, Navbar.jsx (language switch)
src/pages/                       Login, Dashboard, Drivers, DriverDetail, AddDriver, Support — static mock markup (hard-coded numbers like 142/86/56)
src/styles/                      one CSS file per page/component
```

## 3. Commands

| Task | Command | Baseline 05.12.2026 |
|---|---|---|
| Dev | `npm run dev` | |
| Lint | `npm run lint` | **6 errors** — unused `import React` in 6 files (React 19 JSX transform doesn't need it) |
| Build | `npm run build` | passes (JS 378 kB / 113 kB gzip) |
| Preview | `npm run preview` | |
| Typecheck / tests | — | missing (JS). Proposed: migrate to TS (`.tsx`, `strict`), Vitest + Testing Library, Playwright for smoke |

## 4. Conventions

- Root §3 applies. Until a TS migration is approved, write JSX with JSDoc types for API shapes; new modules must pass `npm run lint` with 0 errors.
- **API:** all calls via `apiFetch()` in `src/api/*`; one function per contract operation with the path in a comment (pattern already used in `ops.js`). Pages never call `fetch` directly.
  - Fix `ApiError` mapping to the contract envelope: read `data.error.code / message / traceId` (today reads top-level `data.code`).
  - `JSON.parse` on non-JSON responses (HTML 502 from a proxy) throws — guard it.
  - Handle 401 globally (logout + redirect to login), 403 (no role), 429 (`Retry-After`).
  - Use `AbortController` in effects (pattern exists in `auth.jsx` with an `alive` flag).
- **Ops contract (0.4.2):** login is `POST /v1/ops/auth/login {login, password}` → `POST /v1/ops/auth/2fa`; plus `/renew`, `/step-up`, `/logout`. Executors: `GET /v1/ops/executors`, `GET /v1/ops/executors/{id}`, `POST /v1/ops/executors/{id}/verification`, `block/unblock`; orders, complaints, landmarks, zones, audit, `GET /v1/ops/executors/live`, WS `/v1/ops/ws`. The admin code calls `/v1/ops/me`, `/v1/ops/skills/*`, `/v1/ops/executors/{id}/documents/{docId}` and sends `{email, password, totp}` in one request — **not in the contract**. **Rule (decision 1): the contract wins.** Login becomes the two-step `login`/`2fa` flow; the operator profile comes from the login/2fa response; `/v1/ops/skills/*` and executor documents are staging-only — don't wire them until they are in contract 0.5 (list them in `staging-vs-contract.md`, section "Staging-only"). Superapp admin endpoints (partners, moderation, tariffs, commissions, payouts) are in `tz-backend-superapp.md` §6.9 — contract 0.5, not yet available.
- **Data-heavy UI:** server-side pagination/filtering per contract query params; URL holds filter state (`useSearchParams`) so views are shareable; no polling faster than 10 s — use the ops WS for live data.
- **Money/tariff/commission forms:** strict validation (integers in UZS, percent 0–100 with bounds from spec), confirmation dialog, step-up auth when the contract requires it, and an audit reason field. A wrong number here is a financial incident (from `zoomer-admin.md`).
- **Region scope:** operators see only their `regionScope` — never filter only on the client.

## 5. i18n

- i18next with `uz` (fallback), `ru`, `en`; all three files currently have the same 169 keys — keep them in sync (add a key to all three; `en` may copy `uz` if no translation, mark with `TODO(en)`).
- ~46 JSX lines still contain literal text — move to keys when touching.
- Dates/numbers via `Intl` with `uz-Latn-UZ` / `ru-RU`; money via one helper (`88 000 soʻm`).

## 6. UI rules

- Figma 1:1 via Figma MCP (admin frames). Desktop first, usable on a tablet (from `zoomer-admin.md`).
- Introduce CSS custom properties in `index.css` (`--color-accent`, `--radius-md`, spacing scale) and use them in new/edited CSS; don't add new hex literals. Brand accent should match the apps (`#FF5A36`) unless the admin Figma says otherwise.
- Tables: sticky header, empty/loading/error rows, keyboard-accessible row actions. Icons: prefer the existing `public/icons.svg` sprite over new PNGs.

## 7. Maps

- `/map` (live executors) isn't built. When it is: MapLibre GL JS with the same style source as passenger (tile host is an infra task; the library is decided: MapLibre GL JS, no Google Maps), no public OSM tiles in production; don't recenter while the operator pans; cluster markers.

## 8. Security

- **Token in `localStorage`** (`ops-token`) — XSS-readable. Target: httpOnly, Secure, SameSite cookie set by the backend (needs backend support) or memory + short-lived access with renew. Don't store more in localStorage.
- **Test mode:** the "enter without login" button (`enterTestMode`) is visible in production builds and shows the full panel with a demo operator. Guard it with `import.meta.env.DEV` (or remove).
- Staff phone numbers, documents, passport data: never `console.log`, mask phones by role, open documents via short-lived signed URLs only, log document views to audit (contract).
- No secrets in `VITE_*` variables (they are public in the bundle). API base URL from `import.meta.env.VITE_API_URL`.
- Add a CSP and `X-Frame-Options: DENY`/`frame-ancestors 'none'` at the hosting layer (Viki).

## 9. Definition of done

Root DoD + `npm run lint` 0 errors, `npm run build` passes, all three locale files have the same keys, no direct `fetch` in pages, roles/region checked against `/v1/ops/me` (or its contract replacement).

## 10. Don'ts

- Don't touch mobile apps or backend from an admin task.
- Don't add UI kits, chart/table libraries, state managers or start the TS migration without approval.
- Don't hard-code operator credentials or tokens, even for testing.

## 11. Release & deployment compliance (web admin)

- **Hosting:** static Vite build on Vercel (Viki reports deploys); SPA fallback rewrite to `index.html`; separate projects/env for staging (`api.staging.driveuz.uz`) and production (`api.driveuz.uz`) via `VITE_API_URL`.
- **Headers (hosting layer):** `Strict-Transport-Security: max-age=63072000; includeSubDomains`, CSP (`default-src 'self'; connect-src https://api.driveuz.uz wss://api.driveuz.uz <tile host>; frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`.
- **Access:** not indexed (`robots.txt` disallow + `X-Robots-Tag: noindex`); consider Vercel deployment protection or IP allow-list for staging previews; no test-mode button in production builds.
- **Release gate:** `npm run lint` 0 errors, `npm run build`, smoke test login → executors list on staging, then promote. Source maps not publicly served.
- **Data:** operators see PII (phones, documents) — audit logging and role masking come from the contract; no PII in analytics/error tools.
