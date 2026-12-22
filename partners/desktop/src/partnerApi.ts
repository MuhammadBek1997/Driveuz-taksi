import { api } from './http'
import type { OrderStatus, PartnerOrder, Product, Role, StaffMember } from './model'

type Rec = Record<string, unknown>

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function moneyAmount(value: unknown): number {
  if (!isRec(value)) return 0
  return num(value.amount) ?? 0
}

export type PartnerMe = {
  staffId: string
  role: Role
  partnerName: string
  partnerType: string
  storeId: string
  storeName: string
  storeAddress: string
  pausedUntil: string | null
}

export function toUiRole(role: string): Role {
  if (role === 'owner') return 'owner'
  if (role === 'manager') return 'manager'
  return 'picker'
}

export function toUiStatus(state: string, courier: unknown): OrderStatus {
  if (state === 'placed' || state === 'awaiting_payment') return 'created'
  if (state === 'preparing') return 'assembling'
  if (state === 'ready') return courier ? 'courier_assigned' : 'assembled'
  if (state === 'picked_up' || state === 'closed') return 'picked_up'
  if (state === 'rejected' || state === 'cancelled' || state === 'expired' || state === 'undelivered') return 'rejected'
  return 'created'
}

function toOrder(value: unknown): PartnerOrder | null {
  if (!isRec(value)) return null
  const id = str(value.id)
  const number = str(value.number)
  const state = str(value.state)
  const version = num(value.version)
  if (!id || !number || !state || version == null) return null
  const items = Array.isArray(value.items)
    ? value.items.flatMap((item, index) => {
        if (!isRec(item)) return []
        const title = str(item.name) ?? 'Mahsulot'
        const qty = num(item.qty) ?? 1
        const price = moneyAmount(item.unitPrice)
        return [{
          id: str(item.productId) ?? `${id}-${index}`,
          title,
          qty,
          price,
          picked: state !== 'placed' && state !== 'awaiting_payment',
          missing: false,
        }]
      })
    : []
  const createdAt = str(value.createdAt)
  const minutesAgo = createdAt ? Math.max(0, Math.round((Date.now() - Date.parse(createdAt)) / 60000)) : 0
  const courier = isRec(value.courier) ? value.courier : null
  return {
    id,
    number: number.replace(/^#/, ''),
    status: toUiStatus(state, courier),
    clientName: courier ? str(courier.firstName) ?? 'Kuryer' : 'Mijoz',
    total: moneyAmount(value.subtotal),
    minutesAgo,
    comment: str(value.note),
    substitution: 'remove',
    items,
    version,
    rawState: state,
    courierLabel: courier
      ? [str(courier.firstName), str(courier.vehicleClass), str(courier.maskedPlate)].filter(Boolean).join(' · ')
      : undefined,
  }
}

export async function requestOtp(phone: string): Promise<{ challengeId: string; retryAfterSec: number }> {
  const data = await api<unknown>('/v1/auth/otp/request', { method: 'POST', body: { phone }, auth: false })
  if (!isRec(data) || !str(data.challengeId)) throw new Error('OTP javobi noto‘g‘ri')
  return { challengeId: str(data.challengeId)!, retryAfterSec: num(data.retryAfterSec) ?? 60 }
}

export async function verifyPartnerOtp(challengeId: string, code: string): Promise<{ accessToken: string; refreshToken: string }> {
  // TODO(staging-drift): contract 0.5 partner auth hali yo‘q; staging {challengeId, code, audience: partner}.
  const data = await api<unknown>('/v1/auth/otp/verify', {
    method: 'POST',
    body: { challengeId, code, audience: 'partner' },
    auth: false,
  })
  if (!isRec(data) || !str(data.accessToken) || !str(data.refreshToken)) throw new Error('Token yo‘q')
  return { accessToken: str(data.accessToken)!, refreshToken: str(data.refreshToken)! }
}

export async function fetchTestOtp(phone: string): Promise<string | null> {
  try {
    const { API_URL } = await import('./config')
    const res = await fetch(`${API_URL}/v1/test/otp?phone=${encodeURIComponent(phone)}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const data: unknown = await res.json()
    if (!isRec(data)) return null
    return str(data.code) ?? str(data.otp) ?? null
  } catch {
    return null
  }
}

export async function getPartnerMe(): Promise<PartnerMe> {
  const data = await api<unknown>('/v1/partner/me')
  if (!isRec(data) || !isRec(data.partner) || !Array.isArray(data.stores) || data.stores.length === 0) {
    throw new Error('Hamkor profili yo‘q')
  }
  const store = data.stores[0]
  if (!isRec(store)) throw new Error('Do‘kon yo‘q')
  const settings = isRec(store.settings) ? store.settings : {}
  return {
    staffId: str(data.staffId) ?? '',
    role: toUiRole(str(data.role) ?? 'staff'),
    partnerName: str(data.partner.name) ?? 'Hamkor',
    partnerType: str(data.partner.type) ?? 'shop',
    storeId: str(store.id) ?? '',
    storeName: str(store.name) ?? 'Do‘kon',
    storeAddress: str(store.address) ?? '',
    pausedUntil: str(settings.pausedUntil) ?? null,
  }
}

export async function listPartnerOrders(): Promise<PartnerOrder[]> {
  const data = await api<unknown>('/v1/partner/orders?limit=50')
  if (!isRec(data) || !Array.isArray(data.items)) return []
  return data.items.map(toOrder).filter((item): item is PartnerOrder => item !== null)
}

export async function getPartnerOrder(id: string): Promise<PartnerOrder> {
  const order = toOrder(await api<unknown>(`/v1/partner/orders/${encodeURIComponent(id)}`))
  if (!order) throw new Error('Buyurtma topilmadi')
  return order
}

export async function acceptPartnerOrder(id: string, expectedVersion: number, prepMinutes = 20): Promise<PartnerOrder> {
  const order = toOrder(await api<unknown>(`/v1/partner/orders/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    body: { prepMinutes, expectedVersion },
  }))
  if (!order) throw new Error('Qabul javobi noto‘g‘ri')
  return order
}

