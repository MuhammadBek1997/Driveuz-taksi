export function newId(): string {
  const rand = Math.random().toString(36).slice(2, 10)
  return `${Date.now().toString(36)}${rand}`
}

/** Idempotency / clientActionId: 8–128 of A-Za-z0-9_.:- */
export function newActionId(prefix: string): string {
  const safe = prefix.replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 24) || 'act'
  return `${safe}-${newId()}`
}
