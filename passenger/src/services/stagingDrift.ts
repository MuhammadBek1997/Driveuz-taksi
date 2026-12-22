// Converts between contract 0.4.2 (what the app uses) and the running staging backend
// (superapp-backend 0.1.0, https://api.driveuz.uz/openapi.yaml). Staging rejects unknown
// fields (422 extra_forbidden), so requests must be sent in its exact shape.
// Each block names its item in docs/staging-vs-contract.md; delete it when the backend is fixed.
import {
  ORDER_STATUSES,
  type AuthTokens,
  type CancelReason,
  type ErrorBody,
  type FareClassesResult,
  type FareEstimate,
  type GeoHit,
  type LatLng,
  type Money,
  type Order,
  type OrderDriver,
  type OrderStatus,
  type OtpChallenge,
  type Place,
  type PlaceInput,
  type RideClassEstimate,
  type RouteResult,
  type RouteStep,
} from './contract'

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

function fail(what: string): never {
  throw new Error(`Unexpected ${what} payload`)
}

// TODO(staging-drift: G-01) staging puts code/message/traceId at the top level.
export function readErrorBody(data: unknown): ErrorBody | null {
  if (!isRec(data)) return null
  const src = isRec(data.error) ? data.error : data
  const code = str(src.code)
  const message = str(src.message)
  if (!code || !message) return null
  return {
    code,
    message,
    details: isRec(src.details) ? src.details : undefined,
    traceId: str(src.traceId),
  }
}

// TODO(staging-drift: G-07) staging Point is {lat, lon}; query points are "lat,lon" strings.
export function toStagingPoint(point: LatLng) {
  return { lat: point.lat, lon: point.lng }
}

// Staging pattern allows at most 8 fraction digits; 6 digits ≈ 0.1 m.
export function stagingCoord(point: LatLng) {
  return `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`
}

function toLatLng(value: unknown): LatLng | undefined {
  if (!isRec(value)) return undefined
  const lat = num(value.lat)
  const lng = num(value.lng ?? value.lon)
  return lat !== undefined && lng !== undefined ? { lat, lng } : undefined
}

function toMoney(value: unknown): Money | undefined {
  if (!isRec(value)) return undefined
  const amount = num(value.amount)
  return amount !== undefined ? { amount, currency: 'UZS' } : undefined
}

function toPlace(value: unknown): Place | undefined {
  if (!isRec(value)) return undefined
  const location = toLatLng(value.location)
  if (!location) return undefined
  return { location, landmark: str(value.landmark), addressHint: str(value.addressHint), zoneId: str(value.zoneId) }
}

// TODO(staging-drift: E-01) contract: {phone, app} → {requestId, resendAfterSec}.
export function toStagingOtpRequest(phone: string) {
  return { phone }
}

export function toOtpChallenge(data: unknown): OtpChallenge {
  if (!isRec(data)) fail('otp request')
  const requestId = str(data.requestId) ?? str(data.challengeId)
  if (!requestId) fail('otp request')
  return { requestId, resendAfterSec: num(data.resendAfterSec) ?? num(data.retryAfterSec) ?? 60 }
}

// TODO(staging-drift: E-02) contract: {requestId, phone, code, deviceId}; staging: {challengeId, code, audience}.
export function toStagingOtpVerify(input: { requestId: string; code: string }) {
  return { challengeId: input.requestId, code: input.code, audience: 'client' as const }
}

export function toTokens(data: unknown): AuthTokens {
  if (!isRec(data)) fail('token')
  const accessToken = str(data.accessToken)
  const refreshToken = str(data.refreshToken)
  if (!accessToken || !refreshToken) fail('token')
  return { accessToken, refreshToken }
}

// TODO(staging-drift: E-02, E-05) contract returns `user` in otp/verify; staging needs GET /v1/me.
export function toUserRef(data: unknown): { id: string; phone?: string } | null {
  const src = isRec(data) && isRec(data.user) ? data.user : data
  if (!isRec(src)) return null
  const id = str(src.id)
  return id ? { id, phone: str(src.phone) } : null
}

