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
  styles: { type: MapStyleType; theme: MapTheme; styleUrl: string }[]
}

// OpenFreeMap — faqat manifest ishlamasa (offline / 503).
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

function parseManifest(data: unknown): MapManifest | null {
  if (!isRec(data)) return null
  const styleUrl = str(data.styleUrl)
  if (!styleUrl) return null
  const styles = Array.isArray(data.styles)
    ? data.styles.flatMap((item) => {
        if (!isRec(item)) return []
        const type = str(item.type) as MapStyleType | undefined
        const theme = str(item.theme) as MapTheme | undefined
        const url = str(item.styleUrl)
        if (!type || !theme || !url) return []
        return [{ type, theme, styleUrl: url }]
      })
    : []
  return {
    provider: str(data.provider) ?? 'unknown',
    type: (str(data.type) as MapStyleType) ?? 'default',
    theme: (str(data.theme) as MapTheme) ?? 'light',
    styleUrl,
    attribution: str(data.attribution) ?? '',
    minZoom: num(data.minZoom) ?? 0,
    maxZoom: num(data.maxZoom) ?? 19,
    styles,
  }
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
  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After') || '5')
    throw Object.assign(new Error('RATE_LIMIT'), { retryAfterSec: retry })
  }
  if (!res.ok) throw new Error(`map-manifest HTTP ${res.status}`)
  const parsed = parseManifest(await res.json())
  if (!parsed) throw new Error('map-manifest invalid')
  cache.set(key, { at: Date.now(), value: parsed })
  return parsed
}

export function styleFromManifest(manifest: MapManifest, type: MapStyleType, theme: MapTheme = 'light'): string {
  const match = manifest.styles.find((item) => item.type === type && item.theme === theme)
  return match?.styleUrl ?? (manifest.type === type ? manifest.styleUrl : manifest.styleUrl)
}
