import { create } from 'zustand'

export interface Driver {
  id: string
  name: string
  phone: string
  status: 'PENDING' | 'APPROVED' | 'BLOCKED'
}

interface AuthState {
  token: string | null
  refreshToken: string | null
  driver: Driver | null
  setAuth: (token: string, driver: Driver, refreshToken?: string | null) => void
  applyTokens: (accessToken: string, refreshToken: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  refreshToken: null,
  driver: null,
  setAuth: (token, driver, refreshToken = null) => set({ token, driver, refreshToken }),
  applyTokens: (accessToken, refreshToken) => set({ token: accessToken, refreshToken }),
  logout: () => set({ token: null, refreshToken: null, driver: null }),
}))
