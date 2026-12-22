import axios from 'axios'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { API_URL } from '../services/config'
import type { ClientSession } from '../services/auth'
import { queryClient } from '../services/queryClient'
import { loadDeviceId, readTokens, writeTokens } from '../services/secure'

interface User {
  id: string
  name: string
  phone: string
  year?: string
  phones?: string[]
}

interface AuthState {
  token: string | null
  refreshToken: string | null
  user: User | null
  pending: ClientSession | null
  ready: boolean
  setAuth: (token: string, user: User, refreshToken?: string | null) => void
  remember: (session: ClientSession) => void
  completeAuth: (name: string) => boolean
  applyTokens: (token: string, refreshToken: string) => void
  updateUser: (patch: Partial<User>) => void
  logout: () => void
}

type Persisted = { user: User | null }

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return typeof v.id === 'string' && typeof v.name === 'string' && typeof v.phone === 'string'
}

function saveTokens(token: string | null, refreshToken: string | null) {
  // A failed keychain write only costs a re-login on the next launch; the session in memory keeps working.
  writeTokens(token ? { accessToken: token, refreshToken } : null).catch(() => undefined)
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,
      user: null,
      pending: null,
      ready: false,
      setAuth: (token, user, refreshToken = null) => {
        set({ token, user, refreshToken, pending: null })
        saveTokens(token, refreshToken)
      },
      remember: (session) => set({ pending: session }),
      completeAuth: (name) => {
        const pending = get().pending
        if (!pending) return false
        set({
          token: pending.accessToken,
          refreshToken: pending.refreshToken,
          user: { id: pending.id, name: name.trim() || 'DriveUz', phone: pending.phone },
          pending: null,
        })
        saveTokens(pending.accessToken, pending.refreshToken)
        return true
      },
      applyTokens: (token, refreshToken) => {
        set({ token, refreshToken })
        saveTokens(token, refreshToken)
      },
      updateUser: (patch) => set((state) => ({ user: state.user ? { ...state.user, ...patch } : state.user })),
      logout: () => {
        const token = get().token
        set({ token: null, refreshToken: null, user: null, pending: null })
        saveTokens(null, null)
        queryClient.clear()
        if (token && token.length > 20) {
          // TODO(staging-drift: E-04) contract logout body is {refreshToken}; staging takes none.
          axios
            .post(`${API_URL}/v1/auth/logout`, null, {
              headers: { Authorization: `Bearer ${token}` },
              timeout: 10_000,
            })
            // Best effort: the local session is already gone; the server token expires on its own.
            .catch(() => undefined)
        }
      },
    }),
    {
      name: 'good-drive-auth',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      skipHydration: true,
      partialize: (state): Persisted => ({ user: state.user }),
      // v0 kept tokens in AsyncStorage: move them to SecureStore and drop them from the JSON.
      migrate: async (persisted, version): Promise<Persisted> => {
        const old = typeof persisted === 'object' && persisted !== null ? (persisted as Record<string, unknown>) : {}
        if (version < 1 && typeof old.token === 'string' && old.token) {
          await writeTokens({
            accessToken: old.token,
            refreshToken: typeof old.refreshToken === 'string' ? old.refreshToken : null,
          })
        }
        return { user: isUser(old.user) ? old.user : null }
      },
    },
  ),
)

// Called once before navigation renders: profile from AsyncStorage, tokens from SecureStore.
export async function bootAuth(): Promise<void> {
  try {
    await useAuthStore.persist.rehydrate()
    const [tokens] = await Promise.all([readTokens(), loadDeviceId()])
    useAuthStore.setState({ token: tokens?.accessToken ?? null, refreshToken: tokens?.refreshToken ?? null })
  } finally {
    useAuthStore.setState({ ready: true })
  }
}
