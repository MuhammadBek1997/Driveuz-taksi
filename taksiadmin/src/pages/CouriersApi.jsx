import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { getLiveExecutors } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, shortId } from '../utils/format'
import '../styles/Orders.css'

function isCourierMode(mode) {
  return Boolean(mode) && mode !== 'taxi' && mode !== 'intercity'
}

function Couriers() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [search, setSearch] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(-1)
  const [items, setItems] = useState([])
  const [error, setError] = useState(null)

  const loading = Boolean(ready && me && loadedKey !== reloadKey)

  useEffect(() => {
    if (!ready || !me) return undefined
    const controller = new AbortController()
    getLiveExecutors({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return
        setItems((res.items ?? []).filter((item) => isCourierMode(item.mode)))
        setError(null)
        setLoadedKey(reloadKey)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(err)
        setLoadedKey(reloadKey)
      })
    return () => controller.abort()
  }, [ready, me, reloadKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) =>
      (item.displayName || '').toLowerCase().includes(q)
      || (item.phone || '').toLowerCase().includes(q)
      || (item.plate || '').toLowerCase().includes(q)
      || (item.mode || '').toLowerCase().includes(q),
    )
  }, [items, search])

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <input
          type="search"
          className="ord-search-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('couriersOps.searchPlaceholder')}
        />
        <button
          type="button"
          className="ord-btn ord-btn--primary"
          onClick={() => setReloadKey((value) => value + 1)}
          disabled={loading}
        >
          {loading ? t('tariffs.loading') : t('map.refresh')}
        </button>
      </div>

      {error ? (
        <div className="ord-notice ord-notice--error" role="alert">
          <span>{describeApiError(error, t)}</span>
          <button type="button" className="ord-btn" onClick={() => setReloadKey((value) => value + 1)}>{t('tariffs.retry')}</button>
        </div>
      ) : null}

      <div className="ord-card">
        {loading && filtered.length === 0 ? (
          <div className="ord-state">{t('tariffs.loading')}</div>
        ) : filtered.length === 0 ? (
          <div className="ord-state">{t('couriersOps.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t('driversOps.colName')}</th>
                  <th>{t('driversOps.colPhone')}</th>
                  <th>{t('couriersOps.colMode')}</th>
                  <th>{t('couriersOps.colPlate')}</th>
                  <th>{t('couriersOps.colSeen')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td className="ord-mono">#{shortId(item.id)}</td>
                    <td>{item.displayName || '—'}</td>
                    <td>{item.phone || '—'}</td>
                    <td>{item.mode}</td>
                    <td>{item.plate || '—'}</td>
                    <td>{item.lastSeenAt ? formatDateTime(item.lastSeenAt, i18n.language) : t('map.noGps')}</td>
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

export default Couriers