// TODO(staging-drift: E-03) contract refresh body is {refreshToken, deviceId}.
export function toStagingRefresh(refreshToken: string) {
  return { refreshToken }
}

// TODO(staging-drift: E-08) contract: lat/lng params → landmark-based ReverseResult; staging: at= → {address, point}.
export function toStagingReverseParams(point: LatLng) {
  return { at: stagingCoord(point) }
}

export function toReverseHit(data: unknown, point: LatLng, lang: 'uz' | 'ru'): GeoHit | null {
  if (!isRec(data)) return null
  const staged = str(data.address)
  if (staged) return { address: staged, point: toLatLng(data.point) ?? point }
  const landmark = isRec(data.nearestLandmark) && isRec(data.nearestLandmark.name) ? str(data.nearestLandmark.name[lang]) : undefined
  const label =
    str(data.suggestedLandmarkText) ??
    landmark ??
    [str(data.street), str(data.mahalla), str(data.settlement)].filter(Boolean).join(', ')
  return label ? { address: label, point } : null
}

// TODO(staging-drift: E-09) staging requires `near` and returns GeoAddressOut items.
export function toSearchHits(data: unknown): GeoHit[] {
  if (!isRec(data) || !Array.isArray(data.items)) return []
  return data.items.flatMap((item): GeoHit[] => {
    if (!isRec(item)) return []
    const address = str(item.address) ?? str(item.title) ?? str(item.name)
    const point = toLatLng(item.point ?? item.location)
    return address && point ? [{ address, point }] : []
  })
}

// TODO(staging-drift: M-02) contract: POST /v1/geo/route {from, to} → durationSec; staging: GET ?from=&to= → durationS.
export function toStagingRouteParams(from: LatLng, to: LatLng) {
  return { from: stagingCoord(from), to: stagingCoord(to) }
}

function toRouteSteps(value: unknown): RouteStep[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!isRec(item)) return []
    const instruction = str(item.instruction)
    const distanceM = num(item.distanceM)
    const durationS = num(item.durationS)
    if (!instruction || distanceM === undefined || durationS === undefined) return []
    return [{
      instruction,
      maneuver: str(item.maneuver) ?? null,
      street: str(item.street) ?? null,
      distanceM,
      durationS,
    }]
  })
}

export function toRouteResult(data: unknown): RouteResult {
  if (!isRec(data)) fail('route')
  const distanceM = num(data.distanceM)
  const durationSec = num(data.durationSec) ?? num(data.durationS)
  if (distanceM === undefined || durationSec === undefined) fail('route')
  return {
    polyline: str(data.polyline) ?? null,
    distanceM,
    durationSec,
    approx: data.approx === true,
    steps: toRouteSteps(data.steps),
  }
}

// TODO(staging-drift: E-10) contract: {items}; staging: {regionId, services}.
export function toServiceCodes(data: unknown): string[] {
  if (!isRec(data)) return []
  const list = Array.isArray(data.items) ? data.items : Array.isArray(data.services) ? data.services : []
  return list.flatMap((item) => {
    if (!isRec(item) || item.enabled === false) return []
    const code = str(item.code) ?? str(item.type)
    return code ? [code] : []
  })
}

// TODO(staging-drift: E-11) contract: {type, pickup, dropoff} → {quoteId, route, options[]};
// staging: {serviceType, from, to} → {quoteId, price, distanceM, durationS, approx}.
export function toStagingFareRequest(
  serviceType: string,
  pickup: PlaceInput,
  dropoff: PlaceInput,
  rideClass?: string,
) {
  const body: Rec = {
    serviceType,
    from: toStagingPoint(pickup.location),
    to: toStagingPoint(dropoff.location),
  }
  if (rideClass) body.rideClass = rideClass
  return body
}

