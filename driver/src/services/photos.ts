import * as ImagePicker from 'expo-image-picker'
import api from './api'

type Rec = Record<string, unknown>

function isRec(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

function headerMap(value: unknown): Record<string, string> {
  if (!isRec(value)) return {}
  const out: Record<string, string> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string') out[key] = item
  }
  return out
}

export type CapturedPhoto = { uri: string; size: number; contentType: 'image/jpeg' | 'image/png' }

async function photoFromAsset(
  asset: ImagePicker.ImagePickerAsset,
  maxBytes: number,
): Promise<CapturedPhoto> {
  const blob = await (await fetch(asset.uri)).blob()
  const size = blob.size > 0 ? blob.size : (asset.fileSize ?? 0)
  if (size < 1 || size > maxBytes) {
    throw new Error(`Rasm hajmi 1 B – ${Math.round(maxBytes / 1_048_576)} MB bo‘lishi kerak`)
  }
  const contentType = asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg'
  return { uri: asset.uri, size, contentType }
}

export async function captureProofPhoto(): Promise<CapturedPhoto> {
  const camera = await ImagePicker.requestCameraPermissionsAsync()
  const result = camera.granted
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6, exif: false })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, exif: false })
  if (result.canceled || !result.assets[0]) throw new Error('Rasm olinmadi')
  return photoFromAsset(result.assets[0], 5_242_880)
}

export async function captureCameraPhoto(): Promise<CapturedPhoto> {
  const camera = await ImagePicker.requestCameraPermissionsAsync()
  if (!camera.granted) throw new Error('Kamera ruxsati kerak')
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, exif: false })
  if (result.canceled || !result.assets[0]) throw new Error('Rasm olinmadi')
  return photoFromAsset(result.assets[0], 10_485_760)
}

export async function uploadDeliveryPhoto(
  orderId: string,
  kind: 'pickup' | 'dropoff',
  photo: { uri: string; size: number; contentType: 'image/jpeg' | 'image/png' },
): Promise<string> {
  const res = await api.post<unknown>(`/v1/executor/orders/${encodeURIComponent(orderId)}/photos/upload-url`, {
    kind,
    contentType: photo.contentType,
    size: photo.size,
  })
  if (!isRec(res.data) || !str(res.data.photoKey) || !str(res.data.url)) throw new Error('Yuklash manzili olinmadi')
  const blob = await (await fetch(photo.uri)).blob()
  const put = await fetch(str(res.data.url)!, {
    method: 'PUT',
    headers: headerMap(res.data.headers),
    body: blob,
  })
  if (!put.ok) throw new Error('Rasm yuklanmadi')
  return str(res.data.photoKey)!
}
