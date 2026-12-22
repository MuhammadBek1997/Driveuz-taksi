import { useTranslation } from 'react-i18next'

// Backend hali ulanmagan yoki mock olib tashlangan sahifalar uchun.
export default function EmptyPage({ titleKey, hintKey = 'common.apiPending' }) {
  const { t } = useTranslation()
  return (
    <div className="trf">
      <div className="trf-card trf-state">
        <strong>{titleKey ? t(titleKey) : t('common.apiPendingTitle')}</strong>
        <span>{t(hintKey)}</span>
      </div>
    </div>
  )
}
