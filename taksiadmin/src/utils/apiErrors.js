// ApiError (kod bo‘yicha) → foydalanuvchiga ko‘rsatiladigan lokal matn.
// Server xabarlari ingliz tilida; ularni to‘g‘ridan-to‘g‘ri ko‘rsatmaymiz.
export function describeApiError(err, t) {
  switch (err?.code) {
    case 'STEP_UP_REQUIRED':
      return t('tariffs.errors.stepUp')
    case 'CONFIG_CONFLICT':
      return t('tariffs.errors.conflict')
    case 'FORBIDDEN':
    case 'IP_NOT_ALLOWED':
      return t('tariffs.errors.forbidden')
    case 'REGION_SCOPE':
      return t('tariffs.errors.regionScope')
    case 'VALIDATION_ERROR':
      return t('tariffs.errors.validation')
    case 'OPS_USER_EXISTS':
      return t('staff.errors.exists')
    case 'ADMIN_LOCKOUT':
      return t('staff.adminLockout')
    case 'INVALID_TRANSITION':
      return t('partners.errors.transition')
    case 'PARTNER_ROLE':
      return t('partners.errors.role')
    default:
      break
  }
  if (err?.status === 429) {
    return t('tariffs.errors.rateLimit', { sec: err.retryAfterSec ?? 60 })
  }
  if (err?.status === 401) return t('tariffs.errors.unauthenticated')
  return t('tariffs.errors.generic')
}
