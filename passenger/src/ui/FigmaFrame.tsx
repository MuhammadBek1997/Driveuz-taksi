import { Image, ImageSourcePropType, Pressable, ScrollView, useWindowDimensions, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useTheme } from './theme'

export const DESIGN_W = 390
export const DESIGN_H = 844

export type Hit = { x: number; y: number; w: number; h: number; go: string }

export function FigmaFrame({
  source,
  hits,
  onGo,
  light,
}: {
  source: ImageSourcePropType
  hits: Hit[]
  onGo: (go: string) => void
  light?: boolean
}) {
  const { width, height } = useWindowDimensions()
  const { colors, dark } = useTheme()
  const scale = width / DESIGN_W
  const imageH = DESIGN_H * scale
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StatusBar style={light ? 'light' : dark ? 'light' : 'dark'} />
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: height }}>
        <View style={{ width, height: Math.max(imageH, height) }}>
          <Image source={source} style={{ width, height: imageH }} resizeMode="stretch" />
          {hits.map((hit, index) => (
            <Pressable
              key={`${hit.go}-${index}`}
              onPress={() => onGo(hit.go)}
              style={{
                position: 'absolute',
                left: hit.x * scale,
                top: hit.y * scale,
                width: hit.w * scale,
                height: hit.h * scale,
              }}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  )
}
