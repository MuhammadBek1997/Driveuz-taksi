import { useEffect, useRef, useState } from 'react'
import { Pressable, View, ViewStyle } from 'react-native'
import { Camera, Map, UserLocation, type CameraRef } from '@maplibre/maplibre-react-native'
import * as Location from 'expo-location'
import { Text } from './fonts'
import { useTheme } from './theme'
import { useMapPan } from './mapChrome'
import { FALLBACK_STREET_STYLE, fetchMapManifest } from '../services/mapManifest'

// Yangiyer markazi (AGENTS.md: sukut bo‘yicha hudud Yangiyer/Xovos).
const YANGIYER: [number, number] = [68.82213, 40.27451]

// Haydovchi xaritasi: joriy joylashuv + "mening joyim" tugmasi.
// bottomInset — pastki panel balandligi (tugma uning ustida tursin).
export function LiveMap({ style, bottomInset = 0 }: { style?: ViewStyle; bottomInset?: number }) {
  const camera = useRef<CameraRef>(null)
  const { colors, dark } = useTheme()
  const setPanning = useMapPan((s) => s.setPanning)
  const [denied, setDenied] = useState(false)
  const [mapError, setMapError] = useState(false)
  const [gpsOff, setGpsOff] = useState(false)
  const [mapStyle, setMapStyle] = useState<string | null>(null)
  const [attribution, setAttribution] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchMapManifest({ type: 'default', theme: dark ? 'dark' : 'light', signal: controller.signal })
      .then((manifest) => {
        setMapStyle(manifest.styleUrl)
        setAttribution(manifest.attribution)
        setMapError(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setMapStyle(FALLBACK_STREET_STYLE)
        setAttribution('')
      })
    return () => controller.abort()
  }, [dark])

  async function showHere() {
    const perm = await Location.requestForegroundPermissionsAsync()
    if (perm.status !== 'granted') {
      setDenied(true)
      return
    }
    setDenied(false)
    let pos: Location.LocationObject
    try {
      pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
    } catch {
      setGpsOff(true)
      return
    }
    setGpsOff(false)
    camera.current?.easeTo({ center: [pos.coords.longitude, pos.coords.latitude], zoom: 15, duration: 450 })
  }

  // showHere sets state only after the async permission/location calls resolve.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { showHere() }, [])

  return (
    <View style={[{ flex: 1, backgroundColor: colors.map }, style]}>
      {mapStyle ? (
        <Map
          style={{ flex: 1 }}
          mapStyle={mapStyle}
          logo={false}
          attribution
          compass={false}
          onRegionWillChange={(e) => { if (e.nativeEvent.userInteraction) setPanning(true) }}
          onRegionDidChange={() => setPanning(false)}
          onDidFinishLoadingMap={() => setMapError(false)}
          onDidFailLoadingMap={() => {
            if (mapStyle !== FALLBACK_STREET_STYLE) {
              setMapStyle(FALLBACK_STREET_STYLE)
              setAttribution('')
              return
            }
            setMapError(true)
          }}
        >
          <Camera ref={camera} initialViewState={{ center: YANGIYER, zoom: 14 }} />
          <UserLocation animated />
        </Map>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.secondary, fontSize: 13, fontWeight: '700' }}>Xarita yuklanmoqda</Text>
        </View>
      )}
      <Pressable
        onPress={showHere}
        accessibilityRole="button"
        accessibilityLabel="Mening joylashuvim"
        style={{ position: 'absolute', right: 16, bottom: Math.max(96, bottomInset + 12), width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', elevation: 3 }}
      >
        <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: colors.accent }} />
      </Pressable>
      {attribution ? (
        <Text pointerEvents="none" style={{ position: 'absolute', left: 8, bottom: 4, color: colors.secondary, fontSize: 10 }}>
          {attribution}
        </Text>
      ) : null}
      {mapError || denied || gpsOff ? (
        <View style={{ position: 'absolute', left: 16, right: 16, top: 16, backgroundColor: colors.surface, borderRadius: 14, padding: 14, elevation: 3 }}>
          <Text style={{ color: mapError ? colors.error : colors.text, fontSize: 14, fontWeight: '700' }}>
            {mapError ? 'Xarita yuklanmadi' : denied ? 'Joylashuv ruxsati kerak' : 'Joylashuv xizmati oʻchiq'}
          </Text>
          {mapError ? null : (
            <Text style={{ color: colors.secondary, fontSize: 13, marginTop: 4 }}>
              {denied
                ? 'Buyurtmalarni olish uchun sozlamalarda joylashuvga ruxsat bering.'
                : 'Buyurtmalarni olish uchun sozlamalarda GPSni yoqing.'}
            </Text>
          )}
        </View>
      ) : null}
    </View>
  )
}
