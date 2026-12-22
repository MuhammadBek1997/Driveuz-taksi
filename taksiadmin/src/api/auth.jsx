import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { API_URL, TOKEN_KEY } from './config'
import {
  apiFetch,
  ApiError,
  clearStepUpToken,
  parseBody,
  readErrorEnvelope,
  setUnauthorizedHandler,
} from './client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [fetchedMe, setFetchedMe] = useState(null)
  const [meError, setMeError] = useState(null)
  const [profileKey, setProfileKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(-1)

  const authed = Boolean(token)
  const profileLoading = authed && loadedKey !== profileKey
  const ready = !profileLoading

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    clearStepUpToken()
    setToken('')
    setFetchedMe(null)
    setMeError(null)
    setLoadedKey(-1)
  }, [])

  // 401 kelganda apiFetch shu callbackni chaqiradi.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession()
    })
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  useEffect(() => {
    if (!authed) return undefined
    let alive = true
    const key = profileKey

    apiFetch('/v1/ops/me')
      .then((data) => {
        if (!alive) return
        setFetchedMe(data)
        setMeError(null)
        setLoadedKey(key)
      })
      .catch((err) => {
        if (!alive) return
        setFetchedMe(null)
        setMeError(err)
        setLoadedKey(key)
        if (err?.status === 401) clearSession()
      })

    return () => { alive = false }
  }, [authed, token, profileKey, clearSession])

  const me = authed ? fetchedMe : null

  async function login(email, password, totp) {
    // Staging one-shot login: {email,password,totp} → {accessToken,expiresIn}
    // TODO(staging-drift: E-22 / M-06) — contract 2-bosqichli login/2fa kelganda shu yerni almashtiramiz.
    const res = await fetch(`${API_URL}/v1/ops/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, totp }),
    })
    const data = parseBody(await res.text())
    if (!res.ok) {
      const envelope = readErrorEnvelope(data)
      throw new ApiError(res.status, envelope.code, envelope.message, envelope.traceId, envelope.details)
    }
    if (!data?.accessToken) {
      throw new ApiError(500, 'INVALID_LOGIN_RESPONSE', 'accessToken missing')
    }
    localStorage.setItem(TOKEN_KEY, data.accessToken)
    setFetchedMe(null)
    setMeError(null)
    setProfileKey((value) => value + 1)
    setToken(data.accessToken)
  }

  const logout = clearSession

  const value = useMemo(
    () => ({ authed, token, me, meError, ready, login, logout }),
    [authed, token, me, meError, ready, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