/** Phase-7: POST /v1/fares/estimate/classes */
export function toFareClassesResult(data: unknown): FareClassesResult {
  if (!isRec(data) || !Array.isArray(data.classes)) fail('fare classes')
  const classes = data.classes.flatMap((item): RideClassEstimate[] => {
    if (!isRec(item)) return []
    const rideClass = str(item.rideClass) ?? str(item.code)
    if (!rideClass) return []
    const estimate = isRec(item.estimate) ? item.estimate : item
    const quoteId = str(estimate.quoteId)
    const price = toMoney(estimate.price)
    if (!quoteId || !price) return []
    const nameRaw = isRec(item.name) ? item.name : {}
    const terms = isRec(estimate.terms) ? estimate.terms : null
    const surge = isRec(estimate.surge) ? estimate.surge : null
    return [{
      rideClass,
      name: {
        uz: str(nameRaw.uz),
        ru: str(nameRaw.ru),
        en: str(nameRaw.en),
      },
      sortOrder: num(item.sortOrder) ?? 0,
      vehicleClasses: Array.isArray(item.vehicleClasses)
        ? item.vehicleClasses.filter((v): v is string => typeof v === 'string')
        : [],
      quoteId,
      expiresAt: str(estimate.expiresAt) ?? '',
      price,
      distanceM: num(estimate.distanceM) ?? 0,
      durationSec: num(estimate.durationSec) ?? num(estimate.durationS) ?? 0,
      approx: estimate.approx === true,
      surgeCoefficientBp: num(surge?.coefficientBp),
      terms: terms
        ? {
            includedKm: num(terms.includedKm),
            includedMin: num(terms.includedMin),
            freeWaitMin: num(terms.freeWaitMin),
            waitPerMin: num(terms.waitPerMin),
            cancelFee: num(terms.cancelFee),
          }
        : undefined,
    }]
  }).sort((a, b) => a.sortOrder - b.sortOrder)

  if (classes.length === 0) fail('fare classes empty')
  const first = classes[0]
  return {
    classes,
    route: {
      distanceM: first.distanceM,
      durationSec: first.durationSec,
      approx: first.approx,
    },
  }
}

export function toFareEstimate(data: unknown): FareEstimate {
  if (!isRec(data)) fail('fare')
  const quoteId = str(data.quoteId)
  if (!quoteId) fail('fare')
  const expiresAt = str(data.expiresAt) ?? ''
  if (Array.isArray(data.options) && isRec(data.route)) {
    const options = data.options.flatMap((item) => {
      if (!isRec(item)) return []
      const price = toMoney(item.price)
      const tariff = str(item.tariff)
      return price && tariff ? [{ tariff, price, pricing: str(item.pricing), etaToPickupSec: num(item.etaToPickupSec) }] : []
    })
    return {
      quoteId,
      expiresAt,
      route: { distanceM: num(data.route.distanceM) ?? 0, durationSec: num(data.route.durationSec) ?? 0, approx: data.route.approx === true },
      options,
      availablePaymentMethods: Array.isArray(data.availablePaymentMethods) ? data.availablePaymentMethods.filter((m): m is string => typeof m === 'string') : ['cash'],
    }
  }
  const price = toMoney(data.price)
  if (!price) fail('fare')
  return {
    quoteId,
    expiresAt,
    route: { distanceM: num(data.distanceM) ?? 0, durationSec: num(data.durationS) ?? 0, approx: data.approx === true },
    options: [{ tariff: 'standard', price }],
    availablePaymentMethods: ['cash'],
  }
}

export type CreateTaxiOrder = {
  quoteId: string
  tariff: string
  pickup: PlaceInput
  dropoff: PlaceInput
  payment: { method: 'cash'; payer: 'passenger' }
  comment?: string
}

// TODO(staging-drift: E-12) staging takes only the quote; pickup/dropoff/tariff are read from it.
export function toStagingCreateOrder(input: CreateTaxiOrder) {
  return { type: 'taxi' as const, quoteId: input.quoteId, paymentMethod: input.payment.method, comment: input.comment ?? null }
}

