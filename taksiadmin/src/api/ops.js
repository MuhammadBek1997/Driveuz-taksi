import { apiFetch, setStepUpToken } from './client'

// GET /v1/ops/me — operator ident//roles//region
export function getMe() {
  return apiFetch('/v1/ops/me')
}

// POST /v1/ops/auth/step-up — muhim amallar oldidan TOTP qayta tasdiqlash (stepUp token ~5 daqiqa).
export async function confirmStepUp(totp) {
  const data = await apiFetch('/v1/ops/auth/step-up', { method: 'POST', body: { totp } })
  setStepUpToken(data.accessToken, data.expiresIn)
  return data
}

// GET /v1/ops/skills/queue — tasdiqlash kutayotgan ko'nikma arizalari (applied), eskisidan.
export function getSkillsQueue({ regionId, cursor, limit = 20 } = {}) {
  const q = new URLSearchParams()
  if (regionId) q.set('regionId', regionId)
  if (cursor) q.set('cursor', cursor)
  if (limit) q.set('limit', String(limit))
  const qs = q.toString()
  return apiFetch(`/v1/ops/skills/queue${qs ? `?${qs}` : ''}`)
}

// POST /v1/ops/skills/{id}/decision — arizани tasdiqlash yoki rad etish.
// approve: documentIds (ariza hujjatlariга teng) talab qilinadi.
// reject: reason (3-500 belgi) talab qilinadi.
export function decideSkill(id, { decision, reason, documentIds } = {}) {
  return apiFetch(`/v1/ops/skills/${id}/decision`, {
    method: 'POST',
    body: { decision, ...(reason ? { reason } : {}), ...(documentIds ? { documentIds } : {}) },
  })
}

// GET /v1/ops/executors/{id}/documents/{docId} — haydovchi hujjatini ko'rish (metadata/URL).
export function getExecutorDocument(executorId, docId) {
  return apiFetch(`/v1/ops/executors/${executorId}/documents/${docId}`)
}

// GET /v1/ops/executors/live — xaritadagi onlayn haydovchilar (eng ko'pi 500 ta).
export function getLiveExecutors({ regionId, signal } = {}) {
  const q = new URLSearchParams()
  if (regionId) q.set('regionId', regionId)
  const qs = q.toString()
  return apiFetch(`/v1/ops/executors/live${qs ? `?${qs}` : ''}`, { signal })
}

// GET /v1/ops/executors — haydovchilar ro'yxati (cursor-paginated).
export function getExecutors({ regionId, status, cursor, limit = 50, signal } = {}) {
  const q = new URLSearchParams()
  if (regionId) q.set('regionId', regionId)
  if (status) q.set('status', status)
  if (cursor) q.set('cursor', cursor)
  if (limit) q.set('limit', String(limit))
  const qs = q.toString()
  return apiFetch(`/v1/ops/executors${qs ? `?${qs}` : ''}`, { signal })
}

// POST /v1/ops/executors/{id}/block — haydovchini bloklash.
export function blockExecutor(id, reason) {
  return apiFetch(`/v1/ops/executors/${encodeURIComponent(id)}/block`, {
    method: 'POST',
    body: { reason },
  })
}

// POST /v1/ops/executors/{id}/unblock — blokdan chiqarish.
export function unblockExecutor(id) {
  return apiFetch(`/v1/ops/executors/${encodeURIComponent(id)}/unblock`, {
    method: 'POST',
  })
}

// GET /v1/ops/orders — buyurtmalar ro'yxati (cursor-paginated).
export function getOrders({ regionId, state, cursor, limit = 50, signal } = {}) {
  const q = new URLSearchParams()
  if (regionId) q.set('regionId', regionId)
  if (state) q.set('state', state)
  if (cursor) q.set('cursor', cursor)
  if (limit) q.set('limit', String(limit))
  const qs = q.toString()
  return apiFetch(`/v1/ops/orders${qs ? `?${qs}` : ''}`, { signal })
}

// POST /v1/ops/orders/{id}/assign — buyurtmaga haydovchi biriktirish.
export function assignOrder(id, { executorId, expectedVersion }) {
  return apiFetch(`/v1/ops/orders/${encodeURIComponent(id)}/assign`, {
    method: 'POST',
    body: { executorId, expectedVersion },
  })
}

// POST /v1/ops/orders/{id}/cancel — buyurtmani operator tomonidan bekor qilish.
export function cancelOrder(id, { reason, expectedVersion }) {
  return apiFetch(`/v1/ops/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { reason, expectedVersion },
  })
}

// GET /v1/ops/disputes — shikoyat/nizolar ro'yxati.
export function getDisputes({ regionId, state, cursor, limit = 50, signal } = {}) {
  const q = new URLSearchParams()
  if (regionId) q.set('regionId', regionId)
  if (state) q.set('state', state)
  if (cursor) q.set('cursor', cursor)
  if (limit) q.set('limit', String(limit))
  const qs = q.toString()
  return apiFetch(`/v1/ops/disputes${qs ? `?${qs}` : ''}`, { signal })
}
