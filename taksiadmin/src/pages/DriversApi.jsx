import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { blockExecutor, getExecutors, unblockExecutor } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, shortId } from '../utils/format'
import '../styles/Orders.css'

const STATUS_FILTERS = ['', 'approved', 'pending', 'blocked', 'draft']

function Drivers() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [executors, setExecutors] = useState([])
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [blockTarget, setBlockTarget] = useState(null)
  const [blockReason, setBlockReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const requestKey = `${statusFilter}|${reloadKey}`
  const loading = Boolean(ready && me && loadedKey !== requestKey)

  useEffect(() => {
    if (!ready || !me) return undefined
    const controller = new AbortController()
    const { signal } = controller

    getExecutors({ status: statusFilter || undefined, limit: 50, signal })
      .then((res) => {
        if (signal.aborted) return
        setExecutors(res.items ?? [])
        setError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (signal.aborted) return
        setError(err)
        setLoadedKey(requestKey)
      })

    return () => controller.abort()
  }, [ready, me, statusFilter, requestKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return executors
    return executors.filter((ex) =>
      (ex.displayName || '').toLowerCase().includes(q)
      || (ex.phone || '').toLowerCase().includes(q)
      || (ex.id || '').toLowerCase().includes(q),
    )
  }, [executors, search])

  async function handleBlock(event) {
    event.preventDefault()
    if (!blockTarget || blockReason.trim().length < 3) return
    setSubmitting(true)
    try {
      await blockExecutor(blockTarget.id, blockReason.trim())
      setBlockTarget(null)
      setBlockReason('')
      setNotice({ tone: 'ok', text: t('driversOps.blockedOk') })
      setReloadKey((v) => v + 1)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleUnblock(ex) {
    setSubmitting(true)
    try {
      await unblockExecutor(ex.id)
      setNotice({ tone: 'ok', text: t('driversOps.unblockedOk') })
      setReloadKey((v) => v + 1)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <div className="ord-filters">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st || 'all'}
              type="button"
              className={`ord-chip ${statusFilter === st ? 'ord-chip--active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st || t('orders.allStates')}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('driversOps.searchPlaceholder')}
            style={{ height: 34, border: '1px solid #d1d5db', borderRadius: 9, padding: '0 10px', fontSize: 13 }}
          />
          <button
            type="button"
            className="ord-btn ord-btn--primary"
            onClick={() => setReloadKey((v) => v + 1)}
            disabled={loading}
          >
            {loading ? t('tariffs.loading') : t('map.refresh')}
          </button>
        </div>
      </div>

      {notice ? (
        <div className={`ord-notice ord-notice--${notice.tone}`} role="status">
          <span>{notice.text}</span>
          <button type="button" className="ord-btn" onClick={() => setNotice(null)}>×</button>
        </div>
      ) : null}

      {error ? (
        <div className="ord-notice ord-notice--error" role="alert">
          <span>{describeApiError(error, t)}</span>
          <button type="button" className="ord-btn" onClick={() => setReloadKey((v) => v + 1)}>{t('tariffs.retry')}</button>
        </div>
      ) : null}

      <div className="ord-card">
        {loading && filtered.length === 0 ? (
          <div className="ord-state">{t('tariffs.loading')}</div>
        ) : filtered.length === 0 ? (
          <div className="ord-state">{t('driversOps.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t('driversOps.colName')}</th>
                  <th>{t('driversOps.colPhone')}</th>
                  <th>{t('driversOps.colStatus')}</th>
                  <th>{t('driversOps.colShift')}</th>
                  <th>{t('driversOps.colCreated')}</th>
                  <th>{t('orders.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((ex) => (
                  <tr key={ex.id}>
                    <td className="ord-mono">#{shortId(ex.id)}</td>
                    <td>
                      <strong>{ex.displayName || '—'}</strong>
                      {ex.blockedReason ? <div className="ord-sub">{ex.blockedReason}</div> : null}
                    </td>
                    <td>{ex.phone}</td>
                    <td>
                      <span className={`ord-badge ${ex.status === 'approved' ? 'ord-badge--completed' : ex.status === 'blocked' ? 'ord-badge--cancelled' : 'ord-badge--searching'}`}>
                        {ex.status}
                      </span>
                    </td>
                    <td>{ex.shiftStatus}</td>
                    <td>{formatDateTime(ex.createdAt, i18n.language)}</td>
                    <td>
                      {ex.status === 'blocked' ? (
                        <button type="button" className="ord-btn" onClick={() => handleUnblock(ex)} disabled={submitting}>
                          {t('driversOps.unblock')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ord-btn ord-btn--danger"
                          onClick={() => { setBlockTarget(ex); setBlockReason('') }}
                          disabled={submitting}
                        >
                          {t('driversOps.block')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {blockTarget ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setBlockTarget(null)}>
          <form className="ord-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleBlock}>
            <h3>{t('driversOps.blockTitle')}: {blockTarget.displayName || shortId(blockTarget.id)}</h3>
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder={t('driversOps.reasonPlaceholder')}
              minLength={3}
              maxLength={256}
              required
              style={{ height: 38, border: '1px solid #d1d5db', borderRadius: 10, padding: '0 10px' }}
            />
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setBlockTarget(null)} disabled={submitting}>
                {t('tariffs.actions.cancel')}
              </button>
              <button type="submit" className="ord-btn ord-btn--danger" disabled={submitting || blockReason.trim().length < 3}>
                {t('driversOps.block')}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}

export default Drivers
