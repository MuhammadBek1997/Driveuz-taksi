import api from './api'

type Rec = Record<string, unknown>

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function money(value: unknown): number {
  if (!isRec(value)) return 0
  return num(value.amount) ?? 0
}

export type IntercityRoute = {
  id: string
  code: string
  fromName: string
  toName: string
  seatPriceMin: number
  seatPriceMax: number
}

export type IntercityTrip = {
  id: string
  routeId: string
  departAt: string
  pricePerSeat: number
  seatsAvailable: number
  vehicleClass: string
}

export type IntercityBooking = {
  id: string
  tripId: string
  seats: number
  state: string
  total: number
  version: number
  departAt: string | null
  pickupAddress: string | null
  plate: string | null
  vehicleLabel: string | null
  pricePerSeat: number
}

export async function listIntercityRoutes(): Promise<IntercityRoute[]> {
  const res = await api.get<unknown>('/v1/intercity/routes')
  if (!isRec(res.data) || !Array.isArray(res.data.items)) return []
  return res.data.items.flatMap((item) => {
    if (!isRec(item)) return []
    const id = str(item.id)
    const fromName = str(item.fromName)
    const toName = str(item.toName)
    if (!id || !fromName || !toName) return []
    return [{
      id,
      code: str(item.code) ?? id,
      fromName,
      toName,
      seatPriceMin: money(item.seatPriceMin),
      seatPriceMax: money(item.seatPriceMax),
    }]
  })
}

function alias(name: string): string {
  const key = name.trim().toLowerCase().replace(/[ʻ’']/g, '')
  if (key === 'toshkent' || key === 'ташкент' || key === 'tashkent') return 'tashkent'
  if (key === 'yangiyer' || key === 'янгиер') return 'yangiyer'
  if (key === 'xovos' || key === 'hovos' || key === 'хавас' || key === 'khavast') return 'khavast'
  return key
}

function nameHits(routeName: string, query: string): boolean {
  const route = alias(routeName)
  const q = alias(query)
  return route.includes(q) || q.includes(route)
}

export function matchRoute(routes: IntercityRoute[], from: string, to: string): IntercityRoute | null {
  return routes.find((route) => nameHits(route.fromName, from) && nameHits(route.toName, to))
    ?? routes.find((route) => nameHits(route.fromName, to) && nameHits(route.toName, from))
    ?? null
}

export async function searchIntercityTrips(routeId: string, date: string): Promise<IntercityTrip[]> {
  const res = await api.get<unknown>('/v1/intercity/trips', { params: { routeId, date } })
  if (!isRec(res.data) || !Array.isArray(res.data.items)) return []
  return res.data.items.flatMap((item) => {
    if (!isRec(item)) return []
    const id = str(item.id)
    const departAt = str(item.departAt)
    if (!id || !departAt) return []
    return [{
      id,
      routeId: str(item.routeId) ?? routeId,
      departAt,
      pricePerSeat: money(item.pricePerSeat),
      seatsAvailable: num(item.seatsAvailable) ?? 0,
      vehicleClass: str(item.vehicleClass) ?? '',
    }]
  })
}

function toBooking(data: unknown, tripId: string, seats: number): IntercityBooking {
  if (!isRec(data) || !str(data.id)) throw new Error('Bron topilmadi')
  const trip = isRec(data.trip) ? data.trip : {}
  const vehicle = isRec(trip.vehicle) ? trip.vehicle : null
  const make = vehicle ? str(vehicle.make) : undefined
  const model = vehicle ? str(vehicle.model) : undefined
  return {
    id: str(data.id)!,
    tripId: str(data.tripId) ?? tripId,
    seats: num(data.seats) ?? seats,
    state: str(data.state) ?? 'requested',
    total: money(data.total),
    version: num(data.version) ?? 1,
    departAt: str(trip.departAt) ?? null,
    pickupAddress: str(trip.pickupAddress) ?? null,
    plate: str(trip.plate) ?? null,
    vehicleLabel: [make, model].filter(Boolean).join(' ') || null,
    pricePerSeat: money(trip.pricePerSeat),
  }
}

export async function bookIntercityTrip(tripId: string, seats: number): Promise<IntercityBooking> {
  const res = await api.post<unknown>(`/v1/intercity/trips/${encodeURIComponent(tripId)}/bookings`, { seats })
  return toBooking(res.data, tripId, seats)
}

export async function getIntercityBooking(bookingId: string): Promise<IntercityBooking> {
  const res = await api.get<unknown>(`/v1/intercity/bookings/${encodeURIComponent(bookingId)}`)
  return toBooking(res.data, '', 1)
}

export async function cancelIntercityBooking(bookingId: string, expectedVersion: number): Promise<void> {
  await api.post(`/v1/intercity/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    expectedVersion,
    reason: 'changed_plans',
  })
}
