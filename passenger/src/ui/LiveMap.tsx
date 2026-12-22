import { useEffect, useRef, useState } from 'react'
import { Image, Pressable, View, ViewStyle } from 'react-native'
import { Text } from './fonts'
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
  UserLocation,
  type CameraRef,
} from '@maplibre/maplibre-react-native'
import * as Location from 'expo-location'
import { usePaint } from './theme'
import { useMapPan } from './mapChrome'
import { usePrefs, type Lang, type MapMode } from '../store/prefsStore'
import { FALLBACK_STREET_STYLE, fetchMapManifest } from '../services/mapManifest'

// Yangiyer markazi (AGENTS.md: sukut bo‘yicha hudud Yangiyer/Xovos).
const YANGIYER: [number, number] = [68.82213, 40.27451]

const modeLabel: Record<Lang, { street: string; hybrid: string; type: string; loading: string }> = {
  UZ: { street: 'Xarita', hybrid: 'Gibrid', type: 'Xarita turi', loading: 'Xarita yuklanmoqda' },
  CY: { street: 'Харита', hybrid: 'Гибрид', type: 'Харита тури', loading: 'Харита юкланмоқда' },
  RU: { street: 'Схема', hybrid: 'Гибрид', type: 'Тип карты', loading: 'Карта загружается' },
  EN: { street: 'Map', hybrid: 'Hybrid', type: 'Map type', loading: 'Loading map' },
}

const GPS_OFF: Record<Lang, { title: string; body: string }> = {
  UZ: { title: 'Joylashuv xizmati oʻchiq', body: 'Sozlamalarda GPSni yoqing yoki manzilni xaritada belgilang.' },
  CY: { title: 'Жойлашув хизмати ўчиқ', body: 'Созламаларда GPSни ёқинг ёки манзилни харитада белгиланг.' },
  RU: { title: 'Геолокация выключена', body: 'Включите GPS в настройках или отметьте адрес на карте.' },
  EN: { title: 'Location is off', body: 'Turn on GPS in settings or pick the address on the map.' },
}

// Mini preview rasmlar (street / satellite) — dropdown ichida.
const PREVIEW = {
  street: require('../../assets/map-street.jpg'),
  hybrid: require('../../assets/map-hybrid.jpg'),
}

export type LL = { latitude: number; longitude: number }
const lnglat = (p: LL): [number, number] => [p.longitude, p.latitude]

type ViewSnap = { center: [number, number]; zoom: number }
const INITIAL_VIEW: ViewSnap = { center: YANGIYER, zoom: 14 }

