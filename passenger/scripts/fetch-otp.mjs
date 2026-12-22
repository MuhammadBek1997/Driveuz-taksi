/**
 * Staging OTP helper. Staging uses a stub SMS provider — no real SMS arrives.
 * After the app (or this script) calls /v1/auth/otp/request, read the code with:
 *
 *   DOCS_USER=taxi-docs DOCS_PASS=... X_TEST_TOKEN=... node scripts/fetch-otp.mjs 901234567
 *
 * Docs Basic auth + X-Test-Token both required on staging /v1/test/*.
 */
import { Buffer } from 'node:buffer'

// api.staging.driveuz.uz DNS paydo bo‘lgach shu yerga o‘tkaziladi.
const API = process.env.API_URL || 'https://api.driveuz.uz'
const digits = String(process.argv[2] || '').replace(/\D/g, '')
if (digits.length !== 9) {
  console.error('Usage: node scripts/fetch-otp.mjs 901234567')
  process.exit(1)
}
const phone = `+998${digits}`
const user = process.env.DOCS_USER
const pass = process.env.DOCS_PASS
const testToken = process.env.X_TEST_TOKEN
if (!user || !pass || !testToken) {
  console.error('Set DOCS_USER, DOCS_PASS, and X_TEST_TOKEN in the environment.')
  process.exit(1)
}
const basic = Buffer.from(`${user}:${pass}`).toString('base64')

const req = await fetch(`${API}/v1/auth/otp/request`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone }),
})
const reqBody = await req.json()
if (!req.ok) {
  console.error('request failed', req.status, reqBody)
  process.exit(1)
}

const test = await fetch(`${API}/v1/test/otp?phone=${encodeURIComponent(phone)}`, {
  headers: {
    Authorization: `Basic ${basic}`,
    'X-Test-Token': testToken,
  },
})
const testBody = await test.json().catch(() => ({}))
if (!test.ok) {
  console.error('test/otp failed', test.status, testBody)
  process.exit(1)
}

console.log(JSON.stringify({ phone, challengeId: reqBody.challengeId, code: testBody.code, retryAfterSec: reqBody.retryAfterSec }, null, 2))
