// In-memory AsyncStorage so persisted zustand stores work under Jest.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map()
  const api = {
    getItem: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItem: jest.fn(async (key, value) => {
      store.set(key, value)
    }),
    removeItem: jest.fn(async (key) => {
      store.delete(key)
    }),
    clear: jest.fn(async () => {
      store.clear()
    }),
  }
  return { __esModule: true, default: api, ...api }
})

// Keychain in memory; tests can inspect it through require('expo-secure-store').__store.
jest.mock('expo-secure-store', () => {
  const store = new Map()
  return {
    __store: store,
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value)
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key)
    }),
  }
})

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
}))

jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock.js'))
