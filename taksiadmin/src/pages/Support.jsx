import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { getDisputes } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, formatMoney, shortId } from '../utils/format'
import '../styles/Orders.css'

const DISPUTE_STATES = ['', 'open', 'in_review', 'resolved']

function Support() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [stateFilter, setStateFilter] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [disputes, setDisputes] = useState([])
  const [error, setError] = useState(null)

  const requestKey = `${stateFilter}|${reloadKey}`
  const loading = Boolean(ready && me && loadedKey !== requestKey)

  useEffect(() => {
    if (!ready || !me) return undefined
    const controller = new AbortController()
    const { signal } = controller

    getDisputes({ state: stateFilter || undefined, limit: 50, signal })
      .then((res) => {
        if (signal.aborted) return
        setDisputes(res.items ?? [])
        setError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (signal.aborted) return
        setError(err)
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [ready, me, stateFilter, requestKey])

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <div className="ord-filters">
          {DISPUTE_STATES.map((st) => (
            <button
              key={st || 'all'}
              type="button"
              className={`ord-chip ${stateFilter === st ? 'ord-chip--active' : ''}`}
              onClick={() => setStateFilter(st)}
            >
              {st || t('orders.allStates')}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ord-btn ord-btn--primary"
          onClick={() => setReloadKey((v) => v + 1)}
          disabled={loading}
        >
          {loading ? t('tariffs.loading') : t('map.refresh')}
        </button>
      </div>

      {error ? (
        <div className="ord-notice ord-notice--error" role="alert">
          <span>{describeApiError(error, t)}</span>
          <button type="button" className="ord-btn" onClick={() => setReloadKey((v) => v + 1)}>{t('tariffs.retry')}</button>
        </div>
      ) : null}

      <div className="ord-card">
        {loading && disputes.length === 0 ? (
          <div className="ord-state">{t('tariffs.loading')}</div>
        ) : disputes.length === 0 ? (
          <div className="ord-state">{t('supportOps.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t('orders.colTime')}</th>
                  <th>{t('supportOps.colCategory')}</th>
                  <th>{t('supportOps.colSubject')}</th>
                  <th>{t('orders.colState')}</th>
                  <th>{t('supportOps.colOutcome')}</th>
                </tr>
              </thead>
              <tbody>
                {disputes.map((item) => (
                  <tr key={item.id}>
                    <td className="ord-mono">#{shortId(item.id)}</td>
                    <td>{formatDateTime(item.createdAt, i18n.language)}</td>
                    <td>{item.category}</td>
                    <td>
                      <div>{item.subjectType}</div>
                      <div className="ord-sub">#{shortId(item.subjectId)}</div>
                    </td>
                    <td>
                      <span className={`ord-badge ${item.state === 'resolved' ? 'ord-badge--completed' : 'ord-badge--searching'}`}>
                        {item.state}
                      </span>
                    </td>
                    <td>
                      {item.outcome || '—'}
                      {item.amount ? ` · ${formatMoney(item.amount.amount, i18n.language)} ${t('tariffs.currency')}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Support
