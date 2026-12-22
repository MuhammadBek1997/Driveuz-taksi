import { ReactNode, useState } from 'react'
import {
  Pressable,
  ScrollView,
  View,
  ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text, TextInput } from './fonts'
import { useTheme } from './theme'
import { LiveMap } from './LiveMap'

export function Screen({
  children,
  scroll,
  footer,
  pad = true,
  map,
}: {
  children: ReactNode
  scroll?: boolean
  footer?: ReactNode
  pad?: boolean
  map?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: pad ? 16 : 0, paddingBottom: 28 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, padding: pad ? 16 : 0 }}>{children}</View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: map ? colors.map : colors.canvas, paddingTop: insets.top }}>
      {body}
      {footer ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.canvas }}>
          {footer}
        </View>
      ) : null}
    </View>
  )
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
}: {
  title: string
  onPress?: () => void
  variant?: 'primary' | 'secondary' | 'dark' | 'outline' | 'ghost' | 'danger' | 'success'
  disabled?: boolean
}) {
  const { colors } = useTheme()
  const filled = variant === 'primary' || variant === 'dark' || variant === 'danger' || variant === 'success'
  const bg =
    variant === 'primary' ? colors.accent
    : variant === 'dark' ? '#172554'
    : variant === 'danger' ? colors.error
    : variant === 'success' ? colors.success
    : variant === 'secondary' ? colors.subtle
    : 'transparent'
  const fg = filled ? '#FFFFFF' : colors.text
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [{
        minHeight: 54,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        backgroundColor: bg,
        borderWidth: variant === 'outline' ? 1 : 0,
        borderColor: colors.border,
        opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
      }]}
    >
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</Text>
    </Pressable>
  )
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  error,
  hint,
  keyboard,
  multiline,
}: {
  label: string
  value: string
  onChangeText: (v: string) => void
  placeholder?: string
  secure?: boolean
  error?: string
  hint?: string
  keyboard?: 'default' | 'phone-pad' | 'number-pad'
  multiline?: boolean
}) {
  const { colors } = useTheme()
  const [focus, setFocus] = useState(false)
  const border = error ? colors.error : focus ? colors.accent : colors.border
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.secondary, fontSize: 13, fontWeight: '500' }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.secondary}
        secureTextEntry={secure}
        keyboardType={keyboard}
        multiline={multiline}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={{
          minHeight: multiline ? 96 : 52,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: border,
          backgroundColor: colors.surface,
          color: colors.text,
          paddingHorizontal: 14,
          paddingTop: multiline ? 12 : 0,
          fontSize: 16,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      {error ? <Text style={{ color: colors.error, fontSize: 12 }}>{error}</Text> : null}
      {!error && hint ? <Text style={{ color: colors.secondary, fontSize: 12 }}>{hint}</Text> : null}
    </View>
  )
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10, marginBottom: 8 }}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={8} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text, fontSize: 22, lineHeight: 24 }}>‹</Text>
        </Pressable>
      ) : <View style={{ width: 4 }} />}
      <Text style={{ flex: 1, color: colors.text, fontSize: 22, fontWeight: '700' }}>{title}</Text>
      {right}
    </View>
  )
}

export function Mark({ size = 48, ghost = false }: { size?: number; ghost?: boolean }) {
  const pin = '#FFFFFF'
  return (
    <View style={{
      width: size,
      height: size,
      borderRadius: size * 0.28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: ghost ? 'transparent' : '#E6401C',
      borderWidth: ghost ? 3 : 0,
      borderColor: '#FFFFFF',
    }}>
      <View style={{ alignItems: 'center', marginTop: size * 0.04 }}>
        <View style={{
          width: size * 0.46,
          height: size * 0.46,
          borderRadius: size * 0.23,
          borderWidth: Math.max(2, size * 0.055),
          borderColor: pin,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Text style={{ color: '#F5C400', fontWeight: '700', fontSize: size * 0.24 }}>G</Text>
        </View>
        <View style={{
          width: size * 0.14,
          height: size * 0.14,
          backgroundColor: pin,
          transform: [{ rotate: '45deg' }],
          marginTop: -size * 0.07,
        }} />
      </View>
    </View>
  )
}

export function Wordmark({ light = false, size = 34 }: { light?: boolean; size?: number }) {
  const color = light ? '#FFFFFF' : '#0F172A'
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ color, fontSize: size, fontWeight: '700' }}>Good</Text>
      <View style={{ width: Math.max(10, size * 0.38), height: 4, borderRadius: 2, backgroundColor: '#F5C400', marginHorizontal: 5 }} />
      <Text style={{ color, fontSize: size, fontWeight: '700' }}>drive</Text>
    </View>
  )
}

export function CityMap({ children, style }: { children?: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, style]}>
      <LiveMap />
      {children}
    </View>
  )
}

export function RoundButton({ label, onPress }: { label: string; onPress?: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: ViewStyle }) {
  const { colors } = useTheme()
  const box = {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
    ...style,
  }
  if (!onPress) return <View style={box}>{children}</View>
  return <Pressable onPress={onPress} style={({ pressed }) => [box, { opacity: pressed ? 0.9 : 1 }]}>{children}</Pressable>
}

export function Muted({ children }: { children: string }) {
  const { colors } = useTheme()
  return <Text style={{ color: colors.secondary, fontSize: 13 }}>{children}</Text>
}

export function Title({ children }: { children: string }) {
  const { colors } = useTheme()
  return <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>{children}</Text>
}
