import api from './api'
import { newId } from './ids'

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

function money(value: unknown): number {
  if (!isRec(value)) return 0
  return num(value.amount) ?? 0
}

export type MarketStore = {
  id: string
  name: string
  partnerType: string
  open: boolean
  prepMinutes: number
  minOrder: number
  distanceM: number
}

export type MarketMenuItem = {
  productId: string
  categoryId: string | null
  name: string
  description: string | null
  unit: string
  price: number
  available: boolean
}

export type MarketMenu = {
  storeId: string
  categories: { id: string; name: string }[]
  items: MarketMenuItem[]
}

export type MarketCart = {
  storeId: string | null
  version: number
  items: { productId: string; name: string; qty: number; price: number; available: boolean }[]
  subtotal: number
  minOrder: number
  minOrderMet: boolean
}

export type MarketQuote = {
  quoteId: string
  cartVersion: number
  storeId: string
  subtotal: number
  deliveryFee: number
  total: number
}

export type MarketOrder = {
  id: string
  number: string
  state: string
  version: number
  total: number
  storeId: string
  etaAt: string | null
}

export const MARKET_DROPOFF = { lat: 40.266, lon: 68.813, address: 'Yangiyer, Mustaqillik 12' }

export const MARKET_NEAR = '40.274510,68.822130'

export async function listMarketStores(type?: string): Promise<MarketStore[]> {
  const res = await api.get<unknown>('/v1/market/stores', {
    params: { near: MARKET_NEAR, includeClosed: true, limit: 50, ...(type ? { type } : {}) },
  })
  if (!isRec(res.data) || !Array.isArray(res.data.items)) return []
  return res.data.items.flatMap((item) => {
    if (!isRec(item)) return []
    const id = str(item.id)
    const name = str(item.name)
    if (!id || !name) return []
    return [{
      id,
      name,
      partnerType: str(item.partnerType) ?? 'shop',
      open: item.open === true,
      prepMinutes: num(item.prepMinutes) ?? 0,
      minOrder: money(item.minOrder),
      distanceM: num(item.distanceM) ?? 0,
    }]
  })
}

export async function getMarketMenu(storeId: string): Promise<MarketMenu> {
  const res = await api.get<unknown>(`/v1/market/stores/${encodeURIComponent(storeId)}/menu`)
  if (!isRec(res.data)) throw new Error('Menyu yo‘q')
  const categories = Array.isArray(res.data.categories)
    ? res.data.categories.flatMap((item) => {
        if (!isRec(item)) return []
        const id = str(item.id)
        const name = str(item.name)
        return id && name ? [{ id, name }] : []
      })
    : []
  const items = Array.isArray(res.data.items)
    ? res.data.items.flatMap((item) => {
        if (!isRec(item)) return []
        const productId = str(item.productId)
        const name = str(item.name)
        if (!productId || !name) return []
        return [{
          productId,
          categoryId: str(item.categoryId) ?? null,
          name,
          description: str(item.description) ?? null,
          unit: str(item.unit) ?? '',
          price: money(item.price),
          available: item.available !== false,
        }]
      })
    : []
  return { storeId, categories, items }
}

function toCart(data: unknown): MarketCart {
  if (!isRec(data)) {
    return { storeId: null, version: 0, items: [], subtotal: 0, minOrder: 0, minOrderMet: false }
  }
  const items = Array.isArray(data.items)
    ? data.items.flatMap((item) => {
        if (!isRec(item)) return []
        const productId = str(item.productId)
        const name = str(item.name)
        if (!productId || !name) return []
        return [{
          productId,
          name,
          qty: num(item.qty) ?? 0,
          price: money(item.unitPrice),
          available: item.available !== false,
        }]
      })
    : []
  return {
    storeId: str(data.storeId) ?? null,
    version: num(data.version) ?? 0,
    items,
    subtotal: money(data.subtotal),
    minOrder: money(data.minOrder),
    minOrderMet: data.minOrderMet === true,
  }
}

export async function getMarketCart(): Promise<MarketCart> {
  const res = await api.get<unknown>('/v1/market/cart')
  return toCart(res.data)
}

export async function putMarketCartItem(input: {
  storeId: string
  productId: string
  qty: number
  replace?: boolean
}): Promise<MarketCart> {
  const res = await api.put<unknown>('/v1/market/cart/items', input)
  return toCart(res.data)
}

export async function deleteMarketCartItem(productId: string): Promise<MarketCart> {
  const res = await api.delete<unknown>(`/v1/market/cart/items/${encodeURIComponent(productId)}`)
  return toCart(res.data)
}

export async function clearMarketCart(): Promise<MarketCart> {
  const res = await api.delete<unknown>('/v1/market/cart')
  return toCart(res.data)
}

export async function estimateMarketCheckout(dropoff: { lat: number; lon: number; address: string }): Promise<MarketQuote> {
  const res = await api.post<unknown>('/v1/market/checkout/estimate', {
    dropoff: { point: { lat: dropoff.lat, lon: dropoff.lon }, address: dropoff.address },
  })
  if (!isRec(res.data) || !str(res.data.quoteId)) throw new Error('Yetkazish narxi olinmadi')
  return {
    quoteId: str(res.data.quoteId)!,
    cartVersion: num(res.data.cartVersion) ?? 0,
    storeId: str(res.data.storeId) ?? '',
    subtotal: money(res.data.subtotal),
    deliveryFee: money(res.data.deliveryFee),
    total: money(res.data.total),
  }
}

function toMarketOrder(data: unknown): MarketOrder {
  if (!isRec(data) || !str(data.id)) throw new Error('Buyurtma topilmadi')
  return {
    id: str(data.id)!,
    number: str(data.number) ?? '',
    state: str(data.state) ?? '',
    version: num(data.version) ?? 1,
    total: money(data.total),
    storeId: str(data.storeId) ?? '',
    etaAt: str(data.etaAt) ?? null,
  }
}

export async function createMarketOrder(
  input: {
    quoteId: string
    cartVersion: number
    lat: number
    lon: number
    address: string
    addressDetails?: string
    note?: string
  },
  idempotencyKey: string,
): Promise<MarketOrder> {
  const res = await api.post<unknown>(
    '/v1/market/orders',
    {
      quoteId: input.quoteId,
      cartVersion: input.cartVersion,
      dropoff: { point: { lat: input.lat, lon: input.lon }, address: input.address },
      addressDetails: input.addressDetails,
      note: input.note,
    },
    { headers: { 'Idempotency-Key': idempotencyKey || newId() } },
  )
  return toMarketOrder(res.data)
}

export async function getMarketOrder(id: string): Promise<MarketOrder> {
  const res = await api.get<unknown>(`/v1/market/orders/${encodeURIComponent(id)}`)
  return toMarketOrder(res.data)
}

export async function getMarketHandoverCode(id: string): Promise<string | null> {
  const res = await api.post<unknown>(`/v1/market/orders/${encodeURIComponent(id)}/handover-code`, {})
  if (!isRec(res.data)) return null
  return str(res.data.code) ?? null
}

export async function cancelMarketOrder(id: string): Promise<void> {
  await api.post(`/v1/market/orders/${encodeURIComponent(id)}/cancel`, { reason: 'changed_plans' })
}
