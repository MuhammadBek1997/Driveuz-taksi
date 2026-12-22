import { apiFetch } from './client'

// Hamkor onboarding (ops). Yozish: Idempotency-Key; activate/suspend/staff o‘chirish: step-up.

function query(params) {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') q.set(key, String(value))
  })
  const qs = q.toString()
  return qs ? `?${qs}` : ''
}

// GET /v1/ops/partners
export function listPartners({ regionId, status, cursor, limit = 50, signal } = {}) {
  return apiFetch(`/v1/ops/partners${query({ regionId, status, cursor, limit })}`, { signal })
}

// GET /v1/ops/partners/{id}
export function getPartner(id, { signal } = {}) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}`, { signal })
}

// POST /v1/ops/partners
export function createPartner(body, idempotencyKey) {
  return apiFetch('/v1/ops/partners', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// PUT /v1/ops/partners/{id}
export function updatePartner(id, body) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  })
}

// POST /v1/ops/partners/{id}/stores
export function createPartnerStore(id, body, idempotencyKey) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}/stores`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// POST /v1/ops/partners/{id}/staff
export function addPartnerStaff(id, body, idempotencyKey) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}/staff`, {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
}

// DELETE /v1/ops/partners/{id}/staff/{staffId}
export function removePartnerStaff(id, staffId) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}/staff/${encodeURIComponent(staffId)}`, {
    method: 'DELETE',
    stepUp: true,
  })
}

// POST /v1/ops/partners/{id}/activate
export function activatePartner(id) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    stepUp: true,
  })
}

// POST /v1/ops/partners/{id}/suspend
export function suspendPartner(id) {
  return apiFetch(`/v1/ops/partners/${encodeURIComponent(id)}/suspend`, {
    method: 'POST',
    stepUp: true,
  })
}
