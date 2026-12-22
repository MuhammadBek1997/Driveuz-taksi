import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { ensureStepUp, newIdempotencyKey } from '../api/catalog'
import {
  activatePartner,
  addPartnerStaff,
  createPartner,
  createPartnerStore,
  getPartner,
  listPartners,
  removePartnerStaff,
  suspendPartner,
  updatePartner,
} from '../api/partners'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, shortId } from '../utils/format'
import {
  KNOWN_REGIONS,
  getScopedRegionIds,
  isOpsAdmin,
  isUuid,
  regionLabel,
} from '../utils/regions'
import '../styles/Orders.css'

const PARTNER_ROLES = ['partner_onboarding', 'admin']
const PARTNER_TYPES = ['shop', 'pharmacy', 'florist', 'hardware', 'restaurant']
const PARTNER_STATUSES = ['', 'draft', 'active', 'suspended']
const STAFF_ROLES = ['owner', 'manager', 'staff']
const PHONE_RE = /^\+998[0-9]{9}$/
const YANGIYER_POINT = { lat: '40.2753', lon: '68.8249' }

function canManagePartners(me) {
  return Boolean(me?.roles?.some((role) => PARTNER_ROLES.includes(role)))
}

function toE164(raw) {
  const digits = String(raw || '').replace(/\D/g, '')
  if (digits.length === 9) return `+998${digits}`
  if (digits.startsWith('998') && digits.length === 12) return `+${digits}`
  if (String(raw || '').startsWith('+') && PHONE_RE.test(String(raw).trim())) return String(raw).trim()
  return ''
}

function parseCommission(raw) {
  const value = String(raw ?? '').trim()
  if (!value) return null
  const pct = Number(value.replace(',', '.'))
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return undefined
  return Math.round(pct * 100)
}

function statusBadge(status) {
  if (status === 'active') return 'ord-badge--completed'
  if (status === 'suspended') return 'ord-badge--cancelled'
  return 'ord-badge--searching'
}

function emptyCreate(regionId) {
  return { regionId, type: 'shop', name: '', commission: '' }
}

function emptyStore() {
  return {
    name: '',
    address: '',
    businessPhone: '',
    lat: YANGIYER_POINT.lat,
    lon: YANGIYER_POINT.lon,
  }
}

