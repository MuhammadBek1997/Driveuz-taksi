import type { ImageSourcePropType } from 'react-native'
import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import {
  brandLockupDarkSvg,
  brandLockupLightSvg,
  brandLockupYellowSvg,
} from './brandLockups'

/** DriveUz final brand pack (E2-A «Checker D») from `assets/brand/`. */
export const brandSymbol: ImageSourcePropType = require('../../assets/brand/symbol.png')
export const brandSymbolDark: ImageSourcePropType = require('../../assets/brand/symbol-dark.png')
export const brandLockupLight: ImageSourcePropType = require('../../assets/brand/lockup-light.png')
export const brandLockupDark: ImageSourcePropType = require('../../assets/brand/lockup-dark.png')
export const brandLockupYellow: ImageSourcePropType = require('../../assets/brand/lockup-yellow.png')
export const brandAppIcon: ImageSourcePropType = require('../../assets/brand/appicon.png')

/** Logo yellow accent from brand README / tokens. */
export const BRAND_YELLOW = '#FACC15'
export const BRAND_GRAPHITE = '#1F2937'
export const BRAND_ORANGE = '#F97316'

const LOCKUP_RATIO = 401.6 / 1986.57

type LockupVariant = 'light' | 'dark' | 'yellow'

const LOCKUPS: Record<LockupVariant, string> = {
  light: brandLockupLightSvg,
  dark: brandLockupDarkSvg,
  yellow: brandLockupYellowSvg,
}

/** Transparent SVG lockup — no baked-in white/dark plate. */
export function BrandLockup({
  variant,
  width = 132,
  accessibilityLabel = 'DriveUz',
}: {
  variant: LockupVariant
  width?: number
  accessibilityLabel?: string
}) {
  const height = width * LOCKUP_RATIO
  return (
    <View accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <SvgXml xml={LOCKUPS[variant]} width={width} height={height} />
    </View>
  )
}
