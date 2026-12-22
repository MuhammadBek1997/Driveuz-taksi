import axios, { AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import api, { toApiError } from '../services/api'
import { createOrder } from '../services/orders'
import { loadDeviceId } from '../services/secure'
import { useAuthStore } from '../store/authStore'

type Sent = { url: string; headers: AxiosHeaders; data: unknown }

function reply(config: InternalAxiosRequestConfig, status: number, data: unknown, headers: Record<string, string> = {}) {
  const response = { data, status, statusText: String(status), headers, config }
  if (status >= 400) {
    return Promise.reject(new axios.AxiosError(`HTTP ${status}`, 'ERR_BAD_RESPONSE', config, null, response))
  }
  return Promise.resolve(response)
}

function script(steps: ((config: InternalAxiosRequestConfig) => Promise<unknown>)[]) {
  const sent: Sent[] = []
  const adapter: AxiosAdapter = (config) => {
    sent.push({ url: config.url ?? '', headers: AxiosHeaders.from(config.headers), data: config.data ? JSON.parse(String(config.data)) : undefined })
    const step = steps.shift()
    if (!step) throw new Error(`unexpected request ${config.url}`)
    return step(config) as ReturnType<AxiosAdapter>
  }
  api.defaults.adapter = adapter
  return sent
}

const stagingOrder = {
  id: 'o1',
  type: 'taxi',
  state: 'searching',
  version: 1,
  price: { amount: 12000, currency: 'UZS' },
  paymentMethod: 'cash',
  scheduledAt: null,
  comment: null,
  cancelReason: null,
  lateCancel: false,
  createdAt: '2026-12-06T07:00:00.000Z',
  delivery: null,
}

const input = {
  quoteId: 'q1',
  tariff: 'standard',
  pickup: { location: { lat: 40.27451, lng: 68.82213 } },
  dropoff: { location: { lat: 40.26102, lng: 68.80977 } },
  payment: { method: 'cash' as const, payer: 'passenger' as const },
}

beforeAll(async () => {
  await loadDeviceId()
})

beforeEach(() => {
  useAuthStore.setState({ token: 'access-1', refreshToken: 'refresh-1', ready: true })
})

describe('api client', () => {
  it('sends contract headers on every request', async () => {
    const sent = script([(config) => reply(config, 201, stagingOrder)])
    await createOrder(input, 'key-1')
    const headers = sent[0].headers
    expect(headers.get('Accept-Language')).toBe('uz')
    expect(headers.get('X-Platform')).toMatch(/^(android|ios)$/)
    expect(headers.get('X-App-Version')).toBeTruthy()
    expect(headers.get('X-Device-Id')).toMatch(/^[0-9a-f-]{36}$/)
    expect(headers.get('X-Request-Id')).toMatch(/^[0-9a-f-]{36}$/)
    expect(headers.get('Authorization')).toBe('Bearer access-1')
    expect(headers.get('Idempotency-Key')).toBe('key-1')
    expect(sent[0].data).toEqual({ type: 'taxi', quoteId: 'q1', paymentMethod: 'cash', comment: null })
  })

  it('waits Retry-After on 429 and replays with the same Idempotency-Key', async () => {
    jest.useFakeTimers()
    const sent = script([
      (config) => reply(config, 429, { code: 'RATE_LIMITED', message: 'slow down', traceId: 't' }, { 'retry-after': '2' }),
      (config) => reply(config, 201, stagingOrder),
    ])
    const pending = createOrder(input, 'key-2')
    await jest.advanceTimersByTimeAsync(2_000)
    const order = await pending
    jest.useRealTimers()
    expect(order.status).toBe('searching')
    expect(sent).toHaveLength(2)
    expect(sent[1].headers.get('Idempotency-Key')).toBe('key-2')
  })

  it('refreshes once on 401 and retries with the new token', async () => {
    const refresh = jest.spyOn(axios, 'post').mockResolvedValueOnce({ data: { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 900 } })
    const sent = script([
      (config) => reply(config, 401, { code: 'UNAUTHENTICATED', message: 'expired', traceId: 't' }),
      (config) => reply(config, 200, stagingOrder),
    ])
    await api.get('/v1/orders/o1')
    expect(refresh).toHaveBeenCalledWith(expect.stringContaining('/v1/auth/refresh'), { refreshToken: 'refresh-1' }, expect.anything())
    expect(sent[1].headers.get('Authorization')).toBe('Bearer access-2')
    expect(useAuthStore.getState().token).toBe('access-2')
    refresh.mockRestore()
  })

  it('maps staging errors to a typed ApiError with a local message', async () => {
    script([(config) => reply(config, 422, { code: 'QUOTE_EXPIRED', message: 'quote expired', traceId: 'tr-9' })])
    const error = await createOrder(input, 'key-3').then(() => null, toApiError)
    expect(error).toMatchObject({ status: 422, code: 'QUOTE_EXPIRED', traceId: 'tr-9', retryable: false })
    expect(error?.message).toBe('Narx eskirdi. Narxni qayta hisoblang.')
  })

  it('treats a lost connection as retryable', async () => {
    script([(config) => Promise.reject(new axios.AxiosError('Network Error', 'ERR_NETWORK', config))])
    const error = await createOrder(input, 'key-4').then(() => null, toApiError)
    expect(error).toMatchObject({ status: null, code: 'NETWORK_ERROR', retryable: true })
  })
})
