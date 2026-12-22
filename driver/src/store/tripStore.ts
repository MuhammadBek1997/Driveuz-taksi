import { create } from 'zustand'
import type { ExecutorOffer, ExecutorOrder } from '../services/executor'

interface TripState {
  offer: ExecutorOffer | null
  order: ExecutorOrder | null
  setOffer: (offer: ExecutorOffer | null) => void
  setOrder: (order: ExecutorOrder | null) => void
  clear: () => void
}

export const useTripStore = create<TripState>()((set) => ({
  offer: null,
  order: null,
  setOffer: (offer) => set({ offer }),
  setOrder: (order) => set({ order }),
  clear: () => set({ offer: null, order: null }),
}))
