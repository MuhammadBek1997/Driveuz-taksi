import api from './api'
import { API_URL } from './config'
import { ensureExecutorProfile } from './executor'

export type OtpChallenge = { requestId: string; resendAfterSec: number }

export type ExecutorSession = {
  accessToken: string
  refreshToken: string
  id: string
  phone: string
  name: string
  status: 'PENDING' | 'APPROVED' | 'BLOCKED'
}

function isRec(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function readError(data: unknown): string {
  if (!isRec(data)) return 'So‘rov bajarilmadi'
  if (isRec(data.error)) {
    return str(data.error.message) ?? str(data.error.code) ?? 'So‘rov bajarilmadi'
  }
  return str(data.message) ?? str(data.code) ?? 'So‘rov bajarilmadi'
}

export function toApiMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const res = (error as { response?: { data?: unknown; status?: number } }).response
    if (res?.data) {
      const message = readError(res.data)
      if (message.includes('executor profile not found')) {
        return 'Haydovchi profili hali yaratilmagan.'
      }
      return message
    }
    if (res?.status) return `HTTP ${res.status}`
  }
  if (error instanceof Error && error.message) return error.message
  return 'Tarmoq xatosi'
}

// TODO(staging-drift: E-01) contract: {phone, app}; staging: {phone}
export async function requestOtp(phone: string): Promise<OtpChallenge> {
  const res = await api.post<unknown>('/v1/auth/otp/request', { phone })
  if (!isRec(res.data)) throw new Error('OTP javobi noto‘g‘ri')
  const requestId = str(res.data.requestId) ?? str(res.data.challengeId)
  if (!requestId) throw new Error('OTP challenge yo‘q')
  return {
    requestId,
    resendAfterSec: num(res.data.resendAfterSec) ?? num(res.data.retryAfterSec) ?? 60,
  }
}

// TODO(staging-drift: E-02) staging: {challengeId, code, audience: executor}
export async function verifyOtp(input: {
  requestId: string
  code: string
  phone: string
}): Promise<ExecutorSession> {
  const res = await api.post<unknown>('/v1/auth/otp/verify', {
    challengeId: input.requestId,
    code: input.code,
    audience: 'executor',
  })
  if (!isRec(res.data)) throw new Error('Token javobi noto‘g‘ri')
  const accessToken = str(res.data.accessToken)
  const refreshToken = str(res.data.refreshToken)
  if (!accessToken || !refreshToken) throw new Error('Token yo‘q')

  let id = input.phone
  let phone = input.phone
  let name = 'Haydovchi'
  let status: ExecutorSession['status'] = 'PENDING'

  try {
    const me = await api.get<unknown>('/v1/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (isRec(me.data)) {
      id = str(me.data.id) ?? id
      phone = str(me.data.phone) ?? phone
      name = str(me.data.displayName) ?? str(me.data.name) ?? name
    }
  } catch {
    // me ixtiyoriy — token bo‘lsa ham kirish mumkin
  }

  try {
    await ensureExecutorProfile(name, accessToken)
    const profile = await api.get<unknown>('/v1/executor/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (isRec(profile.data)) {
      name = str(profile.data.displayName) ?? name
      const raw = str(profile.data.status)?.toUpperCase()
      if (raw === 'APPROVED' || raw === 'ACTIVE') status = 'APPROVED'
      else if (raw === 'BLOCKED' || raw === 'SUSPENDED') status = 'BLOCKED'
      else status = 'PENDING'
    }
  } catch {
    // profil yaratilmasa ham token bilan kirish mumkin; liniya keyin xato beradi
  }

  return { accessToken, refreshToken, id, phone, name, status }
}

/** Staging stub SMS — faqat non-production. */
export async function fetchTestOtp(phone: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${API_URL}/v1/test/otp?phone=${encodeURIComponent(phone)}`,
      { headers: { Accept: 'application/json' } },
    )
    if (!res.ok) return null
    const data: unknown = await res.json()
    if (!isRec(data)) return null
    return str(data.code) ?? str(data.otp) ?? null
  } catch {
    return null
  }
}
