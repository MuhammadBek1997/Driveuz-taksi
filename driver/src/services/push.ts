import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import api from './api'

// Ilova ochiq turganda ham ko'rsatamiz — yangi buyurtma haydovchi uchun kritik.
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
 * Haydovchi push ro'yxatdan o'tishi: ruxsat → Expo token → `PUT /v1/me/devices`.
 * Yangi buyurtma push'i eng muhim — shu kanal yuqori ustuvorlikda.
 * Jim to'xtaydi: emulyator, ruxsat yo'q, EAS projectId yo'q, backend 401/xato.
 */
export async function registerPush(locale: string): Promise<void> {
  try {
    if (!Device.isDevice) return

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('offers', {
        name: 'Yangi buyurtmalar',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 300, 200, 300],
        lightColor: '#FF5A36',
        sound: 'default',
      })
    }

    const current = await Notifications.getPermissionsAsync()
    let status = current.status
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status
    }
    if (status !== 'granted') return

    const projectId = easProjectId()
    if (!projectId) return

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data
    await api.put('/v1/me/devices', {
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      pushToken: token,
      locale,
    })
  } catch {
    // Push ikkilamchi — xato ilovani buzmasligi kerak.
  }
}
