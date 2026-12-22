import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { assignOrder, cancelOrder, getLiveExecutors, getOrders } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, formatMoney, shortId } from '../utils/format'
import '../styles/Orders.css'

const ORDER_STATES = ['', 'searching', 'assigned', 'arrived', 'in_progress', 'completed', 'cancelled']
const CANCEL_REASONS = ['client_request', 'executor_unavailable', 'duplicate', 'fraud', 'other']

function Orders() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [stateFilter, setStateFilter] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [orders, setOrders] = useState([])
  const [liveExecutors, setLiveExecutors] = useState([])
  const [error, setError] = useState(null)
  const [actionNotice, setActionNotice] = useState(null)
  const [assignTarget, setAssignTarget] = useState(null)
  const [selectedExecutor, setSelectedExecutor] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('client_request')
  const [submitting, setSubmitting] = useState(false)

  const requestKey = `${stateFilter}|${reloadKey}`
  const loading = Boolean(ready && me && loadedKey !== requestKey)

  useEffect(() => {
    if (!ready || !me) return undefined
    const controller = new AbortController()
    const { signal } = controller

    Promise.all([
      getOrders({ state: stateFilter || undefined, limit: 50, signal }),
      getLiveExecutors({ signal }).catch(() => ({ items: [] })),
    ])
      .then(([ordersRes, liveRes]) => {
        if (signal.aborted) return
        setOrders(ordersRes.items ?? [])
        setLiveExecutors(liveRes.items ?? [])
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

  async function handleAssign(event) {
    event.preventDefault()
    if (!assignTarget || !selectedExecutor) return
    setSubmitting(true)
    try {
      await assignOrder(assignTarget.id, {
        executorId: selectedExecutor,
        expectedVersion: assignTarget.version,
      })
      setAssignTarget(null)
      setSelectedExecutor('')
      setActionNotice({ tone: 'ok', text: t('orders.assignedOk') })
      setReloadKey((v) => v + 1)
    } catch (err) {
      setActionNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(event) {
    event.preventDefault()
    if (!cancelTarget) return
    setSubmitting(true)
    try {
      await cancelOrder(cancelTarget.id, {
        reason: cancelReason,
        expectedVersion: cancelTarget.version,
      })
      setCancelTarget(null)
      setActionNotice({ tone: 'ok', text: t('orders.cancelledOk') })
      setReloadKey((v) => v + 1)
    } catch (err) {
      setActionNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <div className="ord-filters">
          {ORDER_STATES.map((st) => (
            <button
              key={st || 'all'}
              type="button"
              className={`ord-chip ${stateFilter === st ? 'ord-chip--active' : ''}`}
              onClick={() => setStateFilter(st)}
            >
              {st ? st : t('orders.allStates')}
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

      {actionNotice ? (
        <div className={`ord-notice ord-notice--${actionNotice.tone}`} role="status">
          <span>{actionNotice.text}</span>
          <button type="button" className="ord-btn" onClick={() => setActionNotice(null)}>×</button>
        </div>
      ) : null}

      {error ? (
        <div className="ord-notice ord-notice--error" role="alert">
          <span>{describeApiError(error, t)}</span>
          <button type="button" className="ord-btn" onClick={() => setReloadKey((v) => v + 1)}>{t('tariffs.retry')}</button>
        </div>
      ) : null}

      <div className="ord-card">
        {loading && orders.length === 0 ? (
          <div className="ord-state">{t('tariffs.loading')}</div>
        ) : orders.length === 0 ? (
          <div className="ord-state">{t('orders.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t('orders.colTime')}</th>
                  <th>{t('orders.colType')}</th>
                  <th>{t('orders.colClient')}</th>
                  <th>{t('orders.colPrice')}</th>
                  <th>{t('orders.colState')}</th>
                  <th>{t('orders.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="ord-mono">#{shortId(order.id)}</td>
                    <td>{formatDateTime(order.createdAt, i18n.language)}</td>
                    <td>{order.type}</td>
                    <td>
                      <div>{order.clientPhone}</div>
                      {order.vehiclePlate ? <div className="ord-sub">{order.vehiclePlate}</div> : null}
                    </td>
                    <td>
                      <strong>{formatMoney(order.price?.amount ?? 0, i18n.language)} {t('tariffs.currency')}</strong>
                      <div className="ord-sub">{order.paymentMethod}</div>
                    </td>
                    <td><span className={`ord-badge ord-badge--${order.state}`}>{order.state}</span></td>
                    <td>
                      <div className="ord-actions">
                        {order.state === 'searching' ? (
                          <button
                            type="button"
                            className="ord-btn"
                            onClick={() => {
                              setAssignTarget(order)
                              setSelectedExecutor(liveExecutors[0]?.id ?? '')
                            }}
                          >
                            {t('orders.assign')}
                          </button>
                        ) : null}
                        {order.state !== 'completed' && order.state !== 'cancelled' ? (
                          <button
                            type="button"
                            className="ord-btn ord-btn--danger"
                            onClick={() => setCancelTarget(order)}
                          >
                            {t('orders.cancel')}
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {assignTarget ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setAssignTarget(null)}>
          <form className="ord-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleAssign}>
            <h3>{t('orders.assignTitle')} #{shortId(assignTarget.id)}</h3>
            {liveExecutors.length === 0 ? (
              <p className="ord-sub">{t('map.empty')}</p>
            ) : (
              <select value={selectedExecutor} onChange={(e) => setSelectedExecutor(e.target.value)} required>
                {liveExecutors.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.displayName} ({ex.mode}{ex.plate ? ` · ${ex.plate}` : ''})
                  </option>
                ))}
              </select>
            )}
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setAssignTarget(null)} disabled={submitting}>
                {t('tariffs.actions.cancel')}
              </button>
              <button type="submit" className="ord-btn ord-btn--primary" disabled={submitting || !selectedExecutor}>
                {t('orders.assign')}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {cancelTarget ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setCancelTarget(null)}>
          <form className="ord-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCancel}>
            <h3>{t('orders.cancelTitle')} #{shortId(cancelTarget.id)}</h3>
            <select value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}>
              {CANCEL_REASONS.map((reason) => (
                <option key={reason} value={reason}>{reason}</option>
              ))}
            </select>
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setCancelTarget(null)} disabled={submitting}>
                {t('tariffs.actions.cancel')}
              </button>
              <button type="submit" className="ord-btn ord-btn--danger" disabled={submitting}>
                {t('orders.cancel')}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}

export default Orders
