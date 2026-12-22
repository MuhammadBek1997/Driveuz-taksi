import api from './api'
import type { CancelReason, FareClassesResult, FareEstimate, LatLng, Order, PlaceInput } from './contract'
import {
  stagingCoord,
  toActiveOrders,
  toFareClassesResult,
  toFareEstimate,
  toOrder,
  toServiceCodes,
  toStagingCancel,
  toStagingCreateOrder,
  toStagingFareRequest,
  type CreateTaxiOrder,
} from './stagingDrift'

export type { CreateTaxiOrder }

// GET /v1/services?near= — first enabled service in the region that covers the point.
export async function getTaxiServiceCode(near: LatLng): Promise<string | null> {
  const res = await api.get<unknown>('/v1/services', { params: { near: stagingCoord(near) } })
  return toServiceCodes(res.data).includes('taxi') ? 'taxi' : null
}

// POST /v1/fares/estimate — fixed price; the quote is valid until expiresAt.
export async function estimateFare(input: {
  serviceType: string
  pickup: PlaceInput
  dropoff: PlaceInput
  rideClass?: string
}): Promise<FareEstimate> {
  const res = await api.post<unknown>(
    '/v1/fares/estimate',
    toStagingFareRequest(input.serviceType, input.pickup, input.dropoff, input.rideClass),
  )
  return toFareEstimate(res.data)
}

/** Phase-7: barcha ride klasslar (Ekonom / Komfort / Biznes …) bitta so‘rovda. */
export async function estimateFareClasses(input: {
  serviceType: string
  pickup: PlaceInput
  dropoff: PlaceInput
}): Promise<FareClassesResult> {
  const res = await api.post<unknown>(
    '/v1/fares/estimate/classes',
    toStagingFareRequest(input.serviceType, input.pickup, input.dropoff),
  )
  return toFareClassesResult(res.data)
}

// POST /v1/orders — the caller creates `idempotencyKey` once per tap and reuses it on retry.
export async function createOrder(input: CreateTaxiOrder, idempotencyKey: string): Promise<Order> {
  const res = await api.post<unknown>('/v1/orders', toStagingCreateOrder(input), {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  return toOrder(res.data)
}

export async function getOrder(orderId: string, signal?: AbortSignal): Promise<Order> {
  const res = await api.get<unknown>(`/v1/orders/${orderId}`, { signal })
  return toOrder(res.data)
}

// GET /v1/me/state — non-final orders, used to resume a ride after the app was killed.
export async function getActiveOrders(): Promise<Order[]> {
  const res = await api.get<unknown>('/v1/me/state')
  return toActiveOrders(res.data)
}

export async function cancelOrder(input: {
  orderId: string
  reason: CancelReason
  expectedVersion: number
  clientActionId: string
}): Promise<Order> {
  const res = await api.post<unknown>(`/v1/orders/${input.orderId}/cancel`, toStagingCancel(input))
  return toOrder(res.data)
}
