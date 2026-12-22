import { Appearance } from 'react-native'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type Lang = 'UZ' | 'CY' | 'RU' | 'EN'

export type Theme = 'light' | 'dark' | 'system'

export type MapMode = 'street' | 'hybrid'

interface PrefsState {
  dark: boolean
  theme: Theme
  lang: Lang
  demo: boolean
  mapMode: MapMode
  toggleDark: () => void
  setTheme: (theme: Theme) => void
  setLang: (lang: Lang) => void
  toggleDemo: () => void
  setMapMode: (mapMode: MapMode) => void
}

export function themeIsDark(theme: Theme) {
  if (theme === 'system') return Appearance.getColorScheme() === 'dark'
  return theme === 'dark'
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      dark: false,
      theme: 'light',
      lang: 'UZ',
      demo: false,
      mapMode: 'street',
      toggleDark: () => set((s) => ({ dark: !s.dark, theme: s.dark ? 'light' : 'dark' })),
      setTheme: (theme) => set({ theme, dark: themeIsDark(theme) }),
      setLang: (lang) => set({ lang }),
      toggleDemo: () => set((s) => ({ demo: __DEV__ && !s.demo })),
      setMapMode: (mapMode) => set({ mapMode }),
    }),
    {
      name: 'good-drive-prefs',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ theme: state.theme, lang: state.lang, dark: state.dark, demo: state.demo, mapMode: state.mapMode }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        const dark = themeIsDark(state.theme)
        if (dark !== state.dark) usePrefs.setState({ dark })
        // Eski build’lar demo: true saqlagan bo‘lishi mumkin — release’da soxta ma’lumot ko‘rinmasin.
        if (!__DEV__ && state.demo) usePrefs.setState({ demo: false })
      },
    },
  ),
)

Appearance.addChangeListener(({ colorScheme }) => {
  if (usePrefs.getState().theme === 'system') usePrefs.setState({ dark: colorScheme === 'dark' })
})
