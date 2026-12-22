// Staging’da aniqlangan jonli regionlar (list endpoint yo‘q).
// Yangiyer: docs/reports/api-check-2026-12-06.md — GET /v1/services?near=…
export const KNOWN_REGIONS = [
  {
    id: '01a24bc8-bd73-741a-91fb-d8fcfd8b023e',
    code: 'yangiyer',
    name: { uz: 'Yangiyer', ru: 'Янгиер', en: 'Yangiyer' },
  },
]

const ADMIN_REGION_KEY = 'ops-admin-region-id'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value.trim())
}

export function getScopedRegionIds(me) {
  return (me?.regionScope ?? []).filter((id) => id && id !== '*' && isUuid(id))
}

export function isOpsAdmin(me) {
  return Boolean(me?.roles?.includes('admin'))
}

// Admin regionScope bo‘sh bo‘lsa ham katalog so‘rovlari uchun tanlangan UUID.
export function getAdminPickedRegionId() {
  const value = localStorage.getItem(ADMIN_REGION_KEY) || ''
  return isUuid(value) ? value.trim() : ''
}

export function setAdminPickedRegionId(id) {
  if (!isUuid(id)) {
    localStorage.removeItem(ADMIN_REGION_KEY)
    return
  }
  localStorage.setItem(ADMIN_REGION_KEY, id.trim())
}

export function regionLabel(id, lang = 'uz') {
  const known = KNOWN_REGIONS.find((item) => item.id === id)
  if (!known) return id
  const name = known.name[lang] || known.name.uz || known.code
  return `${name} (${id.slice(0, 8)}…)`
}
