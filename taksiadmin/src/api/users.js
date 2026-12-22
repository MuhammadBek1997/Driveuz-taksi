import { apiFetch } from './client'

// PHASE-7: faqat `admin` roli. Operator yaratish / rollarni o‘zgartirish shu yerda.

// GET /v1/ops/users — ops xodimlar ro‘yxati.
export function listOpsUsers({ role, active, cursor, limit = 20, signal } = {}) {
  const q = new URLSearchParams()
  if (role) q.set('role', role)
  if (active === true || active === false) q.set('active', String(active))
  if (cursor) q.set('cursor', cursor)
  if (limit) q.set('limit', String(limit))
  const qs = q.toString()
  return apiFetch(`/v1/ops/users${qs ? `?${qs}` : ''}`, { signal })
}

// POST /v1/ops/users — yangi operator (bir martalik parol + totpUri). Step-up kerak.
export function createOpsUser(body) {
  return apiFetch('/v1/ops/users', {
    method: 'POST',
    body,
    stepUp: true,
  })
}

// PUT /v1/ops/users/{id}/access — rollar va regionScope ni almashtirish. Step-up kerak.
export function updateOpsUserAccess(id, { roles, regionScope }) {
  return apiFetch(`/v1/ops/users/${encodeURIComponent(id)}/access`, {
    method: 'PUT',
    body: { roles, regionScope },
    stepUp: true,
  })
}

// POST /v1/ops/users/{id}/deactivate — bloklash. Step-up kerak.
export function deactivateOpsUser(id) {
  return apiFetch(`/v1/ops/users/${encodeURIComponent(id)}/deactivate`, {
    method: 'POST',
    stepUp: true,
  })
}

// POST /v1/ops/users/{id}/activate — blokdan chiqarish. Step-up kerak.
export function activateOpsUser(id) {
  return apiFetch(`/v1/ops/users/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    stepUp: true,
  })
}

// POST /v1/ops/users/{id}/reset-credentials — yangi parol + TOTP. Step-up kerak.
export function resetOpsUserCredentials(id) {
  return apiFetch(`/v1/ops/users/${encodeURIComponent(id)}/reset-credentials`, {
    method: 'POST',
    stepUp: true,
  })
}
