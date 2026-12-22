import { createContext, ReactNode, useContext } from 'react'
import { usePrefs } from '../store/prefsStore'

export const lightColors = {
  navy: '#0F172A',
  accent: '#FF5A36',
  accentSoft: '#FFE6DC',
  cyan: '#E6401C',
  canvas: '#F2F2F7',
  surface: '#FFFFFF',
  subtle: '#F2F2F7',
  border: '#E4E7EC',
  text: '#0F172A',
  secondary: '#667085',
  inverse: '#FFFFFF',
  success: '#22A447',
  successSoft: '#E3F6E8',
  warning: '#F5A300',
  warningSoft: '#FFF4D6',
  error: '#F04438',
  errorSoft: '#FDECEC',
  eco: '#22A447',
  map: '#E9EDF1',
  mapInk: '#98A2B3',
}

export const darkColors: typeof lightColors = {
  navy: '#F9FAFB',
  accent: '#FF5A36',
  accentSoft: '#4A2217',
  cyan: '#FF8566',
  canvas: '#111827',
  surface: '#1F2937',
  subtle: '#374151',
  border: '#374151',
  text: '#F9FAFB',
  secondary: '#D1D5DB',
  inverse: '#111827',
  success: '#22A447',
  successSoft: '#14532D',
  warning: '#F5A300',
  warningSoft: '#3A2C12',
  error: '#F04438',
  errorSoft: '#3A1717',
  eco: '#22A447',
  map: '#1F2937',
  mapInk: '#9CA3AF',
}

export type Colors = typeof lightColors

const ThemeContext = createContext<{ colors: Colors; dark: boolean }>({
  colors: lightColors,
  dark: false,
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const dark = usePrefs((s) => s.dark)
  return (
    <ThemeContext.Provider value={{ colors: dark ? darkColors : lightColors, dark }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}

export function som(value: number) {
  return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`
}
