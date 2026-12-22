import { API_URL } from './config'

// Phase-7: GET /v1/geo/map-manifest — login shart emas; styleUrl ni hardcode qilmang.

export const FALLBACK_MAP_STYLE = 'https://tiles.openfreemap.org/styles/bright'

let cached = null
const CACHE_MS = 60 * 60 * 1000

export async function fetchMapManifest({ type = 'default', theme = 'light', signal } = {}) {
  const key = `${type}|${theme}`
  if (cached && cached.key === key && Date.now() - cached.at < CACHE_MS) {
    return cached.value
  }
  const q = new URLSearchParams({ type, theme })
  const res = await fetch(`${API_URL}/v1/geo/map-manifest?${q}`, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) {
    const err = new Error(`map-manifest HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  const data = await res.json()
  if (!data?.styleUrl) throw new Error('map-manifest: styleUrl yo‘q')
  const value = {
    provider: data.provider || 'unknown',
    type: data.type || type,
    theme: data.theme || theme,
    styleUrl: data.styleUrl,
    attribution: data.attribution || '',
    minZoom: typeof data.minZoom === 'number' ? data.minZoom : 0,
    maxZoom: typeof data.maxZoom === 'number' ? data.maxZoom : 19,
    styles: Array.isArray(data.styles) ? data.styles : [],
  }
  cached = { key, at: Date.now(), value }
  return value
}
