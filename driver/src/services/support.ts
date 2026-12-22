import api from './api'

export type SupportChannel = {
  kind: string
  value: string
  label: string
  hours: string | null
}

function isRec(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function channelLabel(value: unknown): string {
  if (typeof value === 'string' && value.length > 0) return value
  if (!isRec(value)) return ''
  return str(value.uz) ?? str(value.ru) ?? ''
}

function toChannel(value: unknown): SupportChannel | null {
  if (!isRec(value)) return null
  const kind = str(value.kind)
  const channelValue = str(value.value)
  if (!kind || !channelValue) return null
  return {
    kind,
    value: channelValue,
    label: channelLabel(value.label) || channelValue,
    hours: str(value.hours) ?? null,
  }
}

export async function getSupportContact(): Promise<SupportChannel[]> {
  const res = await api.get<unknown>('/v1/support/contact')
  if (!isRec(res.data) || !Array.isArray(res.data.channels)) return []
  return res.data.channels.map(toChannel).filter((item): item is SupportChannel => item !== null)
}
