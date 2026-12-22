/**
 * Taxi API probe for staging: logs in with a test OTP and checks what each endpoint
 * the passenger app uses actually returns, against contract 0.4.2 and the staging spec.
 *
 *   DOCS_USER=… DOCS_PASS=… X_TEST_TOKEN=… node scripts/api-probe.mjs 900000001 [--order] [--out report.json]
 *
 * --order also creates a taxi order and cancels it (staging only).
 * Prints no tokens; the phone is masked. Secrets come only from the environment.
 */
import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'

const API = (process.env.API_URL || 'https://api.driveuz.uz').replace(/\/+$/, '')
const args = process.argv.slice(2)
const digits = String(args.find((a) => /^\d{9}$/.test(a)) || '')
const withOrder = args.includes('--order')
const outIdx = args.indexOf('--out')
const outFile = outIdx >= 0 ? args[outIdx + 1] : null
if (!digits) {
  console.error('Usage: node scripts/api-probe.mjs 900000001 [--order] [--out report.json]')
  process.exit(1)
}
const { DOCS_USER, DOCS_PASS, X_TEST_TOKEN } = process.env
if (!DOCS_USER || !DOCS_PASS || !X_TEST_TOKEN) {
  console.error('Set DOCS_USER, DOCS_PASS and X_TEST_TOKEN in the environment.')
  process.exit(1)
}

const phone = `+998${digits}`
const masked = `+998${digits.slice(0, 2)}***${digits.slice(7)}`
const deviceId = randomUUID()
const pickup = { lat: 40.27451, lng: 68.82213 }
const dropoff = { lat: 40.26102, lng: 68.80977 }
const coord = (p) => `${p.lat},${p.lng}`
const results = []
let token = null

function shape(value, depth = 0) {
  if (Array.isArray(value)) return value.length ? [shape(value[0], depth + 1)] : []
  if (value && typeof value === 'object') {
    if (depth > 3) return '{…}'
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v, depth + 1)]))
  }
  return value === null ? 'null' : typeof value
}

async function call(name, method, path, { body, headers = {}, expect = [], contract = [] } = {}) {
  const started = Date.now()
  const requestId = randomUUID()
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept-Language': 'uz',
      'X-App-Version': 'probe',
      'X-Platform': 'android',
      'X-Device-Id': deviceId,
      'X-Request-Id': requestId,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  }).catch((error) => ({ ok: false, status: 0, error }))
  const ms = Date.now() - started
  let data = null
  if (res.status) data = await res.json().catch(() => null)
  const keys = data && typeof data === 'object' ? Object.keys(data) : []
  const missingStaging = expect.filter((k) => !keys.includes(k))
  const missingContract = contract.filter((k) => !keys.includes(k))
  const echoed = data?.traceId === requestId || data?.error?.traceId === requestId
  const entry = {
    name,
    request: `${method} ${path.replace(/\d{9,}/g, '…')}`,
    status: res.status,
    ms,
    ok: res.ok,
    errorCode: data?.error?.code ?? data?.code ?? null,
    errorEnvelope: data?.error ? 'contract' : data?.code ? 'staging-top-level' : null,
    traceIdEchoesRequestId: data && !res.ok ? echoed : undefined,
    missingStagingFields: missingStaging,
    missingContractFields: missingContract,
    shape: shape(data),
  }
  results.push(entry)
  const flag = res.ok ? 'OK ' : 'ERR'
  console.log(`${flag} ${String(res.status).padEnd(3)} ${String(ms).padStart(5)}ms  ${name}${missingContract.length ? `  (contract missing: ${missingContract.join(', ')})` : ''}`)
  return { res, data }
}

console.log(`Probe ${API} as ${masked}\n`)

await call('health', 'GET', '/health', { expect: ['status', 'env'] })
const otp = await call('otp request (staging shape)', 'POST', '/v1/auth/otp/request', {
  body: { phone },
  expect: ['challengeId', 'retryAfterSec'],
  contract: ['requestId', 'codeLength', 'expiresInSec', 'resendAfterSec'],
})
const challengeId = otp.data?.challengeId
const basic = Buffer.from(`${DOCS_USER}:${DOCS_PASS}`).toString('base64')
const codeRes = await fetch(`${API}/v1/test/otp?phone=${encodeURIComponent(phone)}`, {
  headers: { Authorization: `Basic ${basic}`, 'X-Test-Token': X_TEST_TOKEN },
})
const code = (await codeRes.json().catch(() => ({}))).code
if (!challengeId || !code) {
  console.error(`\nCannot continue: challenge ${challengeId ? 'ok' : 'missing'}, test OTP status ${codeRes.status}`)
  process.exit(2)
}
const verify = await call('otp verify (staging shape)', 'POST', '/v1/auth/otp/verify', {
  body: { challengeId, code, audience: 'client' },
  expect: ['accessToken', 'refreshToken', 'expiresIn'],
  contract: ['accessToken', 'refreshToken', 'accessExpiresAt', 'refreshExpiresAt', 'user'],
})
token = verify.data?.accessToken ?? null
const refreshToken = verify.data?.refreshToken
if (!token) process.exit(3)

