import { create } from 'zustand'

export interface CartItem {
  id: string
  title: string
  price: number
  qty: number
  place: string
  storeId?: string
}

interface CartState {
  items: CartItem[]
  storeId: string | null
  add: (item: Omit<CartItem, 'qty'>) => void
  setQty: (id: string, qty: number) => void
  replace: (items: CartItem[], storeId: string | null) => void
  clear: () => void
}

export const useCart = create<CartState>()((set) => ({
  items: [],
  storeId: null,
  add: (item) =>
    set((s) => {
      const found = s.items.find((i) => i.id === item.id)
      if (found) {
        return {
          items: s.items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i)),
          storeId: item.storeId ?? s.storeId,
        }
      }
      return { items: [...s.items, { ...item, qty: 1 }], storeId: item.storeId ?? s.storeId }
    }),
  setQty: (id, qty) =>
    set((s) => ({
      items: qty <= 0 ? s.items.filter((i) => i.id !== id) : s.items.map((i) => (i.id === id ? { ...i, qty } : i)),
    })),
  replace: (items, storeId) => set({ items, storeId }),
  clear: () => set({ items: [], storeId: null }),
}))

export function cartTotal(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0)
}

export function cartFromServer(cart: {
  storeId: string | null
  items: { productId: string; name: string; qty: number; price: number }[]
}): { items: CartItem[]; storeId: string | null } {
  return {
    storeId: cart.storeId,
    items: cart.items.map((item) => ({
      id: item.productId,
      title: item.name,
      price: item.price,
      qty: item.qty,
      place: '',
      storeId: cart.storeId ?? undefined,
    })),
  }
}
