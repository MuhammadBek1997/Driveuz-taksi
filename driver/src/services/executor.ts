import api from './api'
import { newActionId } from './ids'

export type LatLon = { lat: number; lon: number }

export type ExecutorVehicle = {
  id: string
  plate: string
  make: string
  model: string
  vehicleClass: string
  status: string
}

export type ShiftState = {
  status: 'online' | 'offline' | string
  mode: string | null
  vehicleId: string | null
  regionId: string | null
  version: number
}

export type Money = { amount: number; currency: string }

export type ExecutorOffer = {
  id: string
  orderId: string
  state: string
  offeredAt: string
  expiresAt: string
  price: Money | null
  from: LatLon | null
  to: LatLon | null
  delivery: unknown | null
}

export type ExecutorOrder = {
  id: string
  type: string
  state: string
  version: number
  price: Money | null
  from: LatLon | null
  to: LatLon | null
  comment: string | null
  delivery: Record<string, unknown> | null
}

export type ExecutorBalance = {
  balance: number
  debt: number
  debtLimit: number
  cashInTransit: number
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

function toMoney(value: unknown): Money | null {
  if (!isRec(value)) return null
  const amount = num(value.amount)
  const currency = str(value.currency) ?? 'UZS'
  return amount == null ? null : { amount, currency }
}

function toLatLon(value: unknown): LatLon | null {
  if (!isRec(value)) return null
  const lat = num(value.lat)
  const lon = num(value.lon) ?? num(value.lng)
  if (lat == null || lon == null) return null
  return { lat, lon }
}

function toVehicle(value: unknown): ExecutorVehicle | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  if (!id) return null
  return {
    id,
    plate: str(value.plate) ?? '—',
    make: str(value.make) ?? '',
    model: str(value.model) ?? '',
    vehicleClass: str(value.vehicleClass) ?? '',
    status: str(value.status) ?? '',
  }
}

function toOffer(value: unknown): ExecutorOffer | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  const orderId = str(value.orderId)
  if (!id || !orderId) return null
  return {
    id,
    orderId,
    state: str(value.state) ?? 'offered',
    offeredAt: str(value.offeredAt) ?? '',
    expiresAt: str(value.expiresAt) ?? '',
    price: toMoney(value.price),
    from: toLatLon(value.from),
    to: toLatLon(value.to),
    delivery: value.delivery ?? null,
  }
}

function toOrder(value: unknown): ExecutorOrder | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  const version = num(value.version)
  if (!id || version == null) return null
  return {
    id,
    type: str(value.type) ?? 'taxi',
    state: str(value.state) ?? str(value.status) ?? '',
    version,
    price: toMoney(value.price),
    from: toLatLon(value.from) ?? toLatLon(value.pickup),
    to: toLatLon(value.to) ?? toLatLon(value.dropoff),
    comment: str(value.comment) ?? null,
    delivery: isRec(value.delivery) ? value.delivery : null,
  }
}

export function isDeliveryOrder(order: ExecutorOrder | null | undefined): boolean {
  if (!order) return false
  return order.type !== 'taxi' && order.type !== ''
}

export function shiftModeFor(vehicleClass: string): string {
  if (vehicleClass === 'moto') return 'delivery_moto'
  if (vehicleClass === 'van') return 'cargo_van'
  if (vehicleClass === 'truck') return 'cargo_truck'
  return 'taxi'
}

function toShift(value: unknown): ShiftState {
  if (!isRec(value)) return { status: 'offline', mode: null, vehicleId: null, regionId: null, version: 0 }
  return {
    status: str(value.status) ?? 'offline',
    mode: str(value.mode) ?? null,
    vehicleId: str(value.vehicleId) ?? null,
    regionId: str(value.regionId) ?? null,
    version: num(value.version) ?? 0,
  }
}

function httpStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const status = (error as { response?: { status?: number } }).response?.status
    return typeof status === 'number' ? status : undefined
  }
  return undefined
}

export function safeExecutorDisplayName(name: string | undefined): string {
  const trimmed = (name ?? '').trim().replace(/\s+/g, ' ').slice(0, 64)
  if (trimmed.length < 2 || /\d{5,}/.test(trimmed)) return 'Haydovchi'
  return trimmed
}

// TODO(staging-drift: M-03) contract uses GET /v1/executor/me; staging creates the profile with PUT /v1/executor/profile
export async function ensureExecutorProfile(displayName: string, accessToken?: string): Promise<void> {
  const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined
  try {
    await api.get('/v1/executor/profile', headers ? { headers } : undefined)
    return
  } catch (err) {
    if (httpStatus(err) !== 404) throw err
  }
  await api.put(
    '/v1/executor/profile',
    { displayName: safeExecutorDisplayName(displayName) },
    headers ? { headers } : undefined,
  )
}

export async function listVehicles(): Promise<ExecutorVehicle[]> {
  const res = await api.get<unknown>('/v1/executor/vehicles')
  if (!isRec(res.data) || !Array.isArray(res.data.items)) return []
  return res.data.items.map(toVehicle).filter((item): item is ExecutorVehicle => item !== null)
}

export async function getShift(): Promise<ShiftState> {
  const res = await api.get<unknown>('/v1/executor/shift')
  return toShift(res.data)
}

export async function goOnline(input: {
  mode: string
  vehicleId: string
  lat: number
  lon: number
}): Promise<ShiftState> {
  const res = await api.post<unknown>('/v1/executor/shift/online', input)
  return toShift(res.data)
}

