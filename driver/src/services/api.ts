import axios from 'axios'
import { Platform } from 'react-native'
import Constants from 'expo-constants'
import { useAuthStore } from '../store/authStore'
import { API_URL } from './config'
import { newId } from './ids'

const TIMEOUT_MS = 20_000
const APP_VERSION = Constants.expoConfig?.version ?? '0.0.0'

const api = axios.create({
  baseURL: API_URL,
  timeout: TIMEOUT_MS,
})

function contractHeaders(): Record<string, string> {
  return {
    'Accept-Language': 'uz',
    'X-App-Version': APP_VERSION,
    'X-Platform': Platform.OS === 'ios' ? 'ios' : 'android',
    'X-Request-Id': newId(),
  }
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  const headers = { ...contractHeaders(), ...(config.headers as Record<string, string> | undefined) }
  if (token) headers.Authorization = `Bearer ${token}`
  config.headers = headers as typeof config.headers
  return config
})

let refreshTask: Promise<string | null> | null = null

function refreshAccess(): Promise<string | null> {
  const { token, refreshToken } = useAuthStore.getState()
  if (!refreshToken) {
    if (token) useAuthStore.getState().logout()
    return Promise.resolve(null)
  }
  if (!refreshTask) {
    refreshTask = axios
      .post(`${API_URL}/v1/auth/refresh`, { refreshToken }, { timeout: TIMEOUT_MS, headers: contractHeaders() })
      .then((res) => {
        const data = res.data as { accessToken?: string; refreshToken?: string }
        if (!data.accessToken || !data.refreshToken) {
          useAuthStore.getState().logout()
          return null
        }
        useAuthStore.getState().applyTokens(data.accessToken, data.refreshToken)
        return data.accessToken
      })
      .catch(() => {
        useAuthStore.getState().logout()
        return null
      })
      .finally(() => {
        refreshTask = null
      })
  }
  return refreshTask
}

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err.response?.status
    const config = err.config as { _authRetry?: boolean; headers?: Record<string, string>; url?: string } | undefined
    const token = useAuthStore.getState().token
    if (status === 401 && token && config && !config._authRetry && !config.url?.includes('/v1/auth/')) {
      config._authRetry = true
      const next = await refreshAccess()
      if (next) {
        config.headers = { ...config.headers, Authorization: `Bearer ${next}` }
        return api.request(config)
      }
    }
    if (status === 401 && token) {
      useAuthStore.getState().logout()
    }
    return Promise.reject(err)
  },
)

export default api
