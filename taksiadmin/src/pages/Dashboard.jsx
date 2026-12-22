import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { getDisputes, getLiveExecutors, getOrders, getSkillsQueue } from '../api/ops'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, formatMoney, shortId } from '../utils/format'
import '../styles/Dashboard.css'

const ORDER_BADGE = {
  completed: 'dash-badge--completed',
  in_progress: 'dash-badge--inProgress',
  searching: 'dash-badge--inProgress',
  assigned: 'dash-badge--inProgress',
  arrived: 'dash-badge--inProgress',
  cancelled: 'dash-badge--canceled',
}

function Dashboard() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState(-1)
  const [data, setData] = useState({ live: [], orders: [], skills: [], disputes: [] })
  const [error, setError] = useState(null)

  const loading = Boolean(ready && me && loadedKey !== reloadKey)

  useEffect(() => {
    if (!ready || !me) return undefined
    const controller = new AbortController()
    const { signal } = controller

    Promise.all([
      getLiveExecutors({ signal }).catch(() => ({ items: [] })),
      getOrders({ limit: 50, signal }),
      getSkillsQueue({ limit: 50 }).catch(() => ({ items: [] })),
      getDisputes({ state: 'open', limit: 50, signal }).catch(() => ({ items: [] })),
    ])
      .then(([liveRes, ordersRes, skillsRes, disputesRes]) => {
        if (signal.aborted) return
        setData({
          live: liveRes.items ?? [],
          orders: ordersRes.items ?? [],
          skills: skillsRes.items ?? [],
          disputes: disputesRes.items ?? [],
        })
        setError(null)
        setLoadedKey(reloadKey)
      })
      .catch((err) => {
        if (signal.aborted) return
        setError(err)
        setLoadedKey(reloadKey)
      })

    return () => controller.abort()
  }, [ready, me, reloadKey])

  const activeDrivers = data.live.filter((item) => item.mode === 'taxi' || item.mode === 'intercity').length
  const activeCouriers = data.live.filter((item) => item.mode !== 'taxi' && item.mode !== 'intercity').length
  const totalOrders = data.orders.length
  const revenueSum = data.orders
    .filter((item) => item.state === 'completed')
    .reduce((acc, item) => acc + (item.price?.amount ?? 0), 0)

  const recentOrders = data.orders.slice(0, 10)

  return (
    <div className="dashboard">
      {error ? (
        <div className="dash-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#b42318', borderColor: '#fecaca', background: '#fef2f2' }}>
          <span>{describeApiError(error, t)}</span>
          <button type="button" onClick={() => setReloadKey((v) => v + 1)} style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer' }}>
            {t('tariffs.retry')}
          </button>
        </div>
      ) : null}

      {/* ===== Statistika kartalari ===== */}
      <div className="dash-stats">
        <div className="dash-card dash-stat">
          <div className="dash-stat-top">
            <span className="dash-stat-label">{t('dashboard.stats.activeDrivers')}</span>
          </div>
          <span className="dash-stat-value">{loading ? '…' : activeDrivers}</span>
          <span className="dash-stat-sub">{t('map.onlineTitle')}</span>
        </div>

        <div className="dash-card dash-stat">
          <div className="dash-stat-top">
            <span className="dash-stat-label">{t('dashboard.stats.activeCouriers')}</span>
          </div>
          <span className="dash-stat-value">{loading ? '…' : activeCouriers}</span>
          <span className="dash-stat-sub">{t('map.onlineTitle')}</span>
        </div>

        <div className="dash-card dash-stat">
          <div className="dash-stat-top">
            <span className="dash-stat-label">{t('dashboard.stats.totalOrders')}</span>
          </div>
          <span className="dash-stat-value">{loading ? '…' : totalOrders}</span>
          <span className="dash-stat-sub">{t('dashboard.recent.title')}</span>
        </div>

        <div className="dash-card dash-stat dash-stat--dark">
          <div className="dash-stat-top">
            <span className="dash-stat-label">{t('dashboard.stats.dailyRevenue')}</span>
          </div>
          <span className="dash-stat-value">
            {loading ? '…' : `${formatMoney(revenueSum, i18n.language)} ${t('tariffs.currency')}`}
          </span>
          <span className="dash-stat-sub">
            {t('sidebar.support')}: {data.disputes.length} · {t('sidebar.drivers')}: {data.skills.length}
          </span>
        </div>
      </div>

      {/* ===== Oxirgi buyurtmalar ===== */}
      <div className="dash-card dash-table-card">
        <div className="dash-table-head">
          <h3 className="dash-title">{t('dashboard.recent.title')}</h3>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setReloadKey((v) => v + 1)}
              disabled={loading}
              style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontSize: 13 }}
            >
              {loading ? t('tariffs.loading') : t('map.refresh')}
            </button>
            <Link className="dash-link" to="/orders">{t('dashboard.recent.viewAll')}</Link>
          </div>
        </div>

        {loading && recentOrders.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>{t('tariffs.loading')}</div>
        ) : recentOrders.length === 0 ? (
          <div style={{ padding: 24, textAlign: 'center', color: '#6b7280' }}>{t('orders.empty')}</div>
        ) : (
          <table className="dash-table">
            <thead>
              <tr>
                <th>{t('dashboard.recent.time')}</th>
                <th>ID</th>
                <th>{t('dashboard.recent.type')}</th>
                <th>{t('dashboard.recent.description')}</th>
                <th>{t('dashboard.recent.status')}</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((order) => (
                <tr key={order.id}>
                  <td className="strong">{formatDateTime(order.createdAt, i18n.language)}</td>
                  <td className="muted">#{shortId(order.id)}</td>
                  <td>
                    <span className="dash-type dash-type--taxi">{order.type}</span>
                  </td>
                  <td>
                    {order.clientPhone} · {formatMoney(order.price?.amount ?? 0, i18n.language)} {t('tariffs.currency')}
                    {order.vehiclePlate ? ` · ${order.vehiclePlate}` : ''}
                  </td>
                  <td>
                    <span className={`dash-badge ${ORDER_BADGE[order.state] || 'dash-badge--inProgress'}`}>
                      <i></i>{order.state}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default Dashboard
