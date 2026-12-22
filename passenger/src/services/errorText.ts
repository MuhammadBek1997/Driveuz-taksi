// Local texts for error codes the taxi flow branches on. Contract messages arrive localized
// via Accept-Language; staging answers in English (TODO(staging-drift: G-02)), so known
// codes use these texts and only unknown codes fall back to the server message.
type Texts = { uz: string; ru: string }

const BY_CODE: Record<string, Texts> = {
  NETWORK_ERROR: { uz: 'Serverga ulanib boʻlmadi. Internetni tekshiring.', ru: 'Не удалось связаться с сервером. Проверьте интернет.' },
  TIMEOUT: { uz: 'Server javob bermadi. Qayta urinib koʻring.', ru: 'Сервер не ответил. Попробуйте ещё раз.' },
  RATE_LIMITED: { uz: 'Juda koʻp soʻrov. Birozdan keyin urinib koʻring.', ru: 'Слишком много запросов. Попробуйте чуть позже.' },
  OUT_OF_SERVICE_AREA: { uz: 'Bu manzil xizmat hududidan tashqarida.', ru: 'Этот адрес вне зоны обслуживания.' },
  QUOTE_EXPIRED: { uz: 'Narx eskirdi. Narxni qayta hisoblang.', ru: 'Цена устарела. Пересчитайте цену.' },
  VERSION_CONFLICT: { uz: 'Buyurtma holati oʻzgargan. Yangilandi.', ru: 'Статус заказа изменился. Обновлено.' },
  INVALID_TRANSITION: { uz: 'Bu amal hozir mumkin emas.', ru: 'Это действие сейчас недоступно.' },
  ACTIVE_ORDER_EXISTS: { uz: 'Sizda faol buyurtma bor.', ru: 'У вас уже есть активный заказ.' },
  IDEMPOTENCY_IN_PROGRESS: { uz: 'Buyurtma yuborilmoqda, kuting.', ru: 'Заказ отправляется, подождите.' },
  OTP_INVALID: { uz: 'Kod notoʻgʻri.', ru: 'Неверный код.' },
  OTP_EXPIRED: { uz: 'Kod muddati tugadi. Qayta yuboring.', ru: 'Срок кода истёк. Отправьте снова.' },
  SERVICE_UNAVAILABLE: { uz: 'Xizmat vaqtincha ishlamayapti.', ru: 'Сервис временно недоступен.' },
  UPGRADE_REQUIRED: { uz: 'Ilovani yangilang.', ru: 'Обновите приложение.' },
  // Staging names (TODO(staging-drift: G-02)).
  VALIDATION_ERROR: { uz: 'Soʻrov notoʻgʻri.', ru: 'Неверный запрос.' },
  VALIDATION_FAILED: { uz: 'Soʻrov notoʻgʻri.', ru: 'Неверный запрос.' },
  INTERNAL: { uz: 'Serverda xatolik. Qayta urinib koʻring.', ru: 'Ошибка сервера. Попробуйте ещё раз.' },
  INTERNAL_ERROR: { uz: 'Serverda xatolik. Qayta urinib koʻring.', ru: 'Ошибка сервера. Попробуйте ещё раз.' },
}

const GENERIC: Texts = { uz: 'Soʻrov bajarilmadi', ru: 'Запрос не выполнен' }

export function errorText(code: string, lang: 'uz' | 'ru', serverMessage?: string): string {
  const known = BY_CODE[code]
  if (known) return known[lang]
  return serverMessage?.trim() || GENERIC[lang]
}
