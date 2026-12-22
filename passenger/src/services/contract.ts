// Contract 0.4.2 shapes used by the app (subset of contract/openapi.yaml + contract/schemas).
// Screens and hooks only see these types; staging differences are converted in stagingDrift.ts.

export type LatLng = { lat: number; lng: number }

export type Money = { amount: number; currency: 'UZS' }

export type PlaceInput = {
  location: LatLng
  landmark?: string
  addressHint?: string
}

export type Place = PlaceInput & { zoneId?: string }

export type OrderStatus =
  | 'scheduled'
  | 'searching'
  | 'assigned'
  | 'arrived'
  | 'in_progress'
  | 'picked_up'
  | 'arrived_dropoff'
  | 'returning'
  | 'returned'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'disputed'

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'scheduled',
  'searching',
  'assigned',
  'arrived',
  'in_progress',
  'picked_up',
  'arrived_dropoff',
  'returning',
  'returned',
  'completed',
  'cancelled',
  'expired',
  'disputed',
]

const FINAL: ReadonlySet<OrderStatus> = new Set(['completed', 'cancelled', 'expired', 'returned'])

export function isFinalStatus(status: OrderStatus) {
  return FINAL.has(status)
}

export type CancelReason =
  | 'changed_plans'
  | 'long_wait'
  | 'client_no_show'
  | 'wrong_address'
  | 'vehicle_problem'
  | 'safety_concern'
  | 'duplicate_order'
  | 'operator_decision'
  | 'other'

export type DriverPosition = { lat: number; lng: number; hdg?: number; spd?: number; ts: string }

export type OrderDriver = {
  id: string
  firstName: string
  avatarUrl?: string | null
  rating?: number | null
  vehicle?: { model: string; color: string; plate: string } | null
  position?: DriverPosition | null
  etaSec?: number | null
}

export type Order = {
  id: string
  number?: string
  type: string
  status: OrderStatus
  version: number
  createdAt: string
  statusChangedAt?: string
  pickup?: Place
  dropoff?: Place
  fare?: { quoted: Money; final?: Money | null }
  driver?: OrderDriver | null
  allowedActions: string[]
}

export type FareOption = {
  tariff: string
  price: Money
  pricing?: string
  etaToPickupSec?: number
}

export type FareEstimate = {
  quoteId: string
  expiresAt: string
  route: { distanceM: number; durationSec: number; approx?: boolean }
  options: FareOption[]
  availablePaymentMethods: string[]
}

/** Phase-7: POST /v1/fares/estimate/classes */
export type RideClassEstimate = {
  rideClass: string
  name: { uz?: string; ru?: string; en?: string }
  sortOrder: number
  vehicleClasses: string[]
  quoteId: string
  expiresAt: string
  price: Money
  distanceM: number
  durationSec: number
  approx: boolean
  surgeCoefficientBp?: number
  terms?: {
    includedKm?: number
    includedMin?: number
    freeWaitMin?: number
    waitPerMin?: number
    cancelFee?: number
  }
}

export type FareClassesResult = {
  classes: RideClassEstimate[]
  route: { distanceM: number; durationSec: number; approx?: boolean }
}

export type RouteStep = {
  instruction: string
  maneuver: string | null
  street: string | null
  distanceM: number
  durationS: number
}

export type RouteResult = {
  polyline: string | null
  distanceM: number
  durationSec: number
  approx?: boolean
  steps?: RouteStep[]
}

export type GeoHit = { address: string; point: LatLng }

export type OtpChallenge = { requestId: string; resendAfterSec: number }

export type AuthTokens = { accessToken: string; refreshToken: string }

export type ErrorBody = {
  code: string
  message: string
  details?: Record<string, unknown>
  traceId?: string
}