export async function rejectPartnerOrder(
  id: string,
  expectedVersion: number,
  reason: 'out_of_stock' | 'too_busy' | 'closing_soon' | 'other',
): Promise<PartnerOrder> {
  const order = toOrder(await api<unknown>(`/v1/partner/orders/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason, expectedVersion },
  }))
  if (!order) throw new Error('Rad javobi noto‘g‘ri')
  return order
}

export async function readyPartnerOrder(id: string, expectedVersion: number): Promise<PartnerOrder> {
  const order = toOrder(await api<unknown>(`/v1/partner/orders/${encodeURIComponent(id)}/ready`, {
    method: 'POST',
    body: { expectedVersion },
  }))
  if (!order) throw new Error('Tayyor javobi noto‘g‘ri')
  return order
}

export async function pauseStore(storeId: string, minutes: 15 | 30 | 60 | 120): Promise<void> {
  await api(`/v1/partner/stores/${encodeURIComponent(storeId)}/pause`, { method: 'POST', body: { minutes } })
}

export async function resumeStore(storeId: string): Promise<void> {
  await api(`/v1/partner/stores/${encodeURIComponent(storeId)}/pause`, { method: 'DELETE' })
}

export async function listCatalog(storeId: string): Promise<Product[]> {
  const [products, offers] = await Promise.all([
    api<unknown>('/v1/partner/products?limit=50'),
    api<unknown>(`/v1/partner/stores/${encodeURIComponent(storeId)}/offers`),
  ])
  const offerByProduct = new Map<string, { price: number; stock: number; version: number }>()
  if (isRec(offers) && Array.isArray(offers.items)) {
    for (const item of offers.items) {
      if (!isRec(item)) continue
      const productId = str(item.productId)
      if (!productId) continue
      offerByProduct.set(productId, {
        price: moneyAmount(item.price),
        stock: item.stockQty == null ? 0 : (num(item.stockQty) ?? 0),
        version: num(item.version) ?? 1,
      })
    }
  }
  if (!isRec(products) || !Array.isArray(products.items)) return []
  return products.items.flatMap((item) => {
    if (!isRec(item)) return []
    const id = str(item.id)
    const title = str(item.name)
    if (!id || !title) return []
    const offer = offerByProduct.get(id)
    return [{
      id,
      title,
      price: offer?.price ?? 0,
      stock: offer?.stock ?? 0,
      unit: str(item.unit) ?? 'dona',
      offerVersion: offer?.version,
    }]
  })
}

export async function listStaff(): Promise<StaffMember[]> {
  const data = await api<unknown>('/v1/partner/staff')
  if (!isRec(data) || !Array.isArray(data.items)) return []
  return data.items.flatMap((item) => {
    if (!isRec(item) || str(item.status) === 'removed') return []
    const id = str(item.id)
    if (!id) return []
    return [{
      id,
      name: str(item.phoneMasked) ?? 'Xodim',
      role: toUiRole(str(item.role) ?? 'staff'),
      phone: str(item.phoneMasked) ?? '',
    }]
  })
}

export async function getBalance(): Promise<number> {
  const data = await api<unknown>('/v1/partner/balance')
  if (!isRec(data)) return 0
  return moneyAmount(data.partnerPayable) || moneyAmount(data)
}

export async function createProduct(input: {
  storeId: string
  name: string
  price: number
}): Promise<void> {
  const cats = await api<unknown>(`/v1/partner/stores/${encodeURIComponent(input.storeId)}/categories`)
  let categoryId: string | undefined
  if (isRec(cats) && Array.isArray(cats.items) && isRec(cats.items[0])) {
    categoryId = str(cats.items[0].id)
  }
  if (!categoryId) {
    const created = await api<unknown>(`/v1/partner/stores/${encodeURIComponent(input.storeId)}/categories`, {
      method: 'POST',
      body: { name: 'Asosiy', sort: 1 },
    })
    if (isRec(created)) categoryId = str(created.id)
  }
  if (!categoryId) throw new Error('Kategoriya yo‘q')
  const product = await api<unknown>('/v1/partner/products', {
    method: 'POST',
    body: {
      categoryId,
      name: input.name,
      description: input.name,
      unit: 'pcs',
      weightG: 100,
      active: true,
      sort: 1,
    },
  })
  if (!isRec(product) || !str(product.id)) throw new Error('Mahsulot yaratilmadi')
  await api(`/v1/partner/stores/${encodeURIComponent(input.storeId)}/offers/${encodeURIComponent(str(product.id)!)}`, {
    method: 'PUT',
    body: { price: input.price, stockQty: null, available: true },
  })
}

export async function setOfferStock(storeId: string, product: Product, stock: number): Promise<void> {
  const body: Record<string, unknown> = {
    price: product.price,
    stockQty: Math.max(0, stock),
    available: stock > 0,
  }
  if (product.offerVersion) body.expectedVersion = product.offerVersion
  await api(`/v1/partner/stores/${encodeURIComponent(storeId)}/offers/${encodeURIComponent(product.id)}`, {
    method: 'PUT',
    body,
  })
}
