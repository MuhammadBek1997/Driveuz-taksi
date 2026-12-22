import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import { ensureStepUp } from '../api/catalog'
import { ApiError } from '../api/client'
import {
  activateOpsUser,
  createOpsUser,
  deactivateOpsUser,
  listOpsUsers,
  resetOpsUserCredentials,
  updateOpsUserAccess,
} from '../api/users'
import { describeApiError } from '../utils/apiErrors'
import { formatDateTime, shortId } from '../utils/format'
import { KNOWN_REGIONS, isOpsAdmin, isUuid } from '../utils/regions'
import '../styles/Orders.css'

const OPS_ROLES = [
  'operator',
  'supervisor',
  'driver_verifier',
  'tariff_admin',
  'finance',
  'partner_onboarding',
  'admin',
]

const ACTIVE_FILTERS = [
  { key: 'all', value: undefined },
  { key: 'active', value: true },
  { key: 'inactive', value: false },
]

function emptyCreateForm() {
  return {
    email: '',
    roles: ['operator'],
    regionScope: KNOWN_REGIONS[0] ? [KNOWN_REGIONS[0].id] : [],
    regionDraft: '',
    totp: '',
  }
}

function toggleInList(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

function Staff() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const admin = isOpsAdmin(me)

  const [activeFilter, setActiveFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [users, setUsers] = useState([])
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState(emptyCreateForm)
  const [accessUser, setAccessUser] = useState(null)
  const [accessRoles, setAccessRoles] = useState([])
  const [accessRegions, setAccessRegions] = useState([])
  const [accessRegionDraft, setAccessRegionDraft] = useState('')
  const [accessTotp, setAccessTotp] = useState('')
  const [credentials, setCredentials] = useState(null)

  const activeValue = ACTIVE_FILTERS.find((item) => item.key === activeFilter)?.value
  const requestKey = `${activeFilter}|${reloadKey}`
  const loading = Boolean(ready && me && admin && loadedKey !== requestKey)

  useEffect(() => {
    if (!ready || !me || !admin) return undefined
    const controller = new AbortController()
    listOpsUsers({ active: activeValue, limit: 50, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return
        setUsers(res.items ?? [])
        setError(null)
        setLoadedKey(requestKey)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(err)
        setLoadedKey(requestKey)
      })
    return () => controller.abort()
  }, [ready, me, admin, activeValue, requestKey])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter((user) =>
      (user.email || '').toLowerCase().includes(q)
      || (user.id || '').toLowerCase().includes(q)
      || (user.roles || []).join(' ').toLowerCase().includes(q),
    )
  }, [users, search])

  function pushRegion(setter, draft, clearDraft) {
    const id = draft.trim()
    if (!isUuid(id)) {
      setNotice({ tone: 'error', text: t('staff.invalidRegion') })
      return
    }
    setter((prev) => (prev.includes(id) ? prev : [...prev, id]))
    clearDraft()
  }

  async function withStepUp(totp, action) {
    setSubmitting(true)
    try {
      await ensureStepUp(totp)
      return await action()
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, t) })
      throw err
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    if (!createForm.email.trim() || createForm.roles.length === 0 || createForm.regionScope.length === 0) {
      setNotice({ tone: 'error', text: t('staff.createValidation') })
      return
    }
    try {
      const res = await withStepUp(createForm.totp, () => createOpsUser({
        email: createForm.email.trim().toLowerCase(),
        roles: createForm.roles,
        regionScope: createForm.regionScope,
      }))
      setCreateOpen(false)
      setCreateForm(emptyCreateForm())
      setCredentials(res)
      setNotice({ tone: 'ok', text: t('staff.createdOk') })
      setReloadKey((value) => value + 1)
    } catch {
      // notice already set
    }
  }

  function openAccess(user) {
    setAccessUser(user)
    setAccessRoles([...(user.roles || [])])
    setAccessRegions([...(user.regionScope || [])])
    setAccessRegionDraft('')
    setAccessTotp('')
  }

  async function handleAccess(event) {
    event.preventDefault()
    if (!accessUser || accessRoles.length === 0 || accessRegions.length === 0) {
      setNotice({ tone: 'error', text: t('staff.createValidation') })
      return
    }
    try {
      await withStepUp(accessTotp, () => updateOpsUserAccess(accessUser.id, {
        roles: accessRoles,
        regionScope: accessRegions,
      }))
      setAccessUser(null)
      setNotice({ tone: 'ok', text: t('staff.accessUpdated') })
      setReloadKey((value) => value + 1)
    } catch {
      // notice already set
    }
  }

  async function handleToggleActive(user) {
    const totp = window.prompt(t('staff.totpPrompt'))
    if (totp === null) return
    try {
      await withStepUp(totp.trim(), () => (
        user.active ? deactivateOpsUser(user.id) : activateOpsUser(user.id)
      ))
      setNotice({ tone: 'ok', text: user.active ? t('staff.deactivatedOk') : t('staff.activatedOk') })
      setReloadKey((value) => value + 1)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ADMIN_LOCKOUT') {
        setNotice({ tone: 'error', text: t('staff.adminLockout') })
      }
    }
  }

  async function handleReset(user) {
    const totp = window.prompt(t('staff.totpPrompt'))
    if (totp === null) return
    try {
      const res = await withStepUp(totp.trim(), () => resetOpsUserCredentials(user.id))
      setCredentials(res)
      setNotice({ tone: 'ok', text: t('staff.resetOk') })
    } catch {
      // notice already set
    }
  }

  if (!ready) {
    return <div className="ord-page"><div className="ord-card"><div className="ord-state">{t('tariffs.loading')}</div></div></div>
  }

  if (!admin) {
    return <div className="ord-page"><div className="ord-card"><div className="ord-state">{t('staff.forbidden')}</div></div></div>
  }

  return (
    <div className="ord-page">
      <div className="ord-toolbar">
        <div className="ord-filters">
          {ACTIVE_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`ord-chip ${activeFilter === item.key ? 'ord-chip--active' : ''}`}
              onClick={() => setActiveFilter(item.key)}
            >
              {t(`staff.filters.${item.key}`)}
            </button>
          ))}
        </div>
        <div className="ord-actions">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('staff.searchPlaceholder')}
            className="ord-search-input"
          />
          <button type="button" className="ord-btn" onClick={() => setReloadKey((value) => value + 1)} disabled={loading}>
            {loading ? t('tariffs.loading') : t('map.refresh')}
          </button>
          <button
            type="button"
            className="ord-btn ord-btn--primary"
            onClick={() => { setCreateForm(emptyCreateForm()); setCreateOpen(true) }}
          >
            {t('staff.add')}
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
          <div className="ord-state">{t('staff.empty')}</div>
        ) : (
          <div className="ord-table-wrap">
            <table className="ord-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{t('staff.colEmail')}</th>
                  <th>{t('staff.colRoles')}</th>
                  <th>{t('staff.colRegions')}</th>
                  <th>{t('staff.colStatus')}</th>
                  <th>{t('staff.colLastLogin')}</th>
                  <th>{t('orders.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id}>
                    <td className="ord-mono">#{shortId(user.id)}</td>
                    <td>
                      <strong>{user.email}</strong>
                      {user.lockedUntil ? (
                        <div className="ord-sub">{t('staff.lockedUntil', { time: formatDateTime(user.lockedUntil, i18n.language) })}</div>
                      ) : null}
                    </td>
                    <td>
                      <div className="ord-tags">
                        {(user.roles || []).map((role) => (
                          <span key={role} className="ord-badge">{t(`staff.roles.${role}`)}</span>
                        ))}
                      </div>
                    </td>
                    <td className="ord-mono">
                      {(user.regionScope || []).length === 0
                        ? '—'
                        : (user.regionScope || []).map((id) => shortId(id)).join(', ')}
                    </td>
                    <td>
                      <span className={`ord-badge ${user.active ? 'ord-badge--completed' : 'ord-badge--cancelled'}`}>
                        {user.active ? t('staff.statusActive') : t('staff.statusInactive')}
                      </span>
                    </td>
                    <td>{user.lastLoginAt ? formatDateTime(user.lastLoginAt, i18n.language) : '—'}</td>
                    <td>
                      <div className="ord-actions">
                        <button type="button" className="ord-btn" onClick={() => openAccess(user)} disabled={submitting}>
                          {t('staff.editAccess')}
                        </button>
                        <button type="button" className="ord-btn" onClick={() => handleReset(user)} disabled={submitting}>
                          {t('staff.resetCreds')}
                        </button>
                        <button
                          type="button"
                          className={`ord-btn ${user.active ? 'ord-btn--danger' : ''}`}
                          onClick={() => handleToggleActive(user)}
                          disabled={submitting}
                        >
                          {user.active ? t('staff.deactivate') : t('staff.activate')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setCreateOpen(false)}>
          <form className="ord-modal ord-modal--wide" onClick={(event) => event.stopPropagation()} onSubmit={handleCreate}>
            <h3>{t('staff.addTitle')}</h3>
            <label className="ord-field">
              <span>{t('staff.email')}</span>
              <input
                type="email"
                required
                value={createForm.email}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, email: event.target.value }))}
                placeholder="operator@driveuz.uz"
              />
            </label>
            <fieldset className="ord-fieldset">
              <legend>{t('staff.roles')}</legend>
              <div className="ord-check-grid">
                {OPS_ROLES.map((role) => (
                  <label key={role} className="ord-check">
                    <input
                      type="checkbox"
                      checked={createForm.roles.includes(role)}
                      onChange={() => setCreateForm((prev) => ({ ...prev, roles: toggleInList(prev.roles, role) }))}
                    />
                    <span>{t(`staff.roles.${role}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="ord-fieldset">
              <legend>{t('staff.regions')}</legend>
              <div className="ord-tags">
                {createForm.regionScope.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="ord-badge"
                    onClick={() => setCreateForm((prev) => ({
                      ...prev,
                      regionScope: prev.regionScope.filter((item) => item !== id),
                    }))}
                  >
                    {shortId(id)} ×
                  </button>
                ))}
              </div>
              <div className="ord-inline">
                <select
                  value=""
                  onChange={(event) => {
                    const id = event.target.value
                    if (!id) return
                    setCreateForm((prev) => ({
                      ...prev,
                      regionScope: prev.regionScope.includes(id) ? prev.regionScope : [...prev.regionScope, id],
                    }))
                  }}
                >
                  <option value="">{t('staff.pickKnownRegion')}</option>
                  {KNOWN_REGIONS.map((region) => (
                    <option key={region.id} value={region.id}>{region.name[i18n.language] || region.name.uz}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={createForm.regionDraft}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, regionDraft: event.target.value }))}
                  placeholder={t('staff.regionUuidPlaceholder')}
                />
                <button
                  type="button"
                  className="ord-btn"
                  onClick={() => pushRegion(
                    (updater) => setCreateForm((prev) => ({ ...prev, regionScope: updater(prev.regionScope) })),
                    createForm.regionDraft,
                    () => setCreateForm((prev) => ({ ...prev, regionDraft: '' })),
                  )}
                >
                  {t('staff.addRegion')}
                </button>
              </div>
            </fieldset>
            <label className="ord-field">
              <span>{t('staff.totp')}</span>
              <input
                inputMode="numeric"
                maxLength={6}
                value={createForm.totp}
                onChange={(event) => setCreateForm((prev) => ({
                  ...prev,
                  totp: event.target.value.replace(/\D/g, '').slice(0, 6),
                }))}
                placeholder="123456"
              />
            </label>
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setCreateOpen(false)} disabled={submitting}>
                {t('tariffs.actions.cancel')}
              </button>
              <button type="submit" className="ord-btn ord-btn--primary" disabled={submitting}>
                {t('staff.create')}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {accessUser ? (
        <div className="ord-modal-backdrop" onClick={() => !submitting && setAccessUser(null)}>
          <form className="ord-modal ord-modal--wide" onClick={(event) => event.stopPropagation()} onSubmit={handleAccess}>
            <h3>{t('staff.accessTitle')}: {accessUser.email}</h3>
            <fieldset className="ord-fieldset">
              <legend>{t('staff.roles')}</legend>
              <div className="ord-check-grid">
                {OPS_ROLES.map((role) => (
                  <label key={role} className="ord-check">
                    <input
                      type="checkbox"
                      checked={accessRoles.includes(role)}
                      onChange={() => setAccessRoles((prev) => toggleInList(prev, role))}
                    />
                    <span>{t(`staff.roles.${role}`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="ord-fieldset">
              <legend>{t('staff.regions')}</legend>
              <div className="ord-tags">
                {accessRegions.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="ord-badge"
                    onClick={() => setAccessRegions((prev) => prev.filter((item) => item !== id))}
                  >
                    {shortId(id)} ×
                  </button>
                ))}
              </div>
              <div className="ord-inline">
                <select
                  value=""
                  onChange={(event) => {
                    const id = event.target.value
                    if (!id) return
                    setAccessRegions((prev) => (prev.includes(id) ? prev : [...prev, id]))
                  }}
                >
                  <option value="">{t('staff.pickKnownRegion')}</option>
                  {KNOWN_REGIONS.map((region) => (
                    <option key={region.id} value={region.id}>{region.name[i18n.language] || region.name.uz}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={accessRegionDraft}
                  onChange={(event) => setAccessRegionDraft(event.target.value)}
                  placeholder={t('staff.regionUuidPlaceholder')}
                />
                <button
                  type="button"
                  className="ord-btn"
                  onClick={() => pushRegion(setAccessRegions, accessRegionDraft, () => setAccessRegionDraft(''))}
                >
                  {t('staff.addRegion')}
                </button>
              </div>
            </fieldset>
            <label className="ord-field">
              <span>{t('staff.totp')}</span>
              <input
                inputMode="numeric"
                maxLength={6}
                value={accessTotp}
                onChange={(event) => setAccessTotp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
              />
            </label>
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn" onClick={() => setAccessUser(null)} disabled={submitting}>
                {t('tariffs.actions.cancel')}
              </button>
              <button type="submit" className="ord-btn ord-btn--primary" disabled={submitting}>
                {t('staff.saveAccess')}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {credentials ? (
        <div className="ord-modal-backdrop" onClick={() => setCredentials(null)}>
          <div className="ord-modal ord-modal--wide" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{t('staff.credentialsTitle')}</h3>
            <p className="ord-sub">{t('staff.credentialsHint')}</p>
            <label className="ord-field">
              <span>{t('staff.email')}</span>
              <input readOnly value={credentials.user?.email || ''} />
            </label>
            <label className="ord-field">
              <span>{t('staff.temporaryPassword')}</span>
              <input readOnly value={credentials.temporaryPassword || ''} />
            </label>
            <label className="ord-field">
              <span>{t('staff.totpUri')}</span>
              <textarea readOnly rows={3} value={credentials.totpUri || ''} />
            </label>
            <div className="ord-modal-actions">
              <button type="button" className="ord-btn ord-btn--primary" onClick={() => setCredentials(null)}>
                {t('staff.credentialsDone')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default Staff