function Partners() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const navigate = useNavigate()
  const { id: routeId } = useParams()
  const allowed = canManagePartners(me)
  const admin = isOpsAdmin(me)

  const regionIds = useMemo(() => {
    const scoped = getScopedRegionIds(me)
    if (scoped.length > 0) return scoped
    if (admin || (me?.regionScope ?? []).includes('*')) return KNOWN_REGIONS.map((item) => item.id)
    return []
  }, [me, admin])

  const [regionPick, setRegionPick] = useState('')
  const regionId = regionIds.includes(regionPick) ? regionPick : (regionIds[0] ?? '')
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [partners, setPartners] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailError, setDetailError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState(() => emptyCreate(''))
  const [editForm, setEditForm] = useState({ type: 'shop', name: '', commission: '' })
  const [storeForm, setStoreForm] = useState(emptyStore)
  const [staffForm, setStaffForm] = useState({ phone: '', role: 'owner' })
  const [totp, setTotp] = useState('')

  const keysRef = useRef({})
  const requestKey = `${regionId}|${statusFilter}|${reloadKey}`
  const loading = Boolean(ready && me && allowed && loadedKey !== requestKey)

  function idempotencyKey(slot) {
    if (!keysRef.current[slot]) keysRef.current[slot] = newIdempotencyKey()
    return keysRef.current[slot]
  }

  function clearIdempotency(slot) {
    delete keysRef.current[slot]
  }

  useEffect(() => {
    if (!ready || !me || !allowed) return undefined
    const controller = new AbortController()
    listPartners({
      regionId: regionId || undefined,
      status: statusFilter || undefined,
      limit: 50,
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return
        setPartners(res.items ?? [])
        setNextCursor(res.nextCursor ?? null)
        setError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(err)
        setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [ready, me, allowed, regionId, statusFilter, requestKey])

  useEffect(() => {
    if (!ready || !me || !allowed || !routeId) return undefined
    const controller = new AbortController()
    getPartner(routeId, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return
        setDetail(res)
        setDetailError(null)
        setEditForm({
          type: res.partner?.type || 'shop',
          name: res.partner?.name || '',
          commission: res.partner?.commissionBp == null ? '' : String(res.partner.commissionBp / 100),
        })
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setDetail(null)
        setDetailError(err)
      })
    return () => controller.abort()
  }, [ready, me, allowed, routeId, reloadKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return partners
    return partners.filter((item) =>
      (item.name || '').toLowerCase().includes(q)
      || (item.type || '').toLowerCase().includes(q)
      || (item.id || '').toLowerCase().includes(q),
    )
  }, [partners, search])

  async function loadMore() {
    if (!nextCursor) return
    setSubmitting(true)
    try {
      const res = await listPartners({
        regionId: regionId || undefined,
        status: statusFilter || undefined,
        cursor: nextCursor,
        limit: 50,
      })
      setPartners((prev) => [...prev, ...(res.items ?? [])])
      setNextCursor(res.nextCursor ?? null)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    const commissionBp = parseCommission(createForm.commission)
    if (!isUuid(createForm.regionId) || !createForm.name.trim() || commissionBp === undefined) {
      setNotice({ tone: 'error', text: t('partners.validation') })
      return
    }
    setSubmitting(true)
    try {
      const created = await createPartner({
        regionId: createForm.regionId,
        type: createForm.type,
        name: createForm.name.trim(),
        commissionBp,
      }, idempotencyKey('create'))
      clearIdempotency('create')
      setCreateOpen(false)
      setNotice({ tone: 'ok', text: t('partners.createdOk') })
      setReloadKey((value) => value + 1)
      navigate(`/store/${created.id}`)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleUpdate(event) {
    event.preventDefault()
    if (!detail?.partner) return
    const commissionBp = parseCommission(editForm.commission)
    if (!editForm.name.trim() || commissionBp === undefined) {
      setNotice({ tone: 'error', text: t('partners.validation') })
      return
    }
    setSubmitting(true)
    try {
      await updatePartner(detail.partner.id, {
        type: editForm.type,
        name: editForm.name.trim(),
        commissionBp,
      })
      setNotice({ tone: 'ok', text: t('partners.updatedOk') })
      setReloadKey((value) => value + 1)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAddStore(event) {
    event.preventDefault()
    if (!detail?.partner) return
    const phone = toE164(storeForm.businessPhone)
    const lat = Number(storeForm.lat)
    const lon = Number(storeForm.lon)
    if (!storeForm.name.trim() || !storeForm.address.trim() || !phone || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      setNotice({ tone: 'error', text: t('partners.storeValidation') })
      return
    }
    setSubmitting(true)
    try {
      await createPartnerStore(detail.partner.id, {
        name: storeForm.name.trim(),
        address: storeForm.address.trim(),
        businessPhone: phone,
        point: { lat, lon },
      }, idempotencyKey(`store:${detail.partner.id}`))
      clearIdempotency(`store:${detail.partner.id}`)
      setStoreForm(emptyStore())
      setNotice({ tone: 'ok', text: t('partners.storeOk') })
      setReloadKey((value) => value + 1)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAddStaff(event) {
    event.preventDefault()
    if (!detail?.partner) return
    const phone = toE164(staffForm.phone)
    if (!phone) {
      setNotice({ tone: 'error', text: t('partners.phoneValidation') })
      return
    }
    setSubmitting(true)
    try {
      await addPartnerStaff(detail.partner.id, {
        phone,
        role: staffForm.role,
        storeIds: null,
      }, idempotencyKey(`staff:${detail.partner.id}:${phone}:${staffForm.role}`))
      clearIdempotency(`staff:${detail.partner.id}:${phone}:${staffForm.role}`)
      setStaffForm({ phone: '', role: staffForm.role })
      setNotice({ tone: 'ok', text: t('partners.staffOk') })
      setReloadKey((value) => value + 1)
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function withStepUp(action) {
    setSubmitting(true)
    try {
      await ensureStepUp(totp.trim())
      await action()
      setTotp('')
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleActivate() {
    if (!detail?.partner) return
    await withStepUp(async () => {
      await activatePartner(detail.partner.id)
      setNotice({ tone: 'ok', text: t('partners.activatedOk') })
      setReloadKey((value) => value + 1)
    })
  }

  async function handleSuspend() {
    if (!detail?.partner) return
    await withStepUp(async () => {
      await suspendPartner(detail.partner.id)
      setNotice({ tone: 'ok', text: t('partners.suspendedOk') })
      setReloadKey((value) => value + 1)
    })
  }

  async function handleRemoveStaff(member) {
    if (!detail?.partner || !member?.id) return
    await withStepUp(async () => {
      await removePartnerStaff(detail.partner.id, member.id)
      setNotice({ tone: 'ok', text: t('partners.staffRemovedOk') })
      setReloadKey((value) => value + 1)
    })
  }

  if (!ready) {
    return <div className="ord-page"><div className="ord-card"><div className="ord-state">{t('tariffs.loading')}</div></div></div>
  }
  if (!allowed) {
    return <div className="ord-page"><div className="ord-card"><div className="ord-state">{t('partners.forbidden')}</div></div></div>
  }

  const partner = routeId && detail?.partner?.id === routeId ? detail.partner : null

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <div className="ord-filters">
          {PARTNER_STATUSES.map((status) => (
            <button
              key={status || 'all'}
              type="button"
              className={`ord-chip ${statusFilter === status ? 'ord-chip--active' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status ? t(`partners.status.${status}`) : t('orders.allStates')}
            </button>
          ))}
        </div>
        <div className="ord-actions">
          {regionIds.length > 0 ? (
            <select
              className="ord-search-input"
              value={regionId}
              onChange={(event) => setRegionPick(event.target.value)}
            >
              {regionIds.map((id) => (
                <option key={id} value={id}>{regionLabel(id, i18n.language)}</option>
              ))}
            </select>
          ) : null}
          <input
            type="search"
            className="ord-search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('partners.searchPlaceholder')}
          />
          <button type="button" className="ord-btn" onClick={() => setReloadKey((value) => value + 1)} disabled={loading}>
            {loading ? t('tariffs.loading') : t('map.refresh')}
          </button>
          <button
            type="button"
            className="ord-btn ord-btn--primary"
            onClick={() => {
              setCreateForm(emptyCreate(regionId))
              setCreateOpen(true)
            }}
          >
            {t('partners.add')}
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
          <button type="button" className="ord-btn" onClick={() => setReloadKey((value) => value + 1)}>{t('tariffs.retry')}</button>
        </div>
      ) : null}

      <div className="ord-card">
        {loading && filtered.length === 0 ? (
          <div className="ord-state">{t('tariffs.loading')}</div>
        ) : filtered.length === 0 ? (
          <div className="ord-state">{t('partners.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>{t('partners.colName')}</th>
                  <th>{t('partners.colType')}</th>
                  <th>{t('partners.colStatus')}</th>
                  <th>{t('partners.colCommission')}</th>
                  <th>{t('partners.colCreated')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button
                        type="button"
                        className="ord-btn"
                        onClick={() => navigate(`/store/${item.id}`)}
                      >
                        {item.name}
                      </button>
                      <div className="ord-sub ord-mono">#{shortId(item.id)}</div>
                    </td>
                    <td>{t(`partners.types.${item.type}`)}</td>
                    <td>
                      <span className={`ord-badge ${statusBadge(item.status)}`}>
                        {t(`partners.status.${item.status}`)}
                      </span>
                    </td>
                    <td>{item.commissionBp == null ? t('partners.defaultCommission') : `${item.commissionBp / 100}%`}</td>
                    <td>{formatDateTime(item.createdAt, i18n.language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {nextCursor ? (
          <div className="ord-state">
            <button type="button" className="ord-btn" onClick={() => void loadMore()} disabled={submitting}>
              {t('partners.loadMore')}
            </button>
          </div>
        ) : null}
      </div>

      {routeId ? (
        <div className="ord-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {detailError ? (
            <div className="ord-notice ord-notice--error" role="alert">{describeApiError(detailError, t)}</div>
          ) : !partner ? (
            <div className="ord-state">{t('tariffs.loading')}</div>
          ) : (
            <>
              <div className="ord-toolbar" style={{ padding: 0, border: 'none' }}>
                <div>
                  <strong>{partner.name}</strong>
                  <div className="ord-sub">
                    {t(`partners.types.${partner.type}`)} · {t(`partners.status.${partner.status}`)}
                  </div>
                </div>
                <div className="ord-actions">
                  <button type="button" className="ord-btn" onClick={() => navigate('/store')}>{t('partners.back')}</button>
                  {partner.status === 'active' ? (
                    <button type="button" className="ord-btn ord-btn--danger" onClick={() => void handleSuspend()} disabled={submitting}>
                      {t('partners.suspend')}
                    </button>
                  ) : (
                    <button type="button" className="ord-btn ord-btn--primary" onClick={() => void handleActivate()} disabled={submitting}>
                      {t('partners.activate')}
                    </button>
                  )}
                </div>
              </div>

              <label className="ord-field">
                <span>{t('staff.totp')}</span>
                <input
                  inputMode="numeric"
                  maxLength={6}
                  value={totp}
                  onChange={(event) => setTotp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                />
              </label>
              <p className="ord-sub">{t('partners.stepUpHint')}</p>

              <form onSubmit={handleUpdate} className="ord-page">
                <strong>{t('partners.editTitle')}</strong>
                <label className="ord-field">
                  <span>{t('partners.colName')}</span>
                  <input value={editForm.name} onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))} />
                </label>
                <label className="ord-field">
                  <span>{t('partners.colType')}</span>
                  <select
                    value={editForm.type}
                    onChange={(event) => setEditForm((prev) => ({ ...prev, type: event.target.value }))}
                    style={{ height: 38, border: '1px solid #d1d5db', borderRadius: 10, padding: '0 10px' }}
                  >
                    {PARTNER_TYPES.map((type) => (
                      <option key={type} value={type}>{t(`partners.types.${type}`)}</option>
                    ))}
                  </select>
                </label>
                <label className="ord-field">
                  <span>{t('partners.commissionHint')}</span>
                  <input value={editForm.commission} onChange={(event) => setEditForm((prev) => ({ ...prev, commission: event.target.value }))} />
                </label>
                <button type="submit" className="ord-btn ord-btn--primary" disabled={submitting}>{t('partners.save')}</button>
              </form>

              <div>
                <strong>{t('partners.storesTitle')}</strong>
                {(detail.stores || []).length === 0 ? (
                  <p className="ord-sub">{t('partners.noStores')}</p>
                ) : (
                  <ul>
                    {(detail.stores || []).map((store) => (
                      <li key={store.id}>
                        {store.name} · {store.address} · {store.businessPhone}
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={handleAddStore} className="ord-page">
                  <label className="ord-field">
                    <span>{t('partners.storeName')}</span>
                    <input value={storeForm.name} onChange={(event) => setStoreForm((prev) => ({ ...prev, name: event.target.value }))} />
                  </label>
                  <label className="ord-field">
                    <span>{t('partners.storeAddress')}</span>
                    <input value={storeForm.address} onChange={(event) => setStoreForm((prev) => ({ ...prev, address: event.target.value }))} />
                  </label>
                  <label className="ord-field">
                    <span>{t('partners.storePhone')}</span>
                    <input value={storeForm.businessPhone} onChange={(event) => setStoreForm((prev) => ({ ...prev, businessPhone: event.target.value }))} placeholder="+998712000101" />
                  </label>
                  <div className="ord-inline">
                    <input value={storeForm.lat} onChange={(event) => setStoreForm((prev) => ({ ...prev, lat: event.target.value }))} aria-label={t('partners.lat')} />
                    <input value={storeForm.lon} onChange={(event) => setStoreForm((prev) => ({ ...prev, lon: event.target.value }))} aria-label={t('partners.lon')} />
                  </div>
                  <button type="submit" className="ord-btn" disabled={submitting}>{t('partners.addStore')}</button>
                </form>
              </div>

              <div>
                <strong>{t('partners.staffTitle')}</strong>
                {(detail.staff || []).length === 0 ? (
                  <p className="ord-sub">{t('partners.noStaff')}</p>
                ) : (
                  <div className="ord-table-wrap">
                    <table className="ord-table">
                      <thead>
                        <tr>
                          <th>{t('partners.colPhone')}</th>
                          <th>{t('partners.colRole')}</th>
                          <th>{t('partners.colStatus')}</th>
                          <th>{t('orders.colActions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(detail.staff || []).map((member) => (
                          <tr key={member.id}>
                            <td>{member.phoneMasked}</td>
                            <td>{t(`partners.roles.${member.role}`)}</td>
                            <td>{member.status}</td>
                            <td>
                              {member.status === 'active' ? (
                                <button type="button" className="ord-btn ord-btn--danger" onClick={() => void handleRemoveStaff(member)} disabled={submitting}>
                                  {t('partners.removeStaff')}
                                </button>
                              ) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <form onSubmit={handleAddStaff} className="ord-inline">
                  <input
                    value={staffForm.phone}
                    onChange={(event) => setStaffForm((prev) => ({ ...prev, phone: event.target.value }))}
                    placeholder="+998901234567"
                  />
                  <select value={staffForm.role} onChange={(event) => setStaffForm((prev) => ({ ...prev, role: event.target.value }))}>
                    {STAFF_ROLES.map((role) => (
                      <option key={role} value={role}>{t(`partners.roles.${role}`)}</option>
                    ))}
                  </select>
                  <button type="submit" className="ord-btn" disabled={submitting}>{t('partners.addStaff')}</button>
                </form>
              </div>
            </>
          )}
        </div>
      ) : null}

      {createOpen ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setCreateOpen(false)}>
          <form className="ord-modal ord-modal--wide" onClick={(event) => event.stopPropagation()} onSubmit={handleCreate}>
            <h3>{t('partners.addTitle')}</h3>
            <label className="ord-field">
              <span>{t('map.region')}</span>
              <select
                value={createForm.regionId}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, regionId: event.target.value }))}
              >
                {regionIds.map((id) => (
                  <option key={id} value={id}>{regionLabel(id, i18n.language)}</option>
                ))}
              </select>
            </label>
            <label className="ord-field">
              <span>{t('partners.colType')}</span>
              <select value={createForm.type} onChange={(event) => setCreateForm((prev) => ({ ...prev, type: event.target.value }))}>
                {PARTNER_TYPES.map((type) => (
                  <option key={type} value={type}>{t(`partners.types.${type}`)}</option>
                ))}
              </select>
            </label>
            <label className="ord-field">
              <span>{t('partners.colName')}</span>
              <input value={createForm.name} onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))} required />
            </label>
            <label className="ord-field">
              <span>{t('partners.commissionHint')}</span>
              <input value={createForm.commission} onChange={(event) => setCreateForm((prev) => ({ ...prev, commission: event.target.value }))} />
            </label>
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setCreateOpen(false)} disabled={submitting}>{t('tariffs.actions.cancel')}</button>
              <button type="submit" className="ord-btn ord-btn--primary" disabled={submitting}>{t('partners.create')}</button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}

export default Partners
