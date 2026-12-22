import { ApiError, apiFetch, getStepUpToken } from './client'
import { confirmStepUp } from './ops'

// Tarif katalogi (ops) — hozircha faqat staging’da; kontrakt 0.5 ga kiritilishi kerak.
// TODO(staging-drift: tariff-catalog-contract-0.5) — backend o‘zgarsa shu fayl yangilanadi.

function query(params) {
  return new URLSearchParams(params).toString()
}

// GET /v1/ops/catalog/service-types?regionId= — xizmat turlari (taxi, delivery_moto …).
export function listServiceTypes(regionId, { signal } = {}) {
  return apiFetch(`/v1/ops/catalog/service-types?${query({ regionId })}`, { signal })
}

// GET /v1/ops/catalog/zones?regionId= — zonalar (matritsa kodlari shu yerdan).
export function listZones(regionId, { signal } = {}) {
  return apiFetch(`/v1/ops/catalog/zones?${query({ regionId })}`, { signal })
}

// GET /v1/ops/catalog/tariffs?regionId= — barcha tarif versiyalari (joriy: validTo = null).
// Phase-7: ixtiyoriy rideClassId filtri.
export function listTariffs(regionId, { signal, rideClassId } = {}) {
  const params = { regionId }
  if (rideClassId) params.rideClassId = rideClassId
  return apiFetch(`/v1/ops/catalog/tariffs?${query(params)}`, { signal })
}

// Phase-7: GET /v1/ops/catalog/ride-classes?regionId=
export function listRideClasses(regionId, { signal } = {}) {
  return apiFetch(`/v1/ops/catalog/ride-classes?${query({ regionId })}`, { signal })
}

// Phase-7: POST /v1/ops/catalog/ride-classes
export function createRideClass(body, idempotencyKey) {
  return apiFetch('/v1/ops/catalog/ride-classes', {
    method: 'POST',
    body,
    stepUp: true,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// Phase-7: PUT /v1/ops/catalog/ride-classes/{id}
export function updateRideClass(id, body) {
  return apiFetch(`/v1/ops/catalog/ride-classes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
    stepUp: true,
  })
}

// Phase-7: GET /v1/ops/catalog/surge-rules?regionId=
export function listSurgeRules(regionId, { signal } = {}) {
  return apiFetch(`/v1/ops/catalog/surge-rules?${query({ regionId })}`, { signal })
}

// Phase-7: POST /v1/ops/catalog/surge-rules
export function createSurgeRule(body, idempotencyKey) {
  return apiFetch('/v1/ops/catalog/surge-rules', {
    method: 'POST',
    body,
    stepUp: true,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// Phase-7: PUT /v1/ops/catalog/surge-rules/{id}
export function updateSurgeRule(id, body) {
  return apiFetch(`/v1/ops/catalog/surge-rules/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
    stepUp: true,
  })
}

export function hasStepUp() {
  return Boolean(getStepUpToken())
}

// Step-up token yo‘q bo‘lsa TOTP bilan olinadi; bo‘lmasa va kod ham berilmagan bo‘lsa STEP_UP_REQUIRED.
export async function ensureStepUp(totp) {
  if (hasStepUp()) return
  if (!totp) throw new ApiError(403, 'STEP_UP_REQUIRED')
  await confirmStepUp(totp)
}

// POST /v1/ops/catalog/tariffs — yangi (birinchi) tarif versiyasi. Idempotency-Key retry’da o‘zgarmaydi.
export function createTariff(body, idempotencyKey) {
  return apiFetch('/v1/ops/catalog/tariffs', {
    method: 'POST',
    body,
    stepUp: true,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// PUT /v1/ops/catalog/tariffs/{id} — joriy versiyani almashtirish (yangi id qaytadi).
export function updateTariff(id, body) {
  return apiFetch(`/v1/ops/catalog/tariffs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
    stepUp: true,
  })
}

export function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}
