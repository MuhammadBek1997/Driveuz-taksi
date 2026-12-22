import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../api/auth'
import {
  createTariff,
  ensureStepUp,
  listRideClasses,
  listServiceTypes,
  listTariffs,
  listZones,
  newIdempotencyKey,
  updateTariff,
} from '../api/catalog'
import { ApiError } from '../api/client'
import TariffConfirm from '../components/TariffConfirm'
import TariffForm from '../components/TariffForm'
import TariffView from '../components/TariffView'
import { emptyForm, formFromVersion, toTariffBody, validateForm } from '../tariffs/tariffForm'
import { describeApiError } from '../utils/apiErrors'
import {
  KNOWN_REGIONS,
  getAdminPickedRegionId,
  getScopedRegionIds,
  isOpsAdmin,
  isUuid,
  regionLabel,
  setAdminPickedRegionId,
} from '../utils/regions'
import { shortId } from '../utils/format'
import '../styles/Tariffs.css'

// Tarifni faqat shu rollar o‘zgartira oladi (backend ham tekshiradi).
const MANAGER_ROLES = ['tariff_admin', 'admin']

function Tariffs() {
  const { t, i18n } = useTranslation()
  const { me, ready } = useAuth()
  const [regionPick, setRegionPick] = useState(() => getAdminPickedRegionId())
  const [customRegion, setCustomRegion] = useState('')
  const [extraRegionIds, setExtraRegionIds] = useState(() => {
    const saved = getAdminPickedRegionId()
    return saved ? [saved] : []
  })
  const [serviceTypePick, setServiceTypePick] = useState('')
  const [rideClassPick, setRideClassPick] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(() => emptyForm([]))
  const [formErrors, setFormErrors] = useState({})
  const [pendingBody, setPendingBody] = useState(null)
  const [notice, setNotice] = useState(null)
  const idempotencyKey = useRef('')

  const canManage = Boolean(me?.roles?.some((role) => MANAGER_ROLES.includes(role)))
  const admin = isOpsAdmin(me)
  const scopedIds = useMemo(() => getScopedRegionIds(me), [me])
  // Admin + bo‘sh scope: mahalliy tanlov / known region. Boshqalar — faqat regionScope.
  const adminOverride = admin && scopedIds.length === 0
  const selectableIds = useMemo(() => {
    if (!adminOverride) return scopedIds
    const ids = [...KNOWN_REGIONS.map((item) => item.id)]
    for (const id of extraRegionIds) {
      if (id && !ids.includes(id)) ids.push(id)
    }
    return ids
  }, [adminOverride, scopedIds, extraRegionIds])

  const regionId = useMemo(() => {
    if (selectableIds.includes(regionPick)) return regionPick
    return selectableIds[0] ?? ''
  }, [selectableIds, regionPick])

  const requestKey = `${regionId}|${reloadKey}`

  useEffect(() => {
    if (!canManage || !regionId) return undefined
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      listServiceTypes(regionId, { signal }),
      listZones(regionId, { signal }),
      listTariffs(regionId, { signal }),
      listRideClasses(regionId, { signal }).catch(() => ({ items: [] })),
    ])
      .then(([serviceTypes, zones, tariffs, rideClasses]) => {
        if (!signal.aborted) {
          setLoaded({
            key: requestKey,
            serviceTypes: serviceTypes.items,
            zones: zones.items,
            tariffs: tariffs.items,
            rideClasses: rideClasses.items ?? [],
          })
        }
      })
      .catch((error) => {
        if (!signal.aborted) setLoaded({ key: requestKey, error })
      })
    return () => controller.abort()
  }, [canManage, regionId, requestKey])

  const snapshot = loaded?.key === requestKey ? loaded : null
  const loading = Boolean(canManage && regionId && !snapshot)
  const loadError = snapshot?.error ?? null
  const hasData = Boolean(snapshot && !snapshot.error)
  const zones = hasData ? snapshot.zones : []
  const serviceTypes = hasData ? snapshot.serviceTypes : []
  const rideClasses = hasData ? (snapshot.rideClasses ?? []) : []
  const serviceType = serviceTypes.find((item) => item.id === serviceTypePick)
    ?? serviceTypes.find((item) => item.code === 'taxi')
    ?? serviceTypes[0]
    ?? null
  const rideClassesForType = serviceType
    ? rideClasses.filter((item) => item.serviceTypeId === serviceType.id || !item.serviceTypeId)
    : rideClasses
  const rideClass = rideClassesForType.find((item) => item.id === rideClassPick)
    ?? rideClassesForType.find((item) => item.enabled !== false)
    ?? rideClassesForType[0]
    ?? null
  const versions = hasData && serviceType
    ? snapshot.tariffs.filter((item) => {
        if (item.serviceTypeId !== serviceType.id) return false
        if (!rideClass) return true
        return !item.rideClassId || item.rideClassId === rideClass.id
      })
    : []
  const activeVersion = versions.find((item) => item.validTo === null) ?? null
  const history = versions.filter((item) => item.validTo !== null)

  function closeForm() {
    setFormOpen(false)
    setFormErrors({})
    setPendingBody(null)
  }

  function pickRegion(id) {
    setRegionPick(id)
    if (adminOverride) {
      setAdminPickedRegionId(id)
      setExtraRegionIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
    }
    closeForm()
  }

  function applyCustomRegion(event) {
    event.preventDefault()
    const id = customRegion.trim()
    if (!isUuid(id)) {
      setNotice({ tone: 'error', text: t('tariffs.invalidRegion') })
      return
    }
    setCustomRegion('')
    pickRegion(id)
    setNotice({ tone: 'ok', text: t('tariffs.regionApplied') })
  }

  function openForm() {
    setForm(formFromVersion(activeVersion, zones))
    setFormErrors({})
    setNotice(null)
    idempotencyKey.current = newIdempotencyKey()
    setFormOpen(true)
  }

  function updateForm(patch) {
    setForm((prev) => ({ ...prev, ...patch }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const errors = validateForm(form, zones)
    setFormErrors(errors)
    if (Object.keys(errors).length > 0) return
    setPendingBody(toTariffBody(form, zones))
  }

  // Step-up (TOTP) → yozish. Retry’da bir xil Idempotency-Key ishlatiladi.
  async function confirmSave(totp) {
    await ensureStepUp(totp)
    try {
      if (activeVersion) {
        await updateTariff(activeVersion.id, pendingBody)
      } else {
        const body = { ...pendingBody, serviceTypeId: serviceType.id }
        if (rideClass?.id) body.rideClassId = rideClass.id
        await createTariff(body, idempotencyKey.current)
      }
    } catch (error) {
      // Boshqa joyda o‘zgargan versiya: ro‘yxatni yangilab, qayta tekshirishga yuboramiz.
      if (error instanceof ApiError && error.code === 'CONFIG_CONFLICT') {
        closeForm()
        setNotice({ tone: 'error', text: t('tariffs.errors.conflict') })
        setReloadKey((value) => value + 1)
        return
      }
      throw error
    }
    idempotencyKey.current = newIdempotencyKey()
    closeForm()
    setNotice({ tone: 'ok', text: t('tariffs.saved') })
    setReloadKey((value) => value + 1)
  }

  if (!ready) {
    return <div className="trf"><div className="trf-card trf-state">{t('tariffs.loading')}</div></div>
  }
  if (!canManage) {
    return <div className="trf"><div className="trf-card trf-state">{t('tariffs.forbidden')}</div></div>
  }
  if (!adminOverride && selectableIds.length === 0) {
    return <div className="trf"><div className="trf-card trf-state">{t('tariffs.noRegion')}</div></div>
  }

  return (
    <div className="trf">
      <div>
        <h1 className="trf-title">{t('tariffs.title')}</h1>
        <p className="trf-subtitle">{t('tariffs.subtitle')}</p>
      </div>

      {adminOverride ? (
        <div className="trf-card trf-admin-region" role="note">
          <strong>{t('tariffs.adminRegionTitle')}</strong>
          <p>{t('tariffs.adminRegionHint')}</p>
          <form className="trf-admin-region-row" onSubmit={applyCustomRegion}>
            <input
              type="text"
              value={customRegion}
              onChange={(event) => setCustomRegion(event.target.value)}
              placeholder={t('tariffs.regionUuidPlaceholder')}
              aria-label={t('tariffs.regionUuidPlaceholder')}
              spellCheck={false}
            />
            <button type="submit" className="trf-btn trf-btn--primary">{t('tariffs.applyRegion')}</button>
          </form>
        </div>
      ) : null}

      <div className="trf-toolbar">
        <label className="trf-select">
          <span>{t('tariffs.region')}</span>
          <select
            value={regionId}
            onChange={(event) => pickRegion(event.target.value)}
            disabled={selectableIds.length === 0}
          >
            {selectableIds.length === 0 ? (
              <option value="">{t('tariffs.noRegion')}</option>
            ) : null}
            {selectableIds.map((id) => (
              <option key={id} value={id}>
                {adminOverride ? regionLabel(id, i18n.language) : shortId(id)}
              </option>
            ))}
          </select>
        </label>
        <label className="trf-select">
          <span>{t('tariffs.rideClass')}</span>
          <select
            value={rideClass?.id ?? ''}
            disabled={!hasData || rideClassesForType.length === 0}
            onChange={(event) => {
              setRideClassPick(event.target.value)
              closeForm()
            }}
          >
            {rideClassesForType.length === 0 ? (
              <option value="">{t('tariffs.noRideClass')}</option>
            ) : null}
            {rideClassesForType.map((item) => {
              const name = item.name?.[i18n.language] || item.name?.uz || item.code || item.id
              return (
                <option key={item.id} value={item.id}>
                  {item.enabled === false ? `${name} (${t('tariffs.disabled')})` : name}
                </option>
              )
            })}
          </select>
        </label>
        <label className="trf-select">
          <span>{t('tariffs.serviceType')}</span>
          <select
            value={serviceType?.id ?? ''}
            disabled={!hasData || serviceTypes.length === 0}
            onChange={(event) => { setServiceTypePick(event.target.value); closeForm() }}
          >
            {serviceTypes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.enabled ? item.name : `${item.name} (${t('tariffs.disabled')})`}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="trf-btn trf-btn--primary"
          onClick={openForm}
          disabled={!hasData || !serviceType || formOpen}
        >
          {t('tariffs.newVersion')}
        </button>
      </div>

      {notice ? <div className={`trf-notice trf-notice--${notice.tone}`} role="status">{notice.text}</div> : null}

      {!regionId ? (
        <div className="trf-card trf-state">{t('tariffs.pickRegionFirst')}</div>
      ) : null}

      {loading ? <div className="trf-card trf-state">{t('tariffs.loading')}</div> : null}

      {loadError ? (
        <div className="trf-card trf-state trf-state--error">
          <strong>{t('tariffs.loadError')}</strong>
          <span>{describeApiError(loadError, t)}</span>
          <button type="button" className="trf-btn" onClick={() => setReloadKey((value) => value + 1)}>
            {t('tariffs.retry')}
          </button>
        </div>
      ) : null}

      {hasData && !serviceType ? <div className="trf-card trf-state">{t('tariffs.noServiceTypes')}</div> : null}

      {hasData && serviceType ? (
        <>
          {formOpen ? (
            <TariffForm
              form={form}
              errors={formErrors}
              zones={zones}
              onChange={updateForm}
              onSubmit={handleSubmit}
              onCancel={closeForm}
            />
          ) : null}
          <TariffView current={activeVersion} history={history} zones={zones} lang={i18n.language} />
        </>
      ) : null}

      {pendingBody ? (
        <TariffConfirm
          form={form}
          isNew={!activeVersion}
          onConfirm={confirmSave}
          onClose={() => setPendingBody(null)}
        />
      ) : null}
    </div>
  )
}

export default Tariffs
