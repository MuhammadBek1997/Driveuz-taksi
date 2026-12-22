import { createContext, useContext } from 'react'
import { create } from 'zustand'

export const TAB_ORDER = ['c2', 'c4', 'c1', 'm1', 'c5'] as const
export type TabGo = (typeof TAB_ORDER)[number]

type Source = 'init' | 'tab'

type DashState = {
  index: number
  source: Source
  pick: (index: number, source?: Source) => void
}

export const useDash = create<DashState>((set) => ({
  index: TAB_ORDER.indexOf('c1'),
  source: 'init',
  pick: (index, source = 'tab') => set({ index, source }),
}))

export function openTab(navigation: { navigate: (name: string) => void }, go: string) {
  const index = TAB_ORDER.indexOf(go as TabGo)
  if (index < 0) {
    navigation.navigate(go)
    return
  }
  useDash.getState().pick(index, 'tab')
  navigation.navigate('dash')
}

const DashContext = createContext(false)
export const DashProvider = DashContext.Provider
export function useInDash() {
  return useContext(DashContext)
}
