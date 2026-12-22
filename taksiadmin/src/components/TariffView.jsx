import { useTranslation } from 'react-i18next'
import { bpToPercent, formatDateTime, formatMoney } from '../utils/format'

function Fact({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function MatrixTable({ matrix, zones }) {
  return (
    <div className="trf-matrix-scroll">
      <table className="trf-table trf-matrix-readonly">
        <thead>
          <tr>
            <th scope="col" />
            {zones.map((zone) => (
              <th scope="col" key={zone.code}>{zone.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {zones.map((from) => (
            <tr key={from.code}>
              <th scope="row">{from.name}</th>
              {zones.map((to) => (
                <td key={to.code}>{formatMoney(matrix[from.code]?.[to.code] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Joriy tarif (faqat o‘qish) va yopilgan versiyalar tarixi.
export default function TariffView({ current, history, zones, lang }) {
  const { t } = useTranslation()
  const money = (value) => `${formatMoney(value)} ${t('tariffs.currency')}`

  return (
    <>
      <section className="trf-card">
        <div className="trf-card-head">
          <h2 className="trf-card-title">{t('tariffs.current')}</h2>
          {current ? <span className="trf-badge">{t(`tariffs.kind.${current.kind}`)}</span> : null}
        </div>

        {current ? (
          <>
            <dl className="trf-facts">
              <Fact label={t('tariffs.fields.base')} value={money(current.base)} />
              <Fact label={t('tariffs.fields.perKm')} value={money(current.perKm)} />
              <Fact label={t('tariffs.fields.perMin')} value={money(current.perMin)} />
              <Fact label={t('tariffs.fields.minFare')} value={money(current.minFare)} />
              <Fact label={t('tariffs.fields.rounding')} value={money(current.rounding)} />
              <Fact label={t('tariffs.fields.holidayPct')} value={`${bpToPercent(current.holidayBp)}%`} />
              <Fact
                label={t('tariffs.fields.night')}
                value={current.night
                  ? `${current.night.from} – ${current.night.to}, +${bpToPercent(current.night.bp)}%`
                  : t('tariffs.none')}
              />
              <Fact label={t('tariffs.fields.holidays')} value={t('tariffs.holidaysCount', { n: current.holidays.length })} />
              <Fact label={t('tariffs.validFrom')} value={formatDateTime(current.validFrom, lang)} />
            </dl>
            {current.kind === 'zone_matrix' && current.matrix ? (
              <MatrixTable matrix={current.matrix} zones={zones} />
            ) : null}
          </>
        ) : (
          <div className="trf-state">
            <strong>{t('tariffs.empty')}</strong>
            <span>{t('tariffs.emptyHint')}</span>
          </div>
        )}
      </section>

      <section className="trf-card">
        <div className="trf-card-head">
          <h2 className="trf-card-title">{t('tariffs.history')}</h2>
        </div>
        {history.length === 0 ? (
          <p className="trf-muted">{t('tariffs.historyEmpty')}</p>
        ) : (
          <div className="trf-table-wrap">
            <table className="trf-table">
              <thead>
                <tr>
                  <th scope="col">{t('tariffs.validFrom')}</th>
                  <th scope="col">{t('tariffs.validTo')}</th>
                  <th scope="col">{t('tariffs.fields.kind')}</th>
                  <th scope="col">{t('tariffs.fields.base')}</th>
                  <th scope="col">{t('tariffs.fields.perKm')}</th>
                  <th scope="col">{t('tariffs.fields.perMin')}</th>
                  <th scope="col">{t('tariffs.fields.minFare')}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((version) => (
                  <tr key={version.id}>
                    <td>{formatDateTime(version.validFrom, lang)}</td>
                    <td>{formatDateTime(version.validTo, lang)}</td>
                    <td>{t(`tariffs.kind.${version.kind}`)}</td>
                    <td>{formatMoney(version.base)}</td>
                    <td>{formatMoney(version.perKm)}</td>
                    <td>{formatMoney(version.perMin)}</td>
                    <td>{formatMoney(version.minFare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
