import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import api from './api'
import { loadDeviceId } from './secure'
import { toStagingDevice } from './stagingDrift'

// Ilova ochiq turganda ham bildirishnoma ko'rsatilsin (buyurtma holati muhim).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

function easProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined
  return extra?.eas?.projectId
}

/**
 * Push bildirishnomaga ro'yxatdan o'tish: ruxsat so'rash → Expo push token →
 * backendga `PUT /v1/me/devices`. Kirgandan keyin chaqiriladi.
 *
 * Jim to'xtaydigan holatlar (ilova buzilmaydi, xato tashlamaydi):
 *  - emulyator/simulyator (haqiqiy qurilma emas)
 *  - foydalanuvchi ruxsat bermadi
 *  - EAS projectId yo'q (Expo token olib bo'lmaydi — dev yoki sozlanmagan)
 *  - backend hali token qabul qilmaydi (401/xato)
 */
export async function registerPush(locale: string): Promise<void> {
  try {
    if (!Device.isDevice) return

    // Android uchun kanal (ovoz/muhimlik) — buyurtmalar yuqori ustuvorlikda.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Buyurtmalar',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E6401C',
      })
    }

    const current = await Notifications.getPermissionsAsync()
    let status = current.status
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status
    }
    if (status !== 'granted') return

    const projectId = easProjectId()
    if (!projectId) return // EAS loyiha ulanmagan — token olib bo'lmaydi

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
    const deviceId = await loadDeviceId()
    try {
      await api.put(`/v1/me/devices/${deviceId}/push-token`, { provider: 'expo', token })
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      if (status !== 404 && status !== 405) throw err
      // TODO(staging-drift: M-01) staging only has the legacy PUT /v1/me/devices.
      await api.put('/v1/me/devices', toStagingDevice({ platform: Platform.OS === 'ios' ? 'ios' : 'android', token, locale }))
    }
  } catch {
    // Push ikkilamchi — xato bo'lsa ilova oqimi buzilmasligi kerak.
  }
}