await call('me', 'GET', '/v1/me', { expect: ['id', 'phone'], contract: ['id', 'phone', 'firstName', 'lastName', 'language', 'roles'] })
await call('me/state', 'GET', '/v1/me/state', { expect: ['activeOrder', 'activeOrders', 'lastSeq'], contract: ['serverTime', 'lastSeq', 'role', 'activeOrders', 'unreadNotices'] })
await call('services near pickup', 'GET', `/v1/services?near=${coord(pickup)}`, { expect: ['regionId', 'services'], contract: ['items'] })
await call('geo search', 'GET', `/v1/geo/search?q=${encodeURIComponent('bozor')}&near=${coord(pickup)}`, { expect: ['items'], contract: ['items', 'inServiceArea'] })
await call('geo reverse (staging at=)', 'GET', `/v1/geo/reverse?at=${coord(pickup)}`, {
  expect: ['address', 'point'],
  contract: ['street', 'settlement', 'zoneId', 'inServiceArea', 'nearestLandmark'],
})
await call('geo reverse (contract lat/lng)', 'GET', `/v1/geo/reverse?lat=${pickup.lat}&lng=${pickup.lng}`)
await call('geo route (staging GET)', 'GET', `/v1/geo/route?from=${coord(pickup)}&to=${coord(dropoff)}`, {
  expect: ['distanceM', 'durationS', 'polyline', 'approx'],
  contract: ['distanceM', 'durationSec', 'polyline'],
})
await call('geo route (contract POST)', 'POST', '/v1/geo/route', { body: { from: pickup, to: dropoff } })
await call('geo route outside region (Tashkent)', 'GET', `/v1/geo/route?from=41.3111,69.2797&to=41.3275,69.2817`)

const services = results.find((r) => r.name === 'services near pickup')
const svc = await fetch(`${API}/v1/services?near=${coord(pickup)}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => null)
const serviceType = svc?.services?.find((s) => s.enabled)?.code ?? svc?.items?.[0]?.code ?? 'taxi'
const fare = await call(`fare estimate (${serviceType})`, 'POST', '/v1/fares/estimate', {
  body: { serviceType, from: { lat: pickup.lat, lon: pickup.lng }, to: { lat: dropoff.lat, lon: dropoff.lng } },
  expect: ['quoteId', 'price', 'expiresAt', 'distanceM', 'durationS', 'approx'],
  contract: ['quoteId', 'expiresAt', 'route', 'options', 'availablePaymentMethods'],
})
await call('fare estimate outside region', 'POST', '/v1/fares/estimate', {
  body: { serviceType, from: { lat: 41.3111, lon: 69.2797 }, to: { lat: 41.3275, lon: 69.2817 } },
})
await call('fare estimate (contract body)', 'POST', '/v1/fares/estimate', {
  body: { type: 'taxi', pickup: { location: pickup }, dropoff: { location: dropoff } },
})

if (withOrder && fare.data?.quoteId) {
  const key = randomUUID()
  const body = { type: 'taxi', quoteId: fare.data.quoteId, paymentMethod: 'cash', comment: null }
  const created = await call('order create', 'POST', '/v1/orders', {
    body,
    headers: { 'Idempotency-Key': key },
    expect: ['id', 'state', 'version', 'price'],
    contract: ['order'],
  })
  const replay = await call('order create replay (same key, same body)', 'POST', '/v1/orders', { body, headers: { 'Idempotency-Key': key } })
  const sameOrder = replay.data?.id && replay.data.id === created.data?.id
  results.push({ name: 'idempotent replay returns same order', ok: Boolean(sameOrder) })
  console.log(`${sameOrder ? 'OK ' : 'ERR'}             idempotent replay returns same order`)
  const id = created.data?.id ?? created.data?.order?.id
  if (id) {
    await call('order get', 'GET', `/v1/orders/${id}`, { expect: ['id', 'state', 'version'], contract: ['order'] })
    await call('me/state with active order', 'GET', '/v1/me/state')
    await call('order cancel with clientActionId (contract)', 'POST', `/v1/orders/${id}/cancel`, {
      body: { reason: 'changed_plans', expectedVersion: created.data?.version ?? 1, clientActionId: randomUUID() },
    })
    await call('order cancel stale version', 'POST', `/v1/orders/${id}/cancel`, { body: { reason: 'changed_plans', expectedVersion: 0 } })
    await call('order cancel (staging shape)', 'POST', `/v1/orders/${id}/cancel`, {
      body: { reason: 'changed_plans', expectedVersion: created.data?.version ?? 1 },
      expect: ['id', 'state', 'version'],
    })
  }
}

await call('push token (contract route)', 'PUT', `/v1/me/devices/${deviceId}/push-token`, { body: { provider: 'expo', token: 'ExponentPushToken[probe]' } })
await call('refresh (staging shape)', 'POST', '/v1/auth/refresh', { body: { refreshToken }, expect: ['accessToken', 'refreshToken'] })
await call('ws handshake without auth', 'GET', '/v1/ws')
await call('rate limit header on bad route', 'GET', '/v1/does-not-exist')

if (outFile) {
  writeFileSync(outFile, JSON.stringify({ api: API, at: new Date().toISOString(), services: services?.shape, results }, null, 2))
  console.log(`\nWrote ${outFile}`)
}
