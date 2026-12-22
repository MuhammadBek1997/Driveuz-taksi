import { ActivityIndicator, Pressable, View } from 'react-native'
import { Text } from './fonts'
import { useTheme } from './theme'

export function Loading({ label }: { label?: string }) {
  const { colors } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <ActivityIndicator size="large" color={colors.accent} />
      {label ? <Text style={{ color: colors.secondary, fontSize: 14 }}>{label}</Text> : null}
    </View>
  )
}

// Empty/Error holat kartasi: ikonka + sarlavha + izoh + ixtiyoriy tugma.
export function StateCard({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  tone = 'muted',
}: {
  icon?: string
  title: string
  body?: string
  actionLabel?: string
  onAction?: () => void
  tone?: 'muted' | 'error'
}) {
  const { colors } = useTheme()
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 }}>
      {icon ? <Text style={{ fontSize: 36, marginBottom: 4 }}>{icon}</Text> : null}
      <Text style={{ color: tone === 'error' ? colors.error : colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      {body ? <Text style={{ color: colors.secondary, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} style={{ marginTop: 10, minHeight: 46, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 }}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
