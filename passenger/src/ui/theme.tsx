import { createContext, ReactNode, useContext, useEffect } from 'react'
import { Appearance } from 'react-native'
import { usePrefs } from '../store/prefsStore'

/** Taxi / CTA fill — same in light and dark (was flipping to salmon in dark). */
const TAXI = '#E6401C'
const TAXI_SOFT_LIGHT = '#FFE6DC'
const TAXI_SOFT_DARK = '#4A2217'

export const lightColors = {
  navy: '#111827',
  accent: TAXI,
  accentSoft: TAXI_SOFT_LIGHT,
  cyan: TAXI,
  canvas: '#F9FAFB',
  surface: '#FFFFFF',
  subtle: '#F3F4F6',
  border: '#E5E7EB',
  text: '#111827',
  secondary: '#4B5563',
  inverse: '#FFFFFF',
  success: '#00A752',
  successSoft: '#EAFBEE',
  warning: '#F59E0B',
  warningSoft: '#FFF5E8',
  error: '#D33138',
  errorSoft: '#FFF2EF',
  eco: '#00A752',
  map: '#E5E7EB',
  mapInk: '#9CA3AF',
  yellow: '#FACC15',
  inkSoft: '#6B7280',
  onAccent: '#FFFFFF',
  accentText: TAXI,
  brandOrange: '#F97316',
}

export const darkColors: typeof lightColors = {
  navy: '#F9FAFB',
  accent: TAXI,
  accentSoft: TAXI_SOFT_DARK,
  cyan: TAXI,
  canvas: '#0B111D',
  surface: '#111827',
  subtle: '#1F2937',
  border: '#1F2937',
  text: '#F9FAFB',
  secondary: '#D1D5DB',
  inverse: '#111827',
  success: '#50D173',
  successSoft: '#0F2E1C',
  warning: '#FDAA32',
  warningSoft: '#33260A',
  error: '#FF7B70',
  errorSoft: '#3A1518',
  eco: '#50D173',
  map: '#1F2937',
  mapInk: '#9CA3AF',
  yellow: '#FACC15',
  inkSoft: '#9CA3AF',
  onAccent: '#FFFFFF',
  accentText: TAXI,
  brandOrange: '#F97316',
}

export type Colors = typeof lightColors

const ThemeContext = createContext<{ colors: Colors; dark: boolean }>({
  colors: lightColors,
  dark: false,
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = usePrefs((s) => s.theme)
  const dark = usePrefs((s) => s.dark)
  useEffect(() => {
    const setScheme = Appearance.setColorScheme
    if (!setScheme) return
    setScheme(theme === 'system' ? 'unspecified' : dark ? 'dark' : 'light')
  }, [theme, dark])
  return (
    <ThemeContext.Provider value={{ colors: dark ? darkColors : lightColors, dark }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function usePaint() {
  const { colors, dark } = useTheme()
  return {
    dark,
    ink: colors.text,
    muted: colors.secondary,
    teal: colors.accent,
    tint: colors.accentText,
    onTeal: colors.onAccent,
    canvas: colors.canvas,
    card: colors.surface,
    line: dark ? '#374151' : '#E5E7EB',
    faint: dark ? '#9CA3AF' : '#6B7280',
    chip: colors.accentSoft,
    /** Same taxi CTA fill in light and dark. */
    tealDeep: TAXI,
    track: dark ? '#374151' : '#D1D5DB',
    danger: dark ? '#FF7B70' : '#D33138',
    warn: dark ? '#FDAA32' : '#864B00',
    ok: dark ? '#50D173' : '#006D37',
    field: dark ? '#1F2937' : '#F3F4F6',
    bar: dark ? '#1F2937' : '#E5E7EB',
    soft: colors.accentSoft,
    map: colors.map,
    promoInk: colors.accentText,
    orange: colors.brandOrange,
    yellow: colors.yellow,
  }
}

export function toneIcon(xml: string, dark: boolean) {
  if (!xml) return xml
  let out = xml
    .replace(/#FF5A36/gi, TAXI)
    .replace(/#E6401C/gi, TAXI)
    .replace(/#FFE6DC/gi, dark ? TAXI_SOFT_DARK : TAXI_SOFT_LIGHT)
    .replace(/#FF8566/gi, TAXI)
  if (!dark) return out
  return out
    .replace(/fill="white"\//gi, 'fill="#1F2937"/')
    .replace(/stroke="#0F172A"/gi, 'stroke="#F9FAFB"')
    .replace(/stroke="#667085"/gi, 'stroke="#D1D5DB"')
    .replace(/stroke="#98A2B3"/gi, 'stroke="#9CA3AF"')
    .replace(/stroke="#99A1AD"/gi, 'stroke="#9CA3AF"')
    .replace(/fill="#0F172A"/gi, 'fill="#F9FAFB"')
    .replace(/stroke="#344054"/gi, 'stroke="#E5E7EB"')
}

export function useTheme() {
  return useContext(ThemeContext)
}

export function som(value: number) {
  return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`
}
