const LOCALES = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-GB' }

export function localeFor(lang) {
  return LOCALES[(lang || 'uz').slice(0, 2)] ?? LOCALES.uz
}

// Butun so‘m: minglik ajratgich — bo‘sh joy (NBSP).
export function formatMoney(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')
}

export function formatDateTime(iso, lang) {
  if (!iso) return ''
  return new Date(iso).toLocaleString(localeFor(lang), { dateStyle: 'medium', timeStyle: 'short' })
}

// bp (basis point, 100 bp = 1%) → foiz matni: 1550 → "15.5".
export function bpToPercent(bp) {
  return String(Number(bp) / 100)
}

// Qisqa hudud identifikatori (UUID) — ro‘yxatda nom yo‘q, shuning uchun.
export function shortId(id) {
  if (!id || id.length <= 13) return id ?? ''
  return `${id.slice(0, 8)}…${id.slice(-4)}`
}
