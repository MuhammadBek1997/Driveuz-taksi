import api from './api'
import type { OtpChallenge } from './contract'
import { toOtpChallenge, toStagingOtpRequest, toStagingOtpVerify, toTokens, toUserRef } from './stagingDrift'

export interface ClientSession {
  accessToken: string
  refreshToken: string
  id: string
  phone: string
}

export async function requestOtp(phone: string): Promise<OtpChallenge> {
  const res = await api.post<unknown>('/v1/auth/otp/request', toStagingOtpRequest(phone))
  return toOtpChallenge(res.data)
}

export async function verifyOtp(input: { requestId: string; code: string; phone: string }): Promise<ClientSession> {
  const res = await api.post<unknown>('/v1/auth/otp/verify', toStagingOtpVerify(input))
  const tokens = toTokens(res.data)
  let user = toUserRef(res.data)
  if (!user) {
    // TODO(staging-drift: E-02) staging returns only tokens; the user comes from GET /v1/me.
    const me = await api.get<unknown>('/v1/me', { headers: { Authorization: `Bearer ${tokens.accessToken}` } })
    user = toUserRef(me.data)
  }
  return {
    ...tokens,
    id: user?.id ?? input.phone,
    phone: user?.phone ?? input.phone,
  }
}
