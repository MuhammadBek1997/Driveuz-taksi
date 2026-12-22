import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { matrixField } from '../tariffs/tariffForm'

// Faqat raqam qabul qiladigan maydonlar — boshqa belgilar yozilmaydi.
const SANITIZE = {
  integer: (value) => value.replace(/\D/g, ''),
  percent: (value) => value.replace(/[^\d.]/g, ''),
}

function FieldError({ error }) {
  const { t } = useTranslation()
  if (!error) return null
  return <span className="trf-error" role="alert">{t(error.key, error.params)}</span>
}

function Field({ id, label, error, wide, children }) {
  return (
    <div className={`trf-field${wide ? ' trf-field--wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      <FieldError error={error} />
    </div>
  )
}

function NumberInput({ id, label, value, error, mode = 'integer', suffix, onChange }) {
  return (
    <Field id={id} label={label} error={error}>
      <div className="trf-input-wrap">
        <input
          id={id}
          type="text"
          inputMode={mode === 'percent' ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={value}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange(SANITIZE[mode](event.target.value))}
        />
        {suffix ? <span className="trf-suffix">{suffix}</span> : null}
      </div>
    </Field>
  )
}

export default function TariffForm({ form, errors, zones, onChange, onSubmit, onCancel }) {
  const { t } = useTranslation()
  const [draftDay, setDraftDay] = useState('')
  const currency = t('tariffs.currency')

  function setNight(patch) {
    onChange({ night: { ...form.night, ...patch } })
  }

  function setCell(fromCode, toCode, value) {
    onChange({
      matrix: { ...form.matrix, [fromCode]: { ...form.matrix[fromCode], [toCode]: value } },
    })
  }

  function addHoliday() {
    if (draftDay && !form.holidays.includes(draftDay)) {
      onChange({ holidays: [...form.holidays, draftDay] })
    }
    setDraftDay('')
  }

  function removeHoliday(day) {
    onChange({ holidays: form.holidays.filter((item) => item !== day) })
  }

  return (
    <form className="trf-card trf-form" onSubmit={onSubmit} noValidate>
      <h2 className="trf-card-title">{t('tariffs.newVersion')}</h2>

      <div className="trf-grid">
        <Field id="trf-kind" label={t('tariffs.fields.kind')} error={errors.kind}>
          <select id="trf-kind" value={form.kind} onChange={(event) => onChange({ kind: event.target.value })}>
            <option value="zone_matrix">{t('tariffs.kind.zone_matrix')}</option>
            <option value="per_km">{t('tariffs.kind.per_km')}</option>
          </select>
        </Field>
        <NumberInput id="trf-base" label={t('tariffs.fields.base')} value={form.base} error={errors.base} suffix={currency} onChange={(value) => onChange({ base: value })} />
        <NumberInput id="trf-perkm" label={t('tariffs.fields.perKm')} value={form.perKm} error={errors.perKm} suffix={currency} onChange={(value) => onChange({ perKm: value })} />
        <NumberInput id="trf-permin" label={t('tariffs.fields.perMin')} value={form.perMin} error={errors.perMin} suffix={currency} onChange={(value) => onChange({ perMin: value })} />
        <NumberInput id="trf-minfare" label={t('tariffs.fields.minFare')} value={form.minFare} error={errors.minFare} suffix={currency} onChange={(value) => onChange({ minFare: value })} />
        <NumberInput id="trf-rounding" label={t('tariffs.fields.rounding')} value={form.rounding} error={errors.rounding} suffix={currency} onChange={(value) => onChange({ rounding: value })} />
        <NumberInput id="trf-holiday" label={t('tariffs.fields.holidayPct')} value={form.holidayPct} error={errors.holidayPct} mode="percent" suffix="%" onChange={(value) => onChange({ holidayPct: value })} />
      </div>

      <div className="trf-block">
        <label className="trf-check">
          <input type="checkbox" checked={form.night.enabled} onChange={(event) => setNight({ enabled: event.target.checked })} />
          <span>{t('tariffs.fields.night')}</span>
        </label>
        {form.night.enabled ? (
          <div className="trf-grid">
            <Field id="trf-night-from" label={t('tariffs.fields.nightFrom')} error={errors.nightFrom}>
              <input id="trf-night-from" type="time" value={form.night.from} aria-invalid={Boolean(errors.nightFrom)} onChange={(event) => setNight({ from: event.target.value })} />
            </Field>
            <Field id="trf-night-to" label={t('tariffs.fields.nightTo')} error={errors.nightTo}>
              <input id="trf-night-to" type="time" value={form.night.to} aria-invalid={Boolean(errors.nightTo)} onChange={(event) => setNight({ to: event.target.value })} />
            </Field>
            <NumberInput id="trf-night-pct" label={t('tariffs.fields.nightPct')} value={form.night.pct} error={errors.nightPct} mode="percent" suffix="%" onChange={(value) => setNight({ pct: value })} />
          </div>
        ) : null}
      </div>

      <div className="trf-grid">
        <Field id="trf-holiday-date" label={t('tariffs.fields.holidays')} error={errors.holidays} wide>
          <div className="trf-inline">
            <input id="trf-holiday-date" type="date" value={draftDay} onChange={(event) => setDraftDay(event.target.value)} />
            <button type="button" className="trf-btn" onClick={addHoliday} disabled={!draftDay}>
              {t('tariffs.fields.addHoliday')}
            </button>
          </div>
        </Field>
      </div>
      {form.holidays.length > 0 ? (
        <ul className="trf-chips">
          {form.holidays.map((day) => (
            <li key={day}>
              <span>{day}</span>
              <button type="button" aria-label={`${t('tariffs.fields.removeHoliday')} ${day}`} onClick={() => removeHoliday(day)}>
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {form.kind === 'zone_matrix' ? (
        <div className="trf-block">
          <span className="trf-label">{t('tariffs.fields.matrix')}</span>
          <p className="trf-hint">{t('tariffs.fields.matrixHint')}</p>
          <FieldError error={errors.matrix} />
          {zones.length > 0 ? (
            <div className="trf-matrix-scroll">
              <table className="trf-matrix-table">
                <thead>
                  <tr>
                    <th scope="col">{t('tariffs.fields.matrixFrom')}</th>
                    {zones.map((zone) => (
                      <th scope="col" key={zone.code}>{zone.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {zones.map((from) => (
                    <tr key={from.code}>
                      <th scope="row">{from.name}</th>
                      {zones.map((to) => {
                        const field = matrixField(from.code, to.code)
                        const error = errors[field]
                        return (
                          <td key={to.code}>
                            <input
                              aria-label={`${from.name} → ${to.name}`}
                              inputMode="numeric"
                              autoComplete="off"
                              value={form.matrix[from.code]?.[to.code] ?? ''}
                              aria-invalid={Boolean(error)}
                              title={error ? t(error.key, error.params) : undefined}
                              onChange={(event) => setCell(from.code, to.code, SANITIZE.integer(event.target.value))}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="trf-actions">
        <button type="button" className="trf-btn" onClick={onCancel}>
          {t('tariffs.actions.cancel')}
        </button>
        <button type="submit" className="trf-btn trf-btn--primary">
          {t('tariffs.actions.review')}
        </button>
      </div>
    </form>
  )
}
