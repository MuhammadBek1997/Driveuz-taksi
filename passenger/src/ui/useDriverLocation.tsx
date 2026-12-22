import { useEffect, useRef, useState } from 'react'
import { getRoute, type GeoPoint } from '../services/geo'

type LatLng = { latitude: number; longitude: number }

export type DriverTracking = {
  car: LatLng | null // mashina joriy joylashuvi
  heading: number // yo'nalish (marker burish uchun), gradus
  route: LatLng[] // marshrut chizig'i
  etaSec: number // manzilgacha qolgan vaqt
  distanceM: number // qolgan masofa
}

const toLatLng = (p: GeoPoint): LatLng => ({ latitude: p.lat, longitude: p.lng })

// Ikki nuqta orasidagi masofa (metr, Haversine).
function metres(a: LatLng, b: LatLng) {
  const R = 6371000
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180
  const la1 = (a.latitude * Math.PI) / 180
  const la2 = (b.latitude * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Yo'nalish burchagi (shimoldan soat yo'nalishida).
function bearing(a: LatLng, b: LatLng) {
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180
  const la1 = (a.latitude * Math.PI) / 180
  const la2 = (b.latitude * Math.PI) / 180
  const y = Math.sin(dLon) * Math.cos(la2)
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon)
  return (Math.atan2(y, x) * 180) / Math.PI
}

// Marshrutni teng oraliqli nuqtalarga bo'lib, silliq harakat uchun tayyorlaydi.
function densify(points: LatLng[], stepM = 40): LatLng[] {
  if (points.length < 2) return points
  const out: LatLng[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const d = metres(a, b)
    const n = Math.max(1, Math.round(d / stepM))
    for (let k = 1; k <= n; k++) {
      out.push({
        latitude: a.latitude + ((b.latitude - a.latitude) * k) / n,
        longitude: a.longitude + ((b.longitude - a.longitude) * k) / n,
      })
    }
  }
  return out
}

/**
 * Haydovchi joylashuvi + marshrut + ETA.
 *
 * HOZIR: demo manba — mashina `from` dan `to` ga marshrut bo'ylab silliq harakatlanadi.
 * KEYIN (backend): shu hook ichini WebSocket `driver.location` oqimi + `/v1/geo/route`
 * bilan almashtiramiz. Ekranlar bu hookdan foydalanadi — ular o'zgarmaydi.
 *
 * @param from mashina boshlang'ich nuqtasi (haydovchi)
 * @param to manzil (mijoz yoki safar oxiri)
 * @param speedMps demo tezlik (m/s); default ~11 m/s ≈ 40 km/soat
 */
export function useDriverLocation(
  from: GeoPoint | undefined,
  to: GeoPoint | undefined,
  { speedMps = 11, active = true }: { speedMps?: number; active?: boolean } = {},
): DriverTracking {
  const [state, setState] = useState<DriverTracking>({ car: null, heading: 0, route: [], etaSec: 0, distanceM: 0 })
  const idxRef = useRef(0)
  // Backend marshruti (yo'l bo'ylab polyline). Kelsa to'g'ri chiziq o'rniga ishlatiladi.
  // Javob qaysi nuqtalar juftiga tegishli ekani bilan saqlanadi.
  const [road, setRoad] = useState<{ key: string; points: LatLng[] | null } | null>(null)
  const roadKey = from && to ? `${from.lat},${from.lng}|${to.lat},${to.lng}` : ''
  const roadRoute = roadKey && road?.key === roadKey ? road.points : null

  // Yo‘l marshruti: backend polyline, yo‘q bo‘lsa OSRM (getRoute ichida).
  // Faqat 2 nuqta (to‘g‘ri chiziq) bo‘lsa — densify qilib chizma, lekin
  // keyinroq kelgan road polyline ustun.
  useEffect(() => {
    if (!roadKey || !from || !to) return
    let alive = true
    getRoute(from, to)
      .then((r) => {
        // 2 nuqtadan ko‘p bo‘lsa — haqiqiy yo‘l; aks holda null qoldiramiz.
        if (alive) setRoad({ key: roadKey, points: r.points.length > 2 ? r.points.map(toLatLng) : null })
      })
      .catch(() => {
        if (alive) setRoad({ key: roadKey, points: null })
      })
    return () => {
      alive = false
    }
  }, [roadKey])

  useEffect(() => {
    if (!from || !to || !active) return
    // Backend yo'l marshruti bo'lsa — o'sha; bo'lmasa demo to'g'ri chiziq.
    const base = roadRoute ?? [toLatLng(from), toLatLng(to)]
    const route = densify(base, 40)
    idxRef.current = 0

    // Umumiy masofa va har qadam orasidagi masofa.
    const segM = route.length > 1 ? metres(route[0], route[1]) : 0
    const tickMs = Math.max(400, (segM / speedMps) * 1000) // har qadam shuncha vaqtda

    function place(i: number) {
      const car = route[Math.min(i, route.length - 1)]
      const nextIdx = Math.min(i + 1, route.length - 1)
      const head = bearing(car, route[nextIdx])
      // Qolgan masofa: joriy nuqtadan oxirigacha.
      let remain = 0
      for (let k = i; k < route.length - 1; k++) remain += metres(route[k], route[k + 1])
      setState({ car, heading: head, route, etaSec: Math.round(remain / speedMps), distanceM: Math.round(remain) })
    }

    place(0)
    const timer = setInterval(() => {
      idxRef.current += 1
      if (idxRef.current >= route.length) {
        clearInterval(timer)
        idxRef.current = route.length - 1
      }
      place(idxRef.current)
    }, tickMs)
    return () => clearInterval(timer)
  }, [from?.lat, from?.lng, to?.lat, to?.lng, speedMps, active, roadRoute])

  // Without the simulation the caller still needs the road line; the car comes from the server.
  return active ? state : { ...state, car: null, route: roadRoute ?? [] }
}
