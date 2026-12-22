import AsyncStorage from '@react-native-async-storage/async-storage'
import { bootAuth, useAuthStore } from '../store/authStore'

const keychain = (require('expo-secure-store') as { __store: Map<string, string> }).__store

async function flush() {
  await new Promise<void>((resolve) => setImmediate(() => resolve()))
}

describe('auth tokens', () => {
  beforeEach(async () => {
    keychain.clear()
    await AsyncStorage.clear()
    useAuthStore.setState({ token: null, refreshToken: null, user: null, ready: false })
  })

  it('moves v0 tokens from AsyncStorage into SecureStore', async () => {
    await AsyncStorage.setItem(
      'good-drive-auth',
      JSON.stringify({ state: { token: 'old-access', refreshToken: 'old-refresh', user: { id: 'u1', name: 'Aziz', phone: '+998901234567' } }, version: 0 }),
    )
    await bootAuth()
    await flush()

    expect(useAuthStore.getState()).toMatchObject({ token: 'old-access', refreshToken: 'old-refresh', ready: true })
    expect(keychain.get('driveuz.accessToken')).toBe('old-access')
    const saved = await AsyncStorage.getItem('good-drive-auth')
    expect(saved).not.toContain('old-access')
    expect(saved).not.toContain('old-refresh')
  })

  it('keeps tokens out of AsyncStorage and clears them on logout', async () => {
    useAuthStore.getState().setAuth('new-access', { id: 'u2', name: 'Nodira', phone: '+998939876543' }, 'new-refresh')
    await flush()
    expect(keychain.get('driveuz.refreshToken')).toBe('new-refresh')
    expect(await AsyncStorage.getItem('good-drive-auth')).not.toContain('new-access')

    useAuthStore.getState().logout()
    await flush()
    expect(keychain.has('driveuz.accessToken')).toBe(false)
    expect(useAuthStore.getState().token).toBeNull()
  })
})
