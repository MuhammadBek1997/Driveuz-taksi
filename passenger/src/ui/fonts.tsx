import { forwardRef } from 'react'
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  TextInputProps,
  TextProps,
} from 'react-native'
import { useFonts } from 'expo-font'

const FAMILY: Record<string, string> = {
  '100': 'Inter_400Regular',
  '200': 'Inter_400Regular',
  '300': 'Inter_400Regular',
  '400': 'Inter_400Regular',
  normal: 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_700Bold',
  '900': 'Inter_700Bold',
  bold: 'Inter_700Bold',
}

// Inter har bir og'irlik alohida oila bo'lib yuklanadi, shuning uchun fontWeight ni
// oila nomiga o'giramiz va sintetik qalinlashtirishni o'chiramiz.
function withInter(style: unknown) {
  const flat = (StyleSheet.flatten(style as never) || {}) as { fontFamily?: string; fontWeight?: string }
  if (flat.fontFamily) return style
  const family = FAMILY[String(flat.fontWeight ?? '400')] ?? FAMILY['400']
  return [style, { fontFamily: family, fontWeight: 'normal' as const }]
}

export const Text = forwardRef<any,TextProps>(({ style, ...rest }, ref) => (
  <RNText ref={ref} style={withInter(style) as TextProps['style']} {...rest} />
))
Text.displayName = 'Text'

export const TextInput = forwardRef<any,TextInputProps>(({ style, ...rest }, ref) => (
  <RNTextInput ref={ref} style={withInter(style) as TextInputProps['style']} {...rest} />
))
TextInput.displayName = 'TextInput'

// Paket indeksidan emas, to'g'ridan-to'g'ri fayldan olamiz: aks holda Metro
// Inter ning 18 ta variantini ham (kursivlar bilan) bundlega qo'shib yuboradi.
export function useAppFonts() {
  const [loaded] = useFonts({
    Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
    Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  })
  return loaded
}
