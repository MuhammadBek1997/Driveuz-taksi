import { API_URL, TOKEN_KEY } from './config'

// Step-up token (yozish amallari uchun) faqat xotirada turadi — localStorage’da emas.
const STEP_UP_MAX_MS = 5 * 60 * 1000
let stepUpSession = null
let onUnauthorized = null

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setStepUpToken(token, expiresInSec) {
  const ttl = Number.isFinite(expiresInSec)
    ? Math.min(expiresInSec * 1000, STEP_UP_MAX_MS)
    : STEP_UP_MAX_MS
  stepUpSession = { token, expiresAt: Date.now() + ttl }
}

export function getStepUpToken() {
  if (!stepUpSession) return ''
  if (Date.now() >= stepUpSession.expiresAt) {
    stepUpSession = null
    return ''
  }
  return stepUpSession.token
}

export function clearStepUpToken() {
  stepUpSession = null
}

// AuthProvider 401 da logout qilishi uchun bir marta bog‘lanadi.
export function setUnauthorizedHandler(handler) {
  onUnauthorized = typeof handler === 'function' ? handler : null
}

export class ApiError extends Error {
  constructor(status, code, message, traceId, details) {
    super(message || code || `HTTP ${status}`)
    this.status = status
    this.code = code
    this.traceId = traceId
    this.details = details
    this.retryAfterSec = undefined
  }
}

// Javob JSON bo‘lmasa (masalan, proxy HTML xatosi) null qaytaramiz, parse xatosi yuqoriga chiqmasin.
export function parseBody(text) {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function parseRetryAfter(value) {
  const sec = Number(value)
  return Number.isFinite(sec) && sec > 0 ? sec : undefined
}

// Staging: {code,message,details,traceId}; contract: {error:{…}}. Ikkala formatni o‘qiymiz.
// TODO(staging-drift: G-01) — backend contract envelope ga o‘tganda faqat data.error qoladi.
export function readErrorEnvelope(data) {
  if (!data || typeof data !== 'object') {
    return { code: undefined, message: undefined, traceId: undefined, details: undefined, retryAfterSec: undefined }
  }
  const nested = data.error && typeof data.error === 'object' ? data.error : null
  return {
    code: nested?.code ?? data.code,
    message: nested?.message ?? data.message,
    traceId: nested?.traceId ?? data.traceId,
    details: nested?.details ?? data.details,
    retryAfterSec: nested?.retryAfterSec ?? data.retryAfterSec,
  }
}

// Ops API chaqiruvi: token sarlavhasi, JSON, bir xil xato konverti.
// stepUp: true — yozish amali; step-up token bo‘lmasa tarmoqqa chiqmasdan STEP_UP_REQUIRED.
export async function apiFetch(path, { method = 'GET', body, headers, signal, stepUp = false } = {}) {
  const token = stepUp ? getStepUpToken() : getToken()
  if (stepUp && !token) {
    throw new ApiError(403, 'STEP_UP_REQUIRED')
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const data = parseBody(await res.text())
  if (!res.ok) {
    const envelope = readErrorEnvelope(data)
    if (envelope.code === 'STEP_UP_REQUIRED') clearStepUpToken()
    const err = new ApiError(res.status, envelope.code, envelope.message, envelope.traceId, envelope.details)
    err.retryAfterSec = parseRetryAfter(res.headers.get('Retry-After')) ?? parseRetryAfter(envelope.retryAfterSec)

    // Muddati o‘tgan / yaroqsiz token — sessiyani tozalaymiz (login sahifasiga qaytadi).
    // Test rejimda token yo‘q; 401 logout qilmasin.
    if (res.status === 401 && !stepUp && onUnauthorized) {
      onUnauthorized(err)
    }
    throw err
  }
  return data
}
