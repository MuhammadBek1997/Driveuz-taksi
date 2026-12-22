import { ActivityIndicator, Pressable, View } from 'react-native'
import { Text } from './fonts'
import { usePaint } from './theme'

// Yuklanmoqda — markazda spinner + ixtiyoriy matn.
export function Loading({ label }: { label?: string }) {
  const p = usePaint()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <ActivityIndicator size="large" color={p.teal} />
      {label ? <Text style={{ color: p.muted, fontSize: 14 }}>{label}</Text> : null}
    </View>
  )
}

// Umumiy holat kartasi: sarlavha + izoh + ixtiyoriy tugma. Empty/Error uchun asos.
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
  const p = usePaint()
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 }}>
      {icon ? <Text style={{ fontSize: 36, marginBottom: 4 }}>{icon}</Text> : null}
      <Text style={{ color: tone === 'error' ? p.danger : p.ink, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      {body ? <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={{ marginTop: 10, minHeight: 46, borderRadius: 12, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 }}
        >
          <Text style={{ color: p.onTeal, fontSize: 15, fontWeight: '700' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
