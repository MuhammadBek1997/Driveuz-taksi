// Tarif formasi: UI qiymatlari (matn) ↔ kontrakt body (butun so‘m, bp). React’siz, sof funksiyalar.
import { bpToPercent } from '../utils/format'

export const TARIFF_KINDS = ['zone_matrix', 'per_km']
export const MAX_MONEY = 10000000
export const MAX_ROUNDING = 100000
export const MAX_ZONES = 50
export const MAX_HOLIDAYS = 366
export const TOTP_PATTERN = /^\d{6}$/

const INTEGER = /^\d+$/
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const DEFAULT_NIGHT = { from: '22:00', to: '06:00' }

export function matrixField(fromCode, toCode) {
  return `matrix:${fromCode}:${toCode}`
}

function buildMatrix(zones, source) {
  return Object.fromEntries(
    zones.map((from) => [
      from.code,
      Object.fromEntries(
        zones.map((to) => {
          const value = source?.[from.code]?.[to.code]
          return [to.code, value === undefined || value === null ? '' : String(value)]
        }),
      ),
    ]),
  )
}

export function emptyForm(zones) {
  return {
    kind: zones.length ? 'zone_matrix' : 'per_km',
    base: '',
    perKm: '',
    perMin: '',
    minFare: '',
    rounding: '',
    holidayPct: '',
    night: { enabled: false, ...DEFAULT_NIGHT, pct: '' },
    holidays: [],
    matrix: buildMatrix(zones, null),
  }
}

// Joriy versiya bo‘lsa uning qiymatlari bilan, bo‘lmasa bo‘sh forma.
export function formFromVersion(version, zones) {
  if (!version) return emptyForm(zones)
  const { night } = version
  return {
    kind: version.kind,
    base: String(version.base),
    perKm: String(version.perKm),
    perMin: String(version.perMin),
    minFare: String(version.minFare),
    rounding: String(version.rounding),
    holidayPct: bpToPercent(version.holidayBp),
    night: night
      ? { enabled: true, from: night.from, to: night.to, pct: bpToPercent(night.bp) }
      : { enabled: false, ...DEFAULT_NIGHT, pct: '' },
    holidays: [...(version.holidays ?? [])],
    matrix: buildMatrix(zones, version.matrix),
  }
}

function integerError(raw, min, max) {
  if (raw === '') return { key: 'tariffs.errors.required' }
  if (!INTEGER.test(raw)) return { key: 'tariffs.errors.integer' }
  const value = Number(raw)
  if (value < min || value > max) return { key: 'tariffs.errors.range', params: { min, max } }
  return null
}

function percentError(raw) {
  if (raw === '') return { key: 'tariffs.errors.required' }
  if (!PERCENT.test(raw) || Number(raw) > 100) return { key: 'tariffs.errors.percent' }
  return null
}

function isRealDate(value) {
  if (!DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

// Maydon nomi → xato { key, params }. Bo‘sh obyekt — forma to‘g‘ri.
export function validateForm(form, zones) {
  const errors = {}
  const check = (field, error) => {
    if (error) errors[field] = error
  }

  if (!TARIFF_KINDS.includes(form.kind)) check('kind', { key: 'tariffs.errors.required' })
  check('base', integerError(form.base, 0, MAX_MONEY))
  check('perKm', integerError(form.perKm, 0, MAX_MONEY))
  check('perMin', integerError(form.perMin, 0, MAX_MONEY))
  check('minFare', integerError(form.minFare, 1, MAX_MONEY))
  check('rounding', integerError(form.rounding, 1, MAX_ROUNDING))
  check('holidayPct', percentError(form.holidayPct))

  if (form.night.enabled) {
    const { from, to, pct } = form.night
    if (!TIME.test(from)) check('nightFrom', { key: 'tariffs.errors.time' })
    if (!TIME.test(to)) check('nightTo', { key: 'tariffs.errors.time' })
    else if (from === to) check('nightTo', { key: 'tariffs.errors.sameTime' })
    check('nightPct', percentError(pct))
  }

  if (form.holidays.length > MAX_HOLIDAYS) {
    check('holidays', { key: 'tariffs.errors.holidaysTooMany' })
  } else if (form.holidays.some((day) => !isRealDate(day))) {
    check('holidays', { key: 'tariffs.errors.date' })
  } else if (new Set(form.holidays).size !== form.holidays.length) {
    check('holidays', { key: 'tariffs.errors.holidayDuplicate' })
  }

  if (form.kind === 'zone_matrix') {
    if (zones.length === 0) {
      check('matrix', { key: 'tariffs.errors.noZones' })
    } else if (zones.length > MAX_ZONES) {
      check('matrix', { key: 'tariffs.errors.tooManyZones' })
    } else {
      for (const from of zones) {
        for (const to of zones) {
          const raw = form.matrix[from.code]?.[to.code] ?? ''
          check(matrixField(from.code, to.code), integerError(raw, 0, MAX_MONEY))
        }
      }
    }
  }

  return errors
}

function percentToBp(value) {
  return Math.round(Number(value) * 100)
}

function toMatrixBody(matrix, zones) {
  return Object.fromEntries(
    zones.map((from) => [
      from.code,
      Object.fromEntries(zones.map((to) => [to.code, Number(matrix[from.code][to.code])])),
    ]),
  )
}

// Validatsiyadan o‘tgan forma → TariffIn/TariffUpdateIn (serviceTypeId/rideClassId chaqiruvchida).
// Phase-7: included*/wait/cancel PUT’da tashlab ketilsa 0 bo‘lib qoladi — shu yerdan yuboramiz.
export function toTariffBody(form, zones) {
  return {
    kind: form.kind,
    matrix: form.kind === 'zone_matrix' ? toMatrixBody(form.matrix, zones) : null,
    base: Number(form.base),
    perKm: Number(form.perKm),
    perMin: Number(form.perMin),
    minFare: Number(form.minFare),
    night: form.night.enabled
      ? { from: form.night.from, to: form.night.to, bp: percentToBp(form.night.pct) }
      : null,
    holidays: [...new Set(form.holidays)].sort(),
    holidayBp: percentToBp(form.holidayPct),
    rounding: Number(form.rounding),
    includedKm: Number(form.includedKm || 0),
    includedMin: Number(form.includedMin || 0),
    freeWaitMin: Number(form.freeWaitMin || 0),
    // FRONTEND-PHASE-7: hozircha 0 — yaqinlik tekshiruvi yo‘q.
    waitPerMin: 0,
    cancelFee: 0,
  }
}
