#!/usr/bin/env node
// Staging geo check without the app: real OTP login, then reverse/search/services at fixed points.
// Usage: node scripts/geo-check.mjs   (asks for phone and SMS code; nothing is saved or printed)
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

const API = process.env.API_URL ?? 'https://api.driveuz.uz'
// Only what the staging spec requires: JSON body for auth, Bearer token for geo. No extra headers.
const JSON_HEADERS = { 'Content-Type': 'application/json' }

// `at` / `near` strings exactly as in the spec examples (GeoAddressOut, GeoSearchOut).
const POINTS = [
  { name: 'spec example (Mustaqillik 12)', at: '40.2753,68.8249' },
  { name: 'Yangiyer center', at: '40.27451,68.82213' },
  { name: 'Khavast center', at: '40.215,68.84' },
  { name: 'Tashkent Amir Temur sq (control)', at: '41.311081,69.240562' },
]
const QUERIES = ['mustaqillik', 'Yangiyer', 'bozor']

async function call(method, path, token, body) {
  const started = Date.now()
  const res = await fetch(`${API}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : JSON_HEADERS,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  const err = data?.error ?? data
  return {
    status: res.status,
    ms: Date.now() - started,
    data,
    code: typeof err?.code === 'string' ? err.code : '',
    traceId: (typeof err?.traceId === 'string' && err.traceId) || res.headers.get('x-trace-id') || '',
    retryAfter: res.headers.get('retry-after'),
  }
}

function line(label, r, extra = '') {
  console.log(`${label.padEnd(48)} ${String(r.status).padEnd(4)} ${String(r.ms).padStart(5)}ms ${r.code.padEnd(16)} ${r.traceId} ${extra}`)
}

function toE164(input) {
  const digits = input.replace(/\D/g, '')
  const phone = digits.length === 9 ? `+998${digits}` : `+${digits}`
  if (!/^\+998[0-9]{9}$/.test(phone)) throw new Error('Phone must be +998 followed by 9 digits')
  return phone
}

async function login() {
  const rl = createInterface({ input: stdin, output: stdout })
  try {
    const phone = toE164((await rl.question('Phone (+998XXXXXXXXX or 9 digits): ')).trim())
    const otp = await call('POST', '/v1/auth/otp/request', null, { phone })
    if (otp.status !== 200) {
      const wait = otp.retryAfter ?? otp.data?.details?.retryAfterSec ?? otp.data?.error?.details?.retryAfterSec
      throw new Error(`otp/request ${otp.status} ${otp.code} ${otp.traceId}${wait ? ` — retry after ${wait} s` : ''}`)
    }
    const code = (await rl.question('SMS code: ')).trim()
    const verify = await call('POST', '/v1/auth/otp/verify', null, {
      challengeId: otp.data.challengeId,
      code,
      audience: 'client',
    })
    if (verify.status !== 200 || typeof verify.data?.accessToken !== 'string') {
      throw new Error(`otp/verify ${verify.status} ${verify.code} ${verify.traceId}`)
    }
    return verify.data.accessToken
  } finally {
    rl.close()
  }
}

async function main() {
  const token = await login()
  console.log(`\nAPI ${API}\n`)

  for (const p of POINTS) {
    const r = await call('GET', `/v1/geo/reverse?at=${p.at}`, token)
    const msg = r.data?.error?.message ?? r.data?.message ?? ''
    line(`reverse  ${p.name}`, r, r.status === 200 ? `address="${r.data?.address ?? ''}"` : `message="${msg}"`)
  }
  for (const q of QUERIES) {
    const r = await call('GET', `/v1/geo/search?q=${encodeURIComponent(q)}&near=${POINTS[0].at}`, token)
    line(`search   "${q}" near spec example`, r, Array.isArray(r.data?.items) ? `items=${r.data.items.length}` : '')
  }
  for (const p of [POINTS[1], POINTS[3]]) {
    const r = await call('GET', `/v1/services?near=${p.at}`, token)
    const codes = Array.isArray(r.data?.services) ? r.data.services.map((s) => s?.code).join('|') : ''
    line(`services ${p.name}`, r, r.status === 200 ? `regionId=${r.data?.regionId ?? 'null'} codes=${codes || '-'}` : '')
  }
  const route = await call('GET', `/v1/geo/route?from=${POINTS[1].at}&to=${POINTS[0].at}`, token)
  line('route    Yangiyer center → spec example', route, route.status === 200 ? `distanceM=${route.data?.distanceM} approx=${route.data?.approx}` : '')
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  // exitCode instead of exit(): exiting while readline closes trips a libuv assertion on Windows.
  process.exitCode = 1
})
