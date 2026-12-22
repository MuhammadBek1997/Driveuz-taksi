import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(maplibreWorkerUrl)
import { useAuth } from '../api/auth'
import { listZones } from '../api/catalog'
import { FALLBACK_MAP_STYLE, fetchMapManifest } from '../api/mapManifest'
import { getLiveExecutors } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, shortId } from '../utils/format'
import '../styles/Map.css'

const YANGIYER_CENTER = [68.8225, 40.275]
const DEFAULT_ZOOM = 13
const REFRESH_MS = 15000
const MAP_ROLES = ['operator', 'supervisor', 'admin']
const ZONE_ROLES = ['tariff_admin', 'admin']

function executorsToGeoJson(items) {
  return {
    type: 'FeatureCollection',
    features: items
      .filter((item) => item.position && typeof item.position.lon === 'number' && typeof item.position.lat === 'number')
      .map((item) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [item.position.lon, item.position.lat],
        },
        properties: {
          id: item.id,
          displayName: item.displayName || '',
          mode: item.mode || '',
          phone: item.phone || '',
          plate: item.plate || '',
          lastSeenAt: item.lastSeenAt || '',
        },
      })),
  }
}

function zonesToGeoJson(zones) {
  return {
    type: 'FeatureCollection',
    features: zones
      .filter((zone) => zone.polygon?.type === 'Polygon')
      .map((zone) => ({
        type: 'Feature',
        geometry: zone.polygon,
        properties: {
          id: zone.id,
          code: zone.code,
          name: zone.name,
        },
      })),
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function MapPage() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [regionPick, setRegionPick] = useState('')
  const [search, setSearch] = useState('')
  const [showZones, setShowZones] = useState(true)
  const [executors, setExecutors] = useState([])
  const [zones, setZones] = useState([])
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState(null)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [selectedId, setSelectedId] = useState('')
  const [mapReady, setMapReady] = useState(false)

  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const popupRef = useRef(null)

  const canViewMap = Boolean(me?.roles?.some((role) => MAP_ROLES.includes(role)))
  const canViewZones = Boolean(me?.roles?.some((role) => ZONE_ROLES.includes(role)))
  const regionIds = useMemo(() => (me?.regionScope ?? []).filter((id) => id && id !== '*'), [me])
  const regionId = regionPick === 'all' ? '' : (regionIds.includes(regionPick) ? regionPick : (regionIds[0] ?? ''))
  const requestKey = `${regionId}|${reloadKey}`
  const loading = Boolean(ready && canViewMap && loadedKey !== requestKey)

  const refresh = useCallback(() => {
    setReloadKey((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!ready || !canViewMap) return undefined
    const controller = new AbortController()
    const { signal } = controller

    const livePromise = getLiveExecutors({ regionId: regionId || undefined, signal })
    const zonesPromise = canViewZones && regionId
      ? listZones(regionId, { signal }).catch(() => ({ items: [] }))
      : Promise.resolve({ items: [] })

    Promise.all([livePromise, zonesPromise])
      .then(([liveRes, zonesRes]) => {
        if (signal.aborted) return
        setExecutors(liveRes.items ?? [])
        setZones(zonesRes.items ?? [])
        setError(null)
        setUpdatedAt(new Date().toISOString())
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (signal.aborted) return
        setError(err)
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [ready, canViewMap, canViewZones, regionId, requestKey])

  useEffect(() => {
    if (!ready || !canViewMap) return undefined
    const timer = setInterval(() => {
      if (!document.hidden) setReloadKey((value) => value + 1)
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [ready, canViewMap])

  // MapLibre xaritani bir marta ishga tushirish (stil — Phase-7 map-manifest / Yarrow)
  useEffect(() => {
    if (!ready || !canViewMap || !containerRef.current || mapRef.current) return undefined
    let cancelled = false
    let map = null

    ;(async () => {
      let styleUrl = FALLBACK_MAP_STYLE
      let minZoom = 0
      let maxZoom = 19
      try {
        const manifest = await fetchMapManifest({ type: 'default', theme: 'light' })
        if (cancelled) return
        styleUrl = manifest.styleUrl
        minZoom = manifest.minZoom
        maxZoom = manifest.maxZoom
      } catch {
        // fallback OpenFreeMap
      }
      if (cancelled || !containerRef.current || mapRef.current) return

      map = new MapLibreMap({
        container: containerRef.current,
        style: styleUrl,
        center: YANGIYER_CENTER,
        zoom: DEFAULT_ZOOM,
        minZoom,
        maxZoom,
      })
      map.addControl(new NavigationControl(), 'top-right')
      mapRef.current = map

      map.on('load', () => {
      map.addSource('zones', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
      map.addLayer({
        id: 'zones-fill',
        type: 'fill',
        source: 'zones',
        paint: { 'fill-color': '#ffd21f', 'fill-opacity': 0.14 },
      })
      map.addLayer({
        id: 'zones-line',
        type: 'line',
        source: 'zones',
        paint: { 'line-color': '#d97706', 'line-width': 2 },
      })
      map.addLayer({
        id: 'zones-label',
        type: 'symbol',
        source: 'zones',
        layout: { 'text-field': ['get', 'name'], 'text-size': 12 },
        paint: { 'text-color': '#121212', 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
      })

      map.addSource('executors', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 48,
      })
      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'executors',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#121212',
          'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 28],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffd21f',
        },
      })
      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'executors',
        filter: ['has', 'point_count'],
        layout: { 'text-field': '{point_count_abbreviated}', 'text-size': 12 },
        paint: { 'text-color': '#ffd21f' },
      })
      map.addLayer({
        id: 'unclustered-point',
        type: 'circle',
        source: 'executors',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': '#ffd21f',
          'circle-radius': 8,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#121212',
        },
      })

      map.on('click', 'clusters', async (event) => {
        const feature = event.features?.[0]
        if (!feature) return
        const clusterId = feature.properties.cluster_id
        const source = map.getSource('executors')
        const zoom = await source.getClusterExpansionZoom(clusterId)
        map.easeTo({ center: feature.geometry.coordinates, zoom })
      })

      map.on('click', 'unclustered-point', (event) => {
        const feature = event.features?.[0]
        if (!feature) return
        const props = feature.properties
        setSelectedId(props.id)
        popupRef.current?.remove()
        const html = `
          <div class="map-popup">
            <strong>${escapeHtml(props.displayName)}</strong>
            <div>${escapeHtml(props.mode)} ${props.plate ? `· ${escapeHtml(props.plate)}` : ''}</div>
            <div>${escapeHtml(props.phone)}</div>
          </div>
        `
        popupRef.current = new Popup({ offset: 12 })
          .setLngLat(feature.geometry.coordinates)
          .setHTML(html)
          .addTo(map)
      })

      map.on('mouseenter', 'clusters', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'clusters', () => { map.getCanvas().style.cursor = '' })
      map.on('mouseenter', 'unclustered-point', () => { map.getCanvas().style.cursor = 'pointer' })
      map.on('mouseleave', 'unclustered-point', () => { map.getCanvas().style.cursor = '' })

      setMapReady(true)
      })
    })()

    return () => {
      cancelled = true
      popupRef.current?.remove()
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
      setMapReady(false)
    }
  }, [ready, canViewMap])

  const filteredExecutors = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return executors
    return executors.filter((item) =>
      (item.displayName || '').toLowerCase().includes(q)
      || (item.plate || '').toLowerCase().includes(q)
      || (item.phone || '').toLowerCase().includes(q)
      || (item.mode || '').toLowerCase().includes(q),
    )
  }, [executors, search])

  // Xarita manbalarini yangilash (kamera o'rnini o'zgartirmasdan)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const execSource = map.getSource('executors')
    if (execSource) execSource.setData(executorsToGeoJson(filteredExecutors))
  }, [filteredExecutors, mapReady])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReady) return
    const zoneSource = map.getSource('zones')
    if (zoneSource) zoneSource.setData(showZones ? zonesToGeoJson(zones) : { type: 'FeatureCollection', features: [] })
  }, [zones, showZones, mapReady])

  function focusExecutor(item) {
    setSelectedId(item.id)
    const map = mapRef.current
    if (!map || !item.position) return
    const coords = [item.position.lon, item.position.lat]
    map.flyTo({ center: coords, zoom: Math.max(map.getZoom(), 15), speed: 1.4 })
    popupRef.current?.remove()
    const html = `
      <div class="map-popup">
        <strong>${escapeHtml(item.displayName)}</strong>
        <div>${escapeHtml(item.mode)} ${item.plate ? `· ${escapeHtml(item.plate)}` : ''}</div>
        <div>${escapeHtml(item.phone)}</div>
      </div>
    `
    popupRef.current = new Popup({ offset: 12 })
      .setLngLat(coords)
      .setHTML(html)
      .addTo(map)
  }

  function recenterYangiyer() {
    mapRef.current?.flyTo({ center: YANGIYER_CENTER, zoom: DEFAULT_ZOOM, speed: 1.4 })
  }

  if (!ready) {
    return <div className="map-page"><div className="map-state">{t('map.loading')}</div></div>
  }
  if (!canViewMap) {
    return <div className="map-page"><div className="map-state">{t('map.forbidden')}</div></div>
  }

  const withGpsCount = filteredExecutors.filter((item) => item.position).length

  return (
    <div className="map-page">
      <div className="map-toolbar">
        <div className="map-toolbar-left">
          <label className="map-field">
            <span>{t('map.region')}</span>
            <select value={regionPick || regionId || 'all'} onChange={(e) => setRegionPick(e.target.value)}>
              {regionIds.length === 0 || me?.roles?.includes('admin') ? (
                <option value="all">{t('map.allRegions')}</option>
              ) : null}
              {regionIds.map((id) => (
                <option key={id} value={id}>{shortId(id)}</option>
              ))}
            </select>
          </label>
          <input
            type="search"
            className="map-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('map.searchPlaceholder')}
          />
          {canViewZones && zones.length > 0 ? (
            <label className="map-toggle">
              <input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} />
              <span>{t('map.showZones', { count: zones.length })}</span>
            </label>
          ) : null}
        </div>
        <div className="map-toolbar-right">
          {updatedAt ? (
            <span className="map-updated">{t('map.updated', { time: formatDateTime(updatedAt, i18n.language) })}</span>
          ) : null}
          <button type="button" className="map-btn" onClick={recenterYangiyer}>{t('map.recenter')}</button>
          <button type="button" className="map-btn map-btn--primary" onClick={refresh} disabled={loading}>
            {loading ? t('map.loading') : t('map.refresh')}
          </button>
        </div>
      </div>

      {error ? (
        <div className="map-error" role="alert">
          <span>{describeApiError(error, t)}</span>
          <button type="button" className="map-btn" onClick={refresh}>{t('map.retry')}</button>
        </div>
      ) : null}

      <div className="map-layout">
        <div className="map-canvas-wrap">
          <div ref={containerRef} className="map-canvas" />
        </div>

        <aside className="map-sidebar">
          <div className="map-sidebar-head">
            <h2>{t('map.onlineTitle')}</h2>
            <span className="map-badge">{filteredExecutors.length}</span>
          </div>
          <div className="map-sidebar-sub">
            {t('map.gpsCount', { gps: withGpsCount, total: filteredExecutors.length })}
          </div>

          {filteredExecutors.length === 0 ? (
            <div className="map-empty">{loading ? t('map.loading') : t('map.empty')}</div>
          ) : (
            <ul className="map-list">
              {filteredExecutors.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`map-item ${selectedId === item.id ? 'map-item--active' : ''}`}
                    onClick={() => focusExecutor(item)}
                    disabled={!item.position}
                  >
                    <div className="map-item-top">
                      <strong>{item.displayName || shortId(item.id)}</strong>
                      <span className="map-mode">{item.mode}</span>
                    </div>
                    <div className="map-item-meta">
                      <span>{item.plate || '—'}</span>
                      <span>{item.phone}</span>
                    </div>
                    <div className="map-item-sub">
                      {item.position
                        ? (item.lastSeenAt ? formatDateTime(item.lastSeenAt, i18n.language) : t('map.hasGps'))
                        : t('map.noGps')}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  )
}

export default MapPage
