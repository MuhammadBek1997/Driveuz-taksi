// VITE_API_URL ochiq qiymat; secret emas. Staging hozir api.driveuz.uz da.
const FALLBACK_API_URL = 'https://api.driveuz.uz'

export const API_URL = (import.meta.env.VITE_API_URL || FALLBACK_API_URL).replace(/\/+$/, '')
