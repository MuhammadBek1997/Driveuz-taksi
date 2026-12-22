import * as SecureStore from 'expo-secure-store'
import { newId } from './ids'

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
}

const KEY = {
  access: 'driveuz.accessToken',
  refresh: 'driveuz.refreshToken',
  device: 'driveuz.deviceId',
} as const

export type StoredTokens = { accessToken: string; refreshToken: string | null }

export async function readTokens(): Promise<StoredTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(KEY.access, OPTIONS),
    SecureStore.getItemAsync(KEY.refresh, OPTIONS),
  ])
  return accessToken ? { accessToken, refreshToken } : null
}

export async function writeTokens(tokens: StoredTokens | null): Promise<void> {
  if (!tokens) {
    await Promise.all([
      SecureStore.deleteItemAsync(KEY.access, OPTIONS),
      SecureStore.deleteItemAsync(KEY.refresh, OPTIONS),
    ])
    return
  }
  await SecureStore.setItemAsync(KEY.access, tokens.accessToken, OPTIONS)
  if (tokens.refreshToken) await SecureStore.setItemAsync(KEY.refresh, tokens.refreshToken, OPTIONS)
  else await SecureStore.deleteItemAsync(KEY.refresh, OPTIONS)
}

let deviceId: string | null = null

// Stable per install; the contract binds refresh tokens to it (X-Device-Id, otp/verify deviceId).
export async function loadDeviceId(): Promise<string> {
  if (deviceId) return deviceId
  const saved = await SecureStore.getItemAsync(KEY.device, OPTIONS)
  if (saved) {
    deviceId = saved
    return saved
  }
  const fresh = newId()
  await SecureStore.setItemAsync(KEY.device, fresh, OPTIONS)
  deviceId = fresh
  return fresh
}

export function currentDeviceId(): string | null {
  return deviceId
}
