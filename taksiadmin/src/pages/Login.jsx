import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { ApiError } from '../api/client'
import { describeApiError } from '../utils/apiErrors'
import '../styles/Login.css'

function Login() {
  const { t } = useTranslation()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [totp, setTotp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const ready = email.trim() && password && totp.trim().length >= 6

  async function submit(e) {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      await login(email.trim(), password, totp.trim())
    } catch (err) {
      if (err instanceof ApiError && err.code === 'IP_NOT_ALLOWED') setError(t('login.errorIp'))
      else if (err instanceof ApiError) setError(describeApiError(err, t))
      else setError(t('login.errorGeneric'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo">
          <span className="login-logo-mark">DU</span>
          <span className="login-logo-text">DriveUz</span>
        </div>
        <h1 className="login-title">{t('login.title')}</h1>
        <p className="login-subtitle">{t('login.subtitle')}</p>

        <label className="login-field">
          <span>{t('login.email')}</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="operator@driveuz.uz" />
        </label>
        <label className="login-field">
          <span>{t('login.password')}</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </label>
        <label className="login-field">
          <span>{t('login.totp')}</span>
          <input inputMode="numeric" maxLength={6} value={totp} onChange={(e) => setTotp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" />
        </label>

        {error ? <div className="login-error">{error}</div> : null}

        <button type="submit" className="login-submit" disabled={!ready || busy}>
          {busy ? t('login.signingIn') : t('login.submit')}
        </button>
      </form>
    </div>
  )
}

export default Login
