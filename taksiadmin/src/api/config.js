// VITE_* — brauzerga ochiq qiymat, secret emas. Production build’da majburiy.
const envUrl = import.meta.env.VITE_API_URL
if (!envUrl && import.meta.env.PROD) {
  throw new Error('VITE_API_URL is not set for the production build')
}

// Dev’da api.driveuz.uz (hozir staging muhiti); api.staging.driveuz.uz DNS hali yo‘q.
export const API_URL = (envUrl || 'https://api.driveuz.uz').replace(/\/+$/, '')

// localStorage kalitlari
export const TOKEN_KEY = 'ops-token'
