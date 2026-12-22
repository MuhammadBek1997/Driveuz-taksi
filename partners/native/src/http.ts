import { API_URL } from './config'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type SessionTokens = { accessToken: string; refreshToken: string }

let tokens: SessionTokens | null = null
let refreshTask: Promise<string | null> | null = null

export function setTokens(next: SessionTokens | null) {
  tokens = next
}

export function getAccessToken() {
  return tokens?.accessToken ?? null
}

function isRec(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

export function readApiMessage(data: unknown, fallback = 'So‘rov bajarilmadi'): string {
  if (!isRec(data)) return fallback
  if (isRec(data.error)) return str(data.error.message) ?? str(data.error.code) ?? fallback
  return str(data.message) ?? str(data.code) ?? fallback
}

export function readApiCode(data: unknown): string {
  if (!isRec(data)) return 'UNKNOWN'
  if (isRec(data.error)) return str(data.error.code) ?? 'UNKNOWN'
  return str(data.code) ?? 'UNKNOWN'
}

async function refreshAccess(): Promise<string | null> {
  if (!tokens?.refreshToken) {
    tokens = null
    return null
  }
  if (!refreshTask) {
    refreshTask = fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    })
      .then(async (res) => {
        const data: unknown = await res.json().catch(() => null)
        if (!res.ok || !isRec(data) || !str(data.accessToken) || !str(data.refreshToken)) {
          tokens = null
          return null
        }
        tokens = { accessToken: str(data.accessToken)!, refreshToken: str(data.refreshToken)! }
        return tokens.accessToken
      })
      .catch(() => {
        tokens = null
        return null
      })
      .finally(() => {
        refreshTask = null
      })
  }
  return refreshTask
}

export async function api<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': 'uz',
    'X-Platform': 'android',
  }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  const useAuth = init.auth !== false
  if (useAuth && tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`

  const send = () =>
    fetch(`${API_URL}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })

  let res = await send()
  if (res.status === 401 && useAuth && tokens?.refreshToken) {
    const next = await refreshAccess()
    if (next) {
      headers.Authorization = `Bearer ${next}`
      res = await send()
    }
  }

  const data: unknown = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, readApiCode(data), readApiMessage(data))
  }
  return data as T
}