// TODO(staging-drift: E-15) staging has no clientActionId and older reason names.
const STAGING_CANCEL_REASON: Record<CancelReason, string> = {
  changed_plans: 'changed_plans',
  long_wait: 'wait_too_long',
  wrong_address: 'wrong_address',
  client_no_show: 'other',
  vehicle_problem: 'other',
  safety_concern: 'other',
  duplicate_order: 'other',
  operator_decision: 'other',
  other: 'other',
}

export function toStagingCancel(input: { reason: CancelReason; expectedVersion: number }) {
  return { reason: STAGING_CANCEL_REASON[input.reason], expectedVersion: input.expectedVersion }
}

const STATUS_SET: ReadonlySet<string> = new Set(ORDER_STATUSES)

// TODO(staging-drift: G-06) staging field is `state`, uses `at_dropoff`.
function toStatus(value: unknown): OrderStatus | undefined {
  const raw = value === 'at_dropoff' ? 'arrived_dropoff' : value
  return typeof raw === 'string' && STATUS_SET.has(raw) ? (raw as OrderStatus) : undefined
}

function toDriver(value: unknown): OrderDriver | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  const firstName = str(value.firstName) ?? str(value.name)
  if (!id || !firstName) return null
  const vehicle = isRec(value.vehicle)
    ? { model: str(value.vehicle.model) ?? '', color: str(value.vehicle.color) ?? '', plate: str(value.vehicle.plate) ?? '' }
    : null
  const pos = isRec(value.position) ? toLatLng(value.position) : undefined
  return {
    id,
    firstName,
    avatarUrl: str(value.avatarUrl) ?? null,
    rating: num(value.rating) ?? null,
    vehicle,
    position: pos && isRec(value.position)
      ? { ...pos, hdg: num(value.position.hdg), spd: num(value.position.spd), ts: str(value.position.ts) ?? '' }
      : null,
    etaSec: num(value.etaSec) ?? null,
  }
}

// TODO(staging-drift: G-05, G-06, E-13) staging sends a flat order ({id, state, price}) without driver/pickup/dropoff.
export function toOrder(data: unknown): Order {
  const raw = isRec(data) && isRec(data.order) ? data.order : data
  if (!isRec(raw)) fail('order')
  const id = str(raw.id)
  const status = toStatus(raw.status ?? raw.state)
  const version = num(raw.version)
  if (!id || !status || version === undefined) fail('order')
  const quoted = isRec(raw.fare) ? toMoney(raw.fare.quoted) : toMoney(raw.price)
  return {
    id,
    number: str(raw.number),
    type: str(raw.type) ?? 'taxi',
    status,
    version,
    createdAt: str(raw.createdAt) ?? '',
    statusChangedAt: str(raw.statusChangedAt),
    pickup: toPlace(raw.pickup),
    dropoff: toPlace(raw.dropoff),
    fare: quoted ? { quoted, final: isRec(raw.fare) ? toMoney(raw.fare.final) ?? null : null } : undefined,
    driver: toDriver(raw.driver),
    allowedActions: Array.isArray(raw.allowedActions) ? raw.allowedActions.filter((a): a is string => typeof a === 'string') : [],
  }
}

// TODO(staging-drift: E-06) staging MeStateOut also has `activeOrder`; contract has only activeOrders.
export function toActiveOrders(data: unknown): Order[] {
  if (!isRec(data)) return []
  const list = Array.isArray(data.activeOrders) ? data.activeOrders : isRec(data.activeOrder) ? [data.activeOrder] : []
  return list.flatMap((item) => {
    try {
      return [toOrder(item)]
    } catch {
      return []
    }
  })
}

// TODO(staging-drift: M-01) contract: PUT /v1/me/devices/{deviceId}/push-token {provider, token}.
export function toStagingDevice(input: { platform: 'android' | 'ios'; token: string; locale: string }) {
  return { platform: input.platform, pushToken: input.token, locale: input.locale }
}
