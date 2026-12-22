import {
  readErrorBody,
  toFareEstimate,
  toOrder,
  toOtpChallenge,
  toReverseHit,
  toRouteResult,
  toStagingCancel,
  toStagingCreateOrder,
  toStagingFareRequest,
} from '../services/stagingDrift'

const pickup = { location: { lat: 40.27451, lng: 68.82213 }, landmark: 'Dehqon bozori' }
const dropoff = { location: { lat: 40.26102, lng: 68.80977 }, landmark: "5-maktab ro'parasi" }

describe('readErrorBody', () => {
  it('reads the contract envelope', () => {
    expect(readErrorBody({ error: { code: 'QUOTE_EXPIRED', message: 'Narx eskirdi', traceId: 't1' } })).toEqual({
      code: 'QUOTE_EXPIRED',
      message: 'Narx eskirdi',
      details: undefined,
      traceId: 't1',
    })
  })

  it('reads the staging top-level shape', () => {
    const body = readErrorBody({ code: 'VALIDATION_ERROR', message: 'request validation failed', details: { errors: [] }, traceId: 't2' })
    expect(body?.code).toBe('VALIDATION_ERROR')
    expect(body?.details).toEqual({ errors: [] })
  })

  it('returns null for non-error bodies', () => {
    expect(readErrorBody('Bad Gateway')).toBeNull()
    expect(readErrorBody({ status: 'ok' })).toBeNull()
  })
})

describe('toOrder', () => {
  it('maps the staging flat order (state, at_dropoff, price)', () => {
    const order = toOrder({
      id: 'o1',
      type: 'taxi',
      state: 'at_dropoff',
      version: 3,
      price: { amount: 12000, currency: 'UZS' },
      paymentMethod: 'cash',
      createdAt: '2026-10-03T13:38:20.000Z',
    })
    expect(order).toMatchObject({ id: 'o1', status: 'arrived_dropoff', version: 3, fare: { quoted: { amount: 12000, currency: 'UZS' } }, driver: null })
  })

  it('maps the contract wrapped order with driver', () => {
    const order = toOrder({
      order: {
        id: '0192f3a1',
        type: 'taxi',
        status: 'assigned',
        version: 4,
        createdAt: '2026-10-03T13:38:20.000Z',
        statusChangedAt: '2026-10-03T13:38:51.004Z',
        pickup: { location: pickup.location, landmark: 'Dehqon bozori', zoneId: 'yangiyer-center' },
        fare: { quoted: { amount: 12000, currency: 'UZS' }, final: { amount: 12000, currency: 'UZS' } },
        driver: {
          id: 'd1',
          firstName: 'Akmal',
          rating: 4.9,
          vehicle: { model: 'Chevrolet Cobalt', color: 'oq', plate: '20 A 123 BC' },
          position: { lat: 40.27011, lng: 68.81892, hdg: 75, ts: '2026-10-03T13:40:02.000Z' },
          etaSec: 180,
        },
        allowedActions: ['cancel', 'call'],
      },
    })
    expect(order.status).toBe('assigned')
    expect(order.pickup?.zoneId).toBe('yangiyer-center')
    expect(order.driver?.vehicle?.plate).toBe('20 A 123 BC')
    expect(order.driver?.position).toMatchObject({ lat: 40.27011, lng: 68.81892, hdg: 75 })
    expect(order.allowedActions).toEqual(['cancel', 'call'])
  })

  it('rejects an order with an unknown status', () => {
    expect(() => toOrder({ id: 'o1', state: 'awaiting_payment', version: 1 })).toThrow()
  })
})

describe('fares', () => {
  it('sends the staging request shape with lon', () => {
    expect(toStagingFareRequest('taxi', pickup, dropoff)).toEqual({
      serviceType: 'taxi',
      from: { lat: 40.27451, lon: 68.82213 },
      to: { lat: 40.26102, lon: 68.80977 },
    })
  })

  it('maps the staging estimate to a single standard option', () => {
    const fare = toFareEstimate({
      quoteId: 'q1',
      price: { amount: 15000, currency: 'UZS' },
      breakdown: [],
      expiresAt: '2026-10-03T13:50:05.000Z',
      distanceM: 9800,
      durationS: 900,
      approx: false,
    })
    expect(fare.route).toEqual({ distanceM: 9800, durationSec: 900, approx: false })
    expect(fare.options).toEqual([{ tariff: 'standard', price: { amount: 15000, currency: 'UZS' } }])
  })

  it('keeps contract options as they are', () => {
    const fare = toFareEstimate({
      quoteId: 'q_0192f3a1c0de',
      expiresAt: '2026-10-03T13:50:05.000Z',
      route: { kind: 'intercity', distanceM: 9800, durationSec: 900 },
      options: [{ tariff: 'standard', price: { amount: 25000, currency: 'UZS' }, pricing: 'fixed_route', etaToPickupSec: 240 }],
      availablePaymentMethods: ['cash'],
    })
    expect(fare.options[0]).toMatchObject({ tariff: 'standard', etaToPickupSec: 240 })
  })
})

describe('orders', () => {
  it('creates a staging order from the quote only', () => {
    expect(
      toStagingCreateOrder({ quoteId: 'q1', tariff: 'standard', pickup, dropoff, payment: { method: 'cash', payer: 'passenger' } }),
    ).toEqual({ type: 'taxi', quoteId: 'q1', paymentMethod: 'cash', comment: null })
  })

  it('maps contract cancel reasons to staging names and drops clientActionId', () => {
    expect(toStagingCancel({ reason: 'long_wait', expectedVersion: 4 })).toEqual({ reason: 'wait_too_long', expectedVersion: 4 })
    expect(toStagingCancel({ reason: 'safety_concern', expectedVersion: 1 })).toEqual({ reason: 'other', expectedVersion: 1 })
  })
})

describe('auth and geo', () => {
  it('maps staging challengeId to requestId', () => {
    expect(toOtpChallenge({ challengeId: '01a24a28', retryAfterSec: 60 })).toEqual({ requestId: '01a24a28', resendAfterSec: 60 })
  })

  it('reads staging durationS and contract durationSec', () => {
    expect(toRouteResult({ distanceM: 100, durationS: 20, polyline: null, approx: true }).durationSec).toBe(20)
    expect(toRouteResult({ distanceM: 100, durationSec: 30, polyline: 'abc' }).durationSec).toBe(30)
  })

  it('labels a reverse result from staging or contract', () => {
    const at = { lat: 40.2741, lng: 68.82205 }
    expect(toReverseHit({ address: 'Mustaqillik ko‘chasi', point: { lat: 40.2741, lon: 68.82205 } }, at, 'uz')?.address).toBe('Mustaqillik ko‘chasi')
    expect(toReverseHit({ suggestedLandmarkText: 'Dehqon bozoridan ≈50 m shimolda', inServiceArea: true }, at, 'uz')?.address).toBe(
      'Dehqon bozoridan ≈50 m shimolda',
    )
    expect(toReverseHit({ nearestLandmark: { name: { uz: 'Dehqon bozori', ru: 'Дехканский базар' } }, inServiceArea: true }, at, 'ru')?.address).toBe(
      'Дехканский базар',
    )
  })
})
