import { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { AuthStackParamList } from '../../navigation/AuthNavigator'
import { fetchTestOtp, requestOtp, toApiMessage } from '../../services/auth'

export default function PhoneScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParamList>>()
  const insets = useSafeAreaInsets()
  const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const digits = phone.replace(/\D/g, '').slice(0, 9)
  const isValid = digits.length === 9
  const fullPhone = `+998${digits}`

  // "XX XXX XX XX" — 9 raqam + 3 bo‘shliq = 12 belgi
  const displayPhone = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)]
    .filter((part) => part.length > 0)
    .join(' ')

  const handleChange = (text: string) => {
    let next = text.replace(/\D/g, '')
    if (next.startsWith('998') && next.length > 9) next = next.slice(3)
    setPhone(next.slice(0, 9))
    setError('')
  }

  const handleNext = async () => {
    if (!isValid || loading) return
    setLoading(true)
    setError('')
    try {
      const challenge = await requestOtp(fullPhone)
      if (__DEV__) {
        const code = await fetchTestOtp(fullPhone)
        if (code) {
          // Staging stub SMS — faqat demo/dev.
          console.info('[dev] test otp available')
        }
      }
      navigation.navigate('Otp', {
        phone: fullPhone,
        requestId: challenge.requestId,
        resendAfterSec: challenge.resendAfterSec,
      })
    } catch (err) {
      setError(toApiMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top || 40 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.content}>
        <View style={styles.logoBox}>
          <Text style={styles.logoText}>DriveUz Driver</Text>
        </View>

        <Text style={styles.title}>Telefon raqamingiz</Text>
        <Text style={styles.subtitle}>
          OTP kodi SMS orqali yuboriladi. Hech kim bilan ulashmang.
        </Text>

        <View style={styles.inputRow}>
          <View style={styles.prefixBox}>
            <Text style={styles.prefixText}>+998</Text>
          </View>
          <TextInput
            style={styles.input}
            placeholder="XX XXX XX XX"
            placeholderTextColor="#9CA3AF"
            keyboardType="number-pad"
            value={displayPhone}
            onChangeText={handleChange}
            maxLength={12}
            autoFocus
          />
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <TouchableOpacity
          style={[styles.btn, !isValid && styles.btnDisabled]}
          onPress={handleNext}
          disabled={!isValid || loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#111827" />
          ) : (
            <Text style={styles.btnText}>Davom etish</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { flex: 1, paddingHorizontal: 24, paddingTop: 32 },
  logoBox: { alignItems: 'center', marginBottom: 48 },
  logoText: { fontSize: 22, fontWeight: '700', color: '#1F2937', marginTop: 8 },
  title: { fontSize: 26, fontWeight: '700', color: '#111827', marginBottom: 8 },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 20,
    marginBottom: 32,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
    backgroundColor: '#F9FAFB',
  },
  prefixBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 16,
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
    backgroundColor: '#F3F4F6',
  },
  prefixText: { fontSize: 16, fontWeight: '600', color: '#374151' },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 18,
    color: '#111827',
    letterSpacing: 1,
  },
  btn: {
    backgroundColor: '#FF5A36',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  errorText: { color: '#EF4444', fontSize: 13, marginBottom: 8 },
})
