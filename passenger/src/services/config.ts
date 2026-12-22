// Build profili bo‘yicha eas.json `env` dan keladi (EXPO_PUBLIC_* — ochiq qiymat, secret emas).
// api.staging.driveuz.uz DNS hali yo‘q: hozircha api.driveuz.uz staging muhitini beradi.
const FALLBACK_API_URL = 'https://api.driveuz.uz'

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || FALLBACK_API_URL).replace(/\/+$/, '')
