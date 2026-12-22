import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { hasStepUp } from '../api/catalog'
import { TOTP_PATTERN } from '../tariffs/tariffForm'
import { describeApiError } from '../utils/apiErrors'
import { formatMoney } from '../utils/format'

// Tasdiqlash oynasi: o‘zgarish xulosasi + (kerak bo‘lsa) TOTP — step-up uchun.
export default function TariffConfirm({ form, isNew, onConfirm, onClose }) {
  const { t } = useTranslation()
  const [needsTotp, setNeedsTotp] = useState(() => !hasStepUp())
  const [totp, setTotp] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const canSubmit = !busy && (!needsTotp || TOTP_PATTERN.test(totp))

  const money = (value) => `${formatMoney(value)} ${t('tariffs.currency')}`
  const summary = [
    [t('tariffs.fields.kind'), t(`tariffs.kind.${form.kind}`)],
    [t('tariffs.fields.base'), money(form.base)],
    [t('tariffs.fields.perKm'), money(form.perKm)],
    [t('tariffs.fields.perMin'), money(form.perMin)],
    [t('tariffs.fields.minFare'), money(form.minFare)],
    [t('tariffs.fields.rounding'), money(form.rounding)],
    [t('tariffs.fields.holidayPct'), `${form.holidayPct}%`],
    [
      t('tariffs.fields.night'),
      form.night.enabled
        ? `${form.night.from} – ${form.night.to}, +${form.night.pct}%`
        : t('tariffs.none'),
    ],
    [t('tariffs.fields.holidays'), t('tariffs.holidaysCount', { n: form.holidays.length })],
  ]

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setError('')
    try {
      await onConfirm(needsTotp ? totp : '')
    } catch (err) {
      // Step-up eskirgan yoki kod noto‘g‘ri bo‘lsa — kodni qayta so‘raymiz.
      if (err?.code === 'STEP_UP_REQUIRED' || (err?.status === 401 && needsTotp)) {
        setNeedsTotp(true)
        setTotp('')
      }
      setError(describeApiError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="trf-overlay">
      <form
        className="trf-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trf-confirm-title"
        onSubmit={handleSubmit}
        noValidate
      >
        <h2 id="trf-confirm-title" className="trf-card-title">{t('tariffs.confirm.title')}</h2>
        <p className="trf-muted">{isNew ? t('tariffs.confirm.createMode') : t('tariffs.confirm.editMode')}</p>

        <span className="trf-label">{t('tariffs.confirm.summary')}</span>
        <dl className="trf-summary">
          {summary.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        {needsTotp ? (
          <div className="trf-field">
            <label htmlFor="trf-totp">{t('tariffs.confirm.totp')}</label>
            <input
              id="trf-totp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totp}
              onChange={(event) => setTotp(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <span className="trf-hint">{t('tariffs.confirm.totpHint')}</span>
          </div>
        ) : null}

        {error ? <div className="trf-notice trf-notice--error" role="alert">{error}</div> : null}

        <div className="trf-actions">
          <button type="button" className="trf-btn" onClick={onClose} disabled={busy}>
            {t('tariffs.confirm.cancel')}
          </button>
          <button type="submit" className="trf-btn trf-btn--primary" disabled={!canSubmit}>
            {busy ? t('tariffs.loading') : t('tariffs.confirm.submit')}
          </button>
        </div>
      </form>
    </div>
  )
}
