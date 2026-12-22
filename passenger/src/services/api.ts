import axios, { AxiosError, AxiosHeaders, InternalAxiosRequestConfig } from 'axios'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { useAuthStore } from '../store/authStore'
import { usePrefs } from '../store/prefsStore'
import { API_URL } from './config'
import { errorText } from './errorText'
import { newId } from './ids'
import { currentDeviceId } from './secure'
import { readErrorBody, toStagingRefresh, toTokens } from './stagingDrift'

const TIMEOUT_MS = 20_000
const MAX_RETRY_AFTER_MS = 30_000

export const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0'

export function contentLanguage(): 'uz' | 'ru' {
  return usePrefs.getState().lang === 'RU' ? 'ru' : 'uz'
}

export function contractHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Accept-Language': contentLanguage(),
    'X-App-Version': APP_VERSION,
    'X-Platform': Platform.OS === 'ios' ? 'ios' : 'android',
    'X-Request-Id': newId(),
  }
  const deviceId = currentDeviceId()
  if (deviceId) headers['X-Device-Id'] = deviceId
  return headers
}

export class ApiError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string,
    message: string,
    readonly traceId: string | null,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  // Network loss, timeouts, 5xx and 429 may succeed later with the same Idempotency-Key.
  get retryable() {
    return this.status === null || this.status === 429 || this.status >= 500
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const lang = contentLanguage()
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null
    const body = readErrorBody(error.response?.data)
    if (body) return new ApiError(status, body.code, errorText(body.code, lang, body.message), body.traceId ?? null, body.details)
    if (!error.response) {
      const code = error.code === 'ECONNABORTED' ? 'TIMEOUT' : 'NETWORK_ERROR'
      return new ApiError(null, code, errorText(code, lang), null)
    }
    return new ApiError(status, `HTTP_${status}`, errorText('', lang), null)
  }
  return new ApiError(null, 'UNKNOWN', errorText('', lang), null)
}

export function apiError(error: unknown): string {
  return toApiError(error).message
}

const api = axios.create({ baseURL: API_URL, timeout: TIMEOUT_MS })

let refreshTask: Promise<string | null> | null = null

function refreshAccess(): Promise<string | null> {
  const { token, refreshToken } = useAuthStore.getState()
  // DEV bypass tokens are not known to the backend; keep the session instead of logging out.
  if (__DEV__ && (token === 'dev' || token === 'demo')) return Promise.resolve(null)
  if (!refreshToken) {
    if (token) useAuthStore.getState().logout()
    return Promise.resolve(null)
  }
  if (!refreshTask) {
    refreshTask = axios
      .post(`${API_URL}/v1/auth/refresh`, toStagingRefresh(refreshToken), { timeout: TIMEOUT_MS, headers: contractHeaders() })
      .then((res) => {
        const next = toTokens(res.data)
        useAuthStore.getState().applyTokens(next.accessToken, next.refreshToken)
        return next.accessToken
      })
      .catch((error: unknown) => {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined
        if (status === 401 || status === 403) useAuthStore.getState().logout()
        return null
      })
      .finally(() => {
        refreshTask = null
      })
  }
  return refreshTask
}

api.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers)
  for (const [name, value] of Object.entries(contractHeaders())) {
    if (!headers.has(name)) headers.set(name, value)
  }
  const token = useAuthStore.getState().token
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  config.headers = headers
  return config
})

type RetryConfig = InternalAxiosRequestConfig & { _authRetry?: boolean; _rateRetry?: boolean }

function retryAfterMs(error: AxiosError): number {
  const header = Number(error.response?.headers?.['retry-after'])
  const body = readErrorBody(error.response?.data)?.details?.retryAfterSec
  const sec = Number.isFinite(header) && header > 0 ? header : typeof body === 'number' ? body : 1
  return Math.min(sec * 1000, MAX_RETRY_AFTER_MS)
}

function canReplay(config: RetryConfig) {
  const method = (config.method ?? 'get').toLowerCase()
  return method === 'get' || AxiosHeaders.from(config.headers).has('Idempotency-Key')
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined
    if (!config) return Promise.reject(error)
    const status = error.response?.status

    if (status === 429 && !config._rateRetry && canReplay(config)) {
      config._rateRetry = true
      await new Promise((resolve) => setTimeout(resolve, retryAfterMs(error)))
      return api.request(config)
    }

    const url = config.url ?? ''
    if (status !== 401 || config._authRetry || url.includes('/v1/auth/')) return Promise.reject(error)
    config._authRetry = true
    const access = await refreshAccess()
    if (!access) return Promise.reject(error)
    config.headers = AxiosHeaders.from(config.headers).set('Authorization', `Bearer ${access}`)
    return api.request(config)
  },
)

export default api
