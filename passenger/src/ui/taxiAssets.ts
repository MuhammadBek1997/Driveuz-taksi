import type { ImageSourcePropType } from 'react-native'

/** Local tariff / taxi art from `assets/taxi/` (copied from `images-for use`). */
export const taxiHeroImage: ImageSourcePropType = require('../../assets/taxi/taxi.png')

const ECONOM = require('../../assets/taxi/econom.png')
const COMFORT = require('../../assets/taxi/comfort.png')
const BUSINESS = require('../../assets/taxi/business.png')
const MINIVAN = require('../../assets/taxi/minivan-middle.png')
const MINIVAN_VIP = require('../../assets/taxi/minivan-vip.png')
const MINIVAN_6 = require('../../assets/taxi/minivan-6.png')

export function tariffImage(id: string | undefined): ImageSourcePropType {
  const key = (id ?? '').toLowerCase().replace(/-/g, '_')
  if (key.includes('vip')) return MINIVAN_VIP
  if (key.includes('minivan_6') || key.includes('minivan6') || key.includes('miniven_6') || /\b6\b/.test(key)) {
    return MINIVAN_6
  }
  if (key.includes('minivan') || key.includes('miniven')) return MINIVAN
  if (key.includes('biz') || key.includes('business')) return BUSINESS
  if (key.includes('comf') || key.includes('comfort')) return COMFORT
  return ECONOM
}
