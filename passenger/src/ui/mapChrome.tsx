import { ReactNode, useEffect, useState } from 'react'
import { Animated, ViewStyle } from 'react-native'
import { create } from 'zustand'

// Xarita surilayotganda ustidagi panellar vaqtincha yo'qoladi.
export const useMapPan = create<{ panning: boolean; setPanning: (v: boolean) => void }>((set) => ({
  panning: false,
  setPanning: (panning) => set((s) => (s.panning === panning ? s : { panning })),
}))

export function MapChrome({
  children,
  style,
  onHeight,
}: {
  children: ReactNode
  style?: ViewStyle
  onHeight?: (height: number) => void
}) {
  const panning = useMapPan((s) => s.panning)
  const [fade] = useState(() => new Animated.Value(1))

  useEffect(() => {
    Animated.timing(fade, { toValue: panning ? 0 : 1, duration: 160, useNativeDriver: true }).start()
  }, [panning, fade])

  return (
    <Animated.View
      pointerEvents={panning ? 'none' : 'box-none'}
      onLayout={onHeight ? (event) => onHeight(event.nativeEvent.layout.height) : undefined}
      style={[style, { opacity: fade }]}
    >
      {children}
    </Animated.View>
  )
}