export function LiveMap({
  style,
  bottomInset = 0,
  followUser = true,
  car,
  carHeading = 0,
  route,
  destination,
  pickup,
  center,
  showCenterPin = false,
  onIdleCenter,
  onLocate,
}: {
  style?: ViewStyle
  bottomInset?: number
  followUser?: boolean
  car?: LL | null
  carHeading?: number
  route?: LL[]
  destination?: LL
  pickup?: LL | null
  center?: LL | null
  /** Markazga qotirilgan pin — xaritani surib manzil tanlash. */
  showCenterPin?: boolean
  onIdleCenter?: (point: LL) => void
  /** «Mening joylashuvim» — GPS nuqtasi (kamera + manzil sinxroni). */
  onLocate?: (point: LL) => void
}) {
  const camera = useRef<CameraRef>(null)
  const view = useRef<ViewSnap>(INITIAL_VIEW)
  const idleCb = useRef(onIdleCenter)
  const locateCb = useRef(onLocate)
  useEffect(() => {
    idleCb.current = onIdleCenter
    locateCb.current = onLocate
  })
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const mapMode = usePrefs((s) => s.mapMode)
  const setMapMode = usePrefs((s) => s.setMapMode)
  const [denied, setDenied] = useState(false)
  const [gpsOff, setGpsOff] = useState(false)
  const [mapError, setMapError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [mapStyle, setMapStyle] = useState<string | null>(null)
  const [attribution, setAttribution] = useState('')
  const setPanning = useMapPan((s) => s.setPanning)
  const labels = modeLabel[lang]
  const mapTheme = p.dark ? 'dark' : 'light'
  const controlsBottom = Math.max(96, bottomInset + 12)
  // Pin rejimi: kamera markazi vizual pin bilan bir xil bo‘lsin (sheet ostidagi siljishni yo‘qotamiz).
  const pinInset = showCenterPin ? { top: 0, right: 0, bottom: bottomInset, left: 0 } : undefined

  function emitIdle(c: [number, number]) {
    if (!idleCb.current) return
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => {
      idleCb.current?.({ longitude: c[0], latitude: c[1] })
    }, 280)
  }

  useEffect(() => () => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const type = mapMode === 'hybrid' ? 'hybrid' : 'default'
    fetchMapManifest({ type, theme: mapTheme, signal: controller.signal })
      .then((manifest) => {
        setMapStyle(manifest.styleUrl)
        setAttribution(manifest.attribution)
        setMapError('')
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setMapStyle(FALLBACK_STREET_STYLE)
        setAttribution('')
      })
    return () => controller.abort()
  }, [mapMode, mapTheme])

  function remember(centerCoord: [number, number], zoom: number) {
    view.current = { center: centerCoord, zoom }
  }

  function restoreView() {
    const snap = view.current
    camera.current?.easeTo({
      center: snap.center,
      zoom: snap.zoom,
      duration: 0,
    })
  }

  const lastFly = useRef<string>('')
  const lastRouteKey = useRef('')

  useEffect(() => {
    // Pin tanlashda fitBounds qilmaymiz — aks holda surishdan keyin marshrutga “qaytib” qoladi.
    if (showCenterPin || !route || route.length < 2) {
      if (!route || route.length < 2) lastRouteKey.current = ''
      return
    }
    const key = route.map((r) => `${r.latitude},${r.longitude}`).join('|')
    if (key === lastRouteKey.current) return
    lastRouteKey.current = key
    const lons = route.map((r) => r.longitude)
    const lats = route.map((r) => r.latitude)
    const next: ViewSnap = {
      center: [(Math.min(...lons) + Math.max(...lons)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2],
      zoom: view.current.zoom,
    }
    remember(next.center, next.zoom)
    camera.current?.fitBounds(
      [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
      {
        padding: { top: 90, right: 60, bottom: Math.max(160, bottomInset + 40), left: 60 },
        duration: 600,
      },
    )
  }, [route, bottomInset, showCenterPin])

  async function showHere() {
    const permission = await Location.requestForegroundPermissionsAsync()
    if (permission.status !== 'granted') {
      setDenied(true)
      return
    }
    setDenied(false)
    let place: Location.LocationObject
    try {
      place = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    } catch {
      setGpsOff(true)
      return
    }
    setGpsOff(false)
    const next: [number, number] = [place.coords.longitude, place.coords.latitude]
    const ll: LL = { longitude: place.coords.longitude, latitude: place.coords.latitude }
    remember(next, 15)
    lastFly.current = `${next[0].toFixed(5)},${next[1].toFixed(5)}`
    camera.current?.easeTo({
      center: next,
      zoom: 15,
      duration: 500,
      ...(pinInset ? { padding: pinInset } : null),
    })
    // RegionDidChange ba’zan programmatic easeTo dan keyin kelmaydi yoki kechikadi —
    // manzilni GPS bilan darhol sinxronlaymiz (aks holda eski/noto‘g‘ri label qoladi).
    if (locateCb.current) locateCb.current(ll)
    else emitIdle(next)
  }

  // Faqat center prop haqiqatan o‘zgaganda uchiramiz.
  // bottomInset/sheetH o‘zgarishi kamerani eski nuqtaga qaytarmasligi kerak.
  useEffect(() => {
    if (center) {
      const next = lnglat(center)
      const key = `${next[0].toFixed(5)},${next[1].toFixed(5)}`
      if (key === lastFly.current) return
      lastFly.current = key
      remember(next, 16)
      camera.current?.easeTo({
        center: next,
        zoom: 16,
        duration: 450,
        ...(pinInset ? { padding: pinInset } : null),
      })
      return
    }
    // showHere sets state only after the async permission/location calls resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (followUser && !(route && route.length >= 2) && !showCenterPin) showHere()
  }, [center?.latitude, center?.longitude, showCenterPin])

  function pickMode(next: MapMode) {
    if (next === mapMode) {
      setMenuOpen(false)
      return
    }
    setMapError('')
    setMenuOpen(false)
    setMapMode(next)
  }

  const routeGeo =
    route && route.length >= 2
      ? {
          type: 'Feature' as const,
          geometry: { type: 'LineString' as const, coordinates: route.map(lnglat) },
          properties: {},
        }
      : null

  return (
    <View style={[{ flex: 1, backgroundColor: mapMode === 'hybrid' ? '#1a1a1a' : '#e8e4dc' }, style]}>
      {mapStyle ? (
      <Map
        style={{ flex: 1 }}
        mapStyle={mapStyle}
        logo={false}
        attribution
        compass={false}
        contentInset={pinInset}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction) setPanning(true)
        }}
        onRegionDidChange={(e) => {
          setPanning(false)
          const ev = e.nativeEvent
          if (ev?.center && typeof ev.zoom === 'number') {
            const c = ev.center as [number, number]
            remember(c, ev.zoom)
            // Har qanday to‘xtashda pin ostidagi nuqtani beramiz (surish + dasturiy markaz).
            if (showCenterPin || ev.userInteraction) emitIdle(c)
          }
        }}
        onDidFinishLoadingMap={() => {
          setMapError('')
          restoreView()
          if (showCenterPin) emitIdle(view.current.center)
        }}
        onDidFailLoadingMap={() => {
          if (mapStyle !== FALLBACK_STREET_STYLE) {
            setMapStyle(FALLBACK_STREET_STYLE)
            setAttribution('')
            return
          }
          setMapError(lang === 'RU' ? 'Карта не загрузилась' : lang === 'EN' ? 'Map failed to load' : 'Xarita yuklanmadi')
        }}
      >
        <Camera
          ref={camera}
          initialViewState={{
            center: INITIAL_VIEW.center,
            zoom: INITIAL_VIEW.zoom,
            ...(pinInset ? { padding: pinInset } : null),
          }}
        />
        {followUser ? <UserLocation animated /> : null}

        {routeGeo ? (
          <GeoJSONSource id="route" data={routeGeo}>
            <Layer
              id="route-line"
              type="line"
              style={{
                lineColor: mapMode === 'hybrid' ? '#FFE08A' : '#1F2937',
                lineWidth: 5,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </GeoJSONSource>
        ) : null}

        {pickup ? (
          <Marker id="pickup" lngLat={lnglat(pickup)}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: '#0D9488',
                  borderWidth: 3,
                  borderColor: '#fff',
                }}
              />
            </View>
          </Marker>
        ) : null}

        {destination && !showCenterPin ? (
          <Marker id="dest" lngLat={lnglat(destination)}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: '#E6401C',
                  borderWidth: 3,
                  borderColor: '#fff',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' }} />
              </View>
            </View>
          </Marker>
        ) : null}

        {car ? (
          <Marker id="car" lngLat={lnglat(car)}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: '#E6401C',
                borderWidth: 3,
                borderColor: '#fff',
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: `${carHeading}deg` }],
              }}
            >
              <View
                style={{
                  width: 0,
                  height: 0,
                  borderLeftWidth: 4,
                  borderRightWidth: 4,
                  borderBottomWidth: 7,
                  borderLeftColor: 'transparent',
                  borderRightColor: 'transparent',
                  borderBottomColor: '#fff',
                }}
              />
            </View>
          </Marker>
        ) : null}
      </Map>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.muted, fontSize: 13, fontWeight: '700' }}>{labels.loading}</Text>
        </View>
      )}

      {showCenterPin ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: bottomInset, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ marginBottom: 28, alignItems: 'center' }}>
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: '#E6401C',
                borderWidth: 3,
                borderColor: '#fff',
                elevation: 4,
              }}
            />
            <View style={{ width: 2, height: 14, backgroundColor: '#E6401C', marginTop: -2 }} />
          </View>
        </View>
      ) : null}

      {menuOpen ? (
        <Pressable
          onPress={() => setMenuOpen(false)}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
      ) : null}

      <View pointerEvents="box-none" style={{ position: 'absolute', right: 16, bottom: controlsBottom, alignItems: 'flex-end', gap: 10 }}>
        {menuOpen ? (
          <View
            style={{
              width: 168,
              backgroundColor: p.card,
              borderRadius: 16,
              padding: 8,
              gap: 8,
              elevation: 6,
            }}
          >
            <Text style={{ color: p.muted, fontSize: 11, fontWeight: '700', paddingHorizontal: 4 }}>{labels.type}</Text>
            {([
              ['street', labels.street, PREVIEW.street],
              ['hybrid', labels.hybrid, PREVIEW.hybrid],
            ] as const).map(([id, label, src]) => {
              const on = mapMode === id
              return (
                <Pressable
                  key={id}
                  onPress={() => pickMode(id)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 6,
                    borderRadius: 12,
                    backgroundColor: on ? p.field : 'transparent',
                    borderWidth: on ? 1.5 : 0,
                    borderColor: p.teal,
                  }}
                >
                  <Image source={src} style={{ width: 52, height: 40, borderRadius: 8 }} />
                  <Text style={{ color: p.ink, fontSize: 13, fontWeight: '700' }}>{label}</Text>
                </Pressable>
              )
            })}
          </View>
        ) : null}

        <Pressable
          onPress={() => setMenuOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={labels.type}
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: p.card,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 3,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: p.line,
          }}
        >
          <Image
            source={mapMode === 'hybrid' ? PREVIEW.hybrid : PREVIEW.street}
            style={{ width: 52, height: 52 }}
          />
        </Pressable>

        <Pressable
          onPress={showHere}
          accessibilityRole="button"
          accessibilityLabel="Mening joylashuvim"
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: p.card,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 3,
          }}
        >
          <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: p.teal }} />
        </Pressable>
      </View>

      {attribution ? (
        <Text
          pointerEvents="none"
          style={{ position: 'absolute', left: 8, bottom: 4, color: p.muted, fontSize: 10 }}
        >
          {attribution}
        </Text>
      ) : null}
      {mapError ? (
        <View style={{ position: 'absolute', left: 16, right: 16, top: 16, backgroundColor: p.card, borderRadius: 14, padding: 14 }}>
          <Text style={{ color: p.danger, fontSize: 13, fontWeight: '700' }}>{mapError}</Text>
        </View>
      ) : null}
      {denied ? (
        <View style={{ position: 'absolute', left: 16, right: 16, top: 16, backgroundColor: p.card, borderRadius: 14, padding: 14 }}>
          <Text style={{ color: p.ink, fontSize: 14, fontWeight: '700' }}>Joylashuv ruxsati kerak</Text>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 4 }}>Hozirgi joyingizni ko‘rsatish uchun ruxsat bering.</Text>
        </View>
      ) : null}
      {gpsOff && !denied && !mapError ? (
        <View style={{ position: 'absolute', left: 16, right: 16, top: 16, backgroundColor: p.card, borderRadius: 14, padding: 14 }}>
          <Text style={{ color: p.ink, fontSize: 14, fontWeight: '700' }}>{GPS_OFF[lang].title}</Text>
          <Text style={{ color: p.muted, fontSize: 13, marginTop: 4 }}>{GPS_OFF[lang].body}</Text>
        </View>
      ) : null}
    </View>
  )
}
