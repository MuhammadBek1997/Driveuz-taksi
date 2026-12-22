import * as Crypto from 'expo-crypto'

// UUID v4 for Idempotency-Key, clientActionId, X-Request-Id and the device id.
export function newId(): string {
  return Crypto.randomUUID()
}
