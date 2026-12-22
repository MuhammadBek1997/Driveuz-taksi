import api, { contentLanguage } from './api'
import type { GeoHit, LatLng } from './contract'
import {
  stagingCoord,
  toReverseHit,
  toRouteResult,
  toSearchHits,
  toStagingReverseParams,
  toStagingRouteParams,
} from './stagingDrift'

export type GeoPoint = LatLng
export type { GeoHit }

export function coord(point: GeoPoint) {
  return `${point.lat},${point.lng}`
}

// GET /v1/geo/search — address suggestions around `near`.
export async function searchAddresses(q: string, near: GeoPoint, signal?: AbortSignal): Promise<GeoHit[]> {
  const res = await api.get<unknown>('/v1/geo/search', { params: { q, near: stagingCoord(near) }, signal })
  return toSearchHits(res.data)
}

// GET /v1/geo/reverse — label for a pin. 404 = nothing known there.
export async function reverseGeocode(at: GeoPoint, signal?: AbortSignal): Promise<GeoHit | null> {
  try {
    const res = await api.get<unknown>('/v1/geo/reverse', { params: toStagingReverseParams(at), signal })
    return toReverseHit(res.data, at, contentLanguage())
  } catch (err) {
    if ((err as { response?: { status?: number } })?.response?.status === 404) return null
    throw err
  }
}

export type Route = {
  distanceM: number
  durationSec: number
  polyline: string | null
  approx: boolean
  points: GeoPoint[]
  steps?: { instruction: string; maneuver: string | null; street: string | null; distanceM: number; durationS: number }[]
}

/** Max distance to pull a map pin onto the route endpoint (OSRM already snapped there). */
export const ROUTE_SNAP_MAX_M = 75

/**
 * If the pin sits near the route endpoint (courtyard / roadside), move it onto the road.
 * Far away (> ROUTE_SNAP_MAX_M) or already on the road → keep the pin.
 */
export function snapPointToRouteEnd(pin: GeoPoint, routeEnd: GeoPoint, maxM = ROUTE_SNAP_MAX_M): GeoPoint | null {
  const d = haversineM(pin, routeEnd)
  if (d <= 1 || d > maxM) return null
  return { lat: Number(routeEnd.lat.toFixed(6)), lng: Number(routeEnd.lng.toFixed(6)) }
}

/**
 * A→B road route for drawing.
 * 1) Backend /v1/geo/route (OSRM on the server) — preferred, including polyline.
 * 2) Straight line (approx) when the backend has no geometry or the call fails.
 *
 * Public OSRM is intentionally unused: its world graph makes long detours in Yangiyer/Khavast.
 */
export async function getRoute(from: GeoPoint, to: GeoPoint, signal?: AbortSignal): Promise<Route> {
  try {
    // TODO(staging-drift: M-02) contract is POST /v1/geo/route with a JSON body.
    const res = await api.get<unknown>('/v1/geo/route', { params: toStagingRouteParams(from, to), signal })
    const route = toRouteResult(res.data)
    if (route.polyline) {
      const points = decodePolyline(route.polyline)
      if (points.length >= 2) {
        return { ...route, approx: Boolean(route.approx), points, steps: route.steps ?? [] }
      }
    }
    // Backend answered without a line — keep its distance/duration, draw a straight segment.
    return {
      ...route,
      polyline: null,
      approx: true,
      points: [from, to],
      steps: route.steps ?? [],
    }
  } catch (err) {
    if (signal?.aborted) throw err
  }

  const distanceM = Math.round(haversineM(from, to))
  return {
    distanceM,
    durationSec: Math.round((distanceM / 8.3) * 1.3),
    polyline: null,
    approx: true,
    points: [from, to],
  }
}

export function haversineM(a: GeoPoint, b: GeoPoint) {
  const R = 6371000
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const la1 = (a.lat * Math.PI) / 180
  const la2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Google "encoded polyline" (precision 5) → points.
// https://developers.google.com/maps/documentation/utilities/polylinealgorithm
export function decodePolyline(encoded: string): GeoPoint[] {
  const points: GeoPoint[] = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < encoded.length) {
    let result = 0
    let shift = 0
    let b: number
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lat += result & 1 ? ~(result >> 1) : result >> 1
    result = 0
    shift = 0
    do {
      b = encoded.charCodeAt(index++) - 63
      result |= (b & 0x1f) << shift
      shift += 5
    } while (b >= 0x20)
    lng += result & 1 ? ~(result >> 1) : result >> 1
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}
