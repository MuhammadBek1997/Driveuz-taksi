import { API_URL } from './config'

export type MapStyleType = 'default' | 'satellite' | 'hybrid'
export type MapTheme = 'light' | 'dark'

export type MapManifest = {
  provider: string
  type: MapStyleType
  theme: MapTheme
  styleUrl: string
  attribution: string
  minZoom: number
  maxZoom: number
}

export const FALLBACK_STREET_STYLE = 'https://tiles.openfreemap.org/styles/bright'

const cache = new Map<string, { at: number; value: MapManifest }>()
const CACHE_MS = 60 * 60 * 1000

function isRec(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** GET /v1/geo/map-manifest — login shart emas (Phase-7). */
export async function fetchMapManifest(input: {
  type?: MapStyleType
  theme?: MapTheme
  signal?: AbortSignal
} = {}): Promise<MapManifest> {
  const type = input.type ?? 'default'
  const theme = input.theme ?? 'light'
  const key = `${type}|${theme}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value

  const q = new URLSearchParams({ type, theme })
  const res = await fetch(`${API_URL}/v1/geo/map-manifest?${q}`, {
    signal: input.signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error(`map-manifest HTTP ${res.status}`)
  const data: unknown = await res.json()
  if (!isRec(data) || !str(data.styleUrl)) throw new Error('map-manifest invalid')
  const value: MapManifest = {
    provider: str(data.provider) ?? 'unknown',
    type: (str(data.type) as MapStyleType) ?? type,
    theme: (str(data.theme) as MapTheme) ?? theme,
    styleUrl: str(data.styleUrl)!,
    attribution: str(data.attribution) ?? '',
    minZoom: num(data.minZoom) ?? 0,
    maxZoom: num(data.maxZoom) ?? 19,
  }
  cache.set(key, { at: Date.now(), value })
  return value
}