export async function goOffline(): Promise<ShiftState> {
  const res = await api.post<unknown>('/v1/executor/shift/offline', {})
  return toShift(res.data)
}

export async function getCurrentOffer(): Promise<ExecutorOffer | null> {
  const res = await api.get<unknown>('/v1/executor/offers/current')
  if (!isRec(res.data)) return null
  return toOffer(res.data.offer)
}

export async function acceptOffer(offerId: string): Promise<ExecutorOffer | null> {
  const res = await api.post<unknown>(`/v1/executor/offers/${encodeURIComponent(offerId)}/accept`, {})
  return toOffer(res.data) ?? toOffer(isRec(res.data) ? res.data.offer : null)
}

export async function declineOffer(offerId: string): Promise<void> {
  await api.post(`/v1/executor/offers/${encodeURIComponent(offerId)}/decline`, {})
}

export async function getCurrentOrder(): Promise<ExecutorOrder | null> {
  const res = await api.get<unknown>('/v1/executor/orders/current')
  if (!isRec(res.data)) return null
  return toOrder(res.data.order) ?? toOrder(res.data)
}

async function orderAction(
  orderId: string,
  action: 'arrive' | 'start' | 'cash_received' | 'complete',
  expectedVersion: number,
): Promise<ExecutorOrder | null> {
  const res = await api.post<unknown>(`/v1/executor/orders/${encodeURIComponent(orderId)}/${action}`, {
    expectedVersion,
    clientActionId: newActionId(action),
  })
  return toOrder(res.data) ?? toOrder(isRec(res.data) ? res.data.order : null)
}

export function arriveOrder(orderId: string, expectedVersion: number) {
  return orderAction(orderId, 'arrive', expectedVersion)
}

export function startOrder(orderId: string, expectedVersion: number) {
  return orderAction(orderId, 'start', expectedVersion)
}

export function cashReceivedOrder(orderId: string, expectedVersion: number) {
  return orderAction(orderId, 'cash_received', expectedVersion)
}

export function completeOrder(orderId: string, expectedVersion: number) {
  return orderAction(orderId, 'complete', expectedVersion)
}

async function deliveryAction(
  orderId: string,
  action: 'pickup' | 'arrive_dropoff' | 'complete',
  body: Record<string, unknown>,
): Promise<ExecutorOrder | null> {
  const res = await api.post<unknown>(`/v1/executor/orders/${encodeURIComponent(orderId)}/${action}`, {
    ...body,
    clientActionId: newActionId(action),
  })
  return toOrder(res.data) ?? toOrder(isRec(res.data) ? res.data.order : null)
}

export function pickupOrder(orderId: string, expectedVersion: number, photoKey: string, cashCollected: boolean) {
  return deliveryAction(orderId, 'pickup', { expectedVersion, photoKey, cashCollected })
}

export function arriveDropoffOrder(orderId: string, expectedVersion: number) {
  return deliveryAction(orderId, 'arrive_dropoff', { expectedVersion })
}

export function completeDeliveryOrder(
  orderId: string,
  expectedVersion: number,
  photoKey: string,
  handoverCode: string,
  cashCollected: boolean,
) {
  return deliveryAction(orderId, 'complete', { expectedVersion, photoKey, handoverCode, cashCollected })
}

export async function postLocations(points: { lat: number; lon: number; at: string; speed?: number | null; heading?: number | null }[]): Promise<void> {
  await api.post('/v1/executor/locations', { points })
}

export async function getBalance(): Promise<ExecutorBalance> {
  const res = await api.get<unknown>('/v1/executor/balance')
  if (!isRec(res.data)) return { balance: 0, debt: 0, debtLimit: 0, cashInTransit: 0 }
  return {
    balance: toMoney(res.data.balance)?.amount ?? 0,
    debt: toMoney(res.data.debt)?.amount ?? 0,
    debtLimit: toMoney(res.data.debtLimit)?.amount ?? 0,
    cashInTransit: toMoney(res.data.cashInTransit)?.amount ?? 0,
  }
}

export type IntercityFeedItem = {
  id: string
  title: string
  sub: string
}

function areaName(value: unknown): string | null {
  if (!isRec(value)) return null
  return str(value.name) ?? null
}

function toIntercityItem(value: unknown): IntercityFeedItem | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  if (!id) return null
  const from = areaName(value.fromArea) ?? '—'
  const to = areaName(value.toArea) ?? '—'
  const window = isRec(value.departureWindow) ? value.departureWindow : null
  const seats = window ? num(window.seats) : undefined
  const price = window ? toMoney(window.proposedPricePerSeat) : null
  const myBid = isRec(value.myBid) ? str(value.myBid.status) : undefined
  const bits = [
    seats != null ? `${seats} o‘rin` : null,
    price ? formatSom(price.amount) : null,
    myBid ? `taklif: ${myBid}` : null,
  ].filter((item): item is string => item !== null)
  return {
    id,
    title: `${from} → ${to}`,
    sub: bits.join(' · ') || 'Shaharlararo so‘rov',
  }
}

export async function listIntercityRequests(): Promise<IntercityFeedItem[]> {
  const res = await api.get<unknown>('/v1/executor/intercity/requests')
  if (!isRec(res.data) || !Array.isArray(res.data.items)) return []
  return res.data.items.map(toIntercityItem).filter((item): item is IntercityFeedItem => item !== null)
}

export function formatSom(amount: number): string {
  return `${Math.round(amount).toLocaleString('uz-UZ').replace(/,/g, ' ')} so‘m`
}
