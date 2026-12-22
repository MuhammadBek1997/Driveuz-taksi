import { ReactNode, useEffect, useRef, useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, ViewStyle, useWindowDimensions } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { loginSvg } from '../../ui/loginSvg'
import { flowSvg } from '../../ui/flowSvg'
import { usePrefs } from '../../store/prefsStore'
import { toneIcon, usePaint } from '../../ui/theme'
import { t } from '../../ui/copy'
import { useAuthStore } from '../../store/authStore'
import { apiError } from '../../services/api'
import { requestOtp, verifyOtp } from '../../services/auth'
import { BrandLockup, BRAND_GRAPHITE } from '../../ui/brandAssets'

const TAXI = '#E6401C'

type SvgBag = Record<string, string>

// Faqat dev build uchun: staging SMS yubormaydi, shuning uchun istalgan raqam va
// istalgan 6 xonali kod bilan ichkariga kiramiz. Production'da bu yo'l ishlamaydi.
const DEV_CHALLENGE = 'dev-bypass'

function devSession(phone: string) {
  return {
    accessToken: 'dev',
    refreshToken: 'dev',
    id: `dev-${phone || '000000000'}`,
    phone: `+998${phone}`,
  }
}

function Mark({ bag, name, xml, style, size }: { bag?: SvgBag; name?: string; xml?: string; style?: ViewStyle; size?: number }) {
  const source = xml ?? bag?.[name ?? ''] ?? ''
  const width = Number(source.match(/width="([\d.]+)"/)?.[1] ?? 0)
  const height = Number(source.match(/height="([\d.]+)"/)?.[1] ?? 0)
  const scale = size ? size / width : 1
  return (
    <View style={style} pointerEvents="none">
      <SvgXml xml={source} width={width * scale} height={height * scale} />
    </View>
  )
}

function roleXml(name: string, on: boolean, dark: boolean) {
  const xml = flowSvg[name as keyof typeof flowSvg]
  const off = dark ? '#1A2336' : '#F2F2F7'
  const stroke = dark ? '#E2E8F0' : '#344054'
  if (on) return xml.replace(/#F2F2F7/gi, TAXI).replace(/#344054/gi, '#FFFFFF').replace(/#FF5A36/gi, TAXI)
  return xml.replace(/#FF5A36/gi, off).replace(/stroke="white"/gi, `stroke="${stroke}"`)
}

export function Screen({ children, light, footer }: { children: ReactNode; light?: boolean; footer?: ReactNode }) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: light ? BRAND_GRAPHITE : p.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style={light || p.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: 20 }}>{children}</View>
      {footer ? <View style={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16), gap: 10 }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  )
}

export function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const p = usePaint()
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={{ height: 54, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}
    >
      <Text style={{ color: p.onTeal, fontSize: 16, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function Back({ onPress }: { onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ width: 36, height: 36 }}>
      <Mark xml={toneIcon(loginSvg.back, p.dark)} />
    </Pressable>
  )
}

function Title({ children }: { children: string }) {
  const p = usePaint()
  return <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 18 }}>{children}</Text>
}

function Sub({ children }: { children: string }) {
  const p = usePaint()
  return <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, marginTop: 8 }}>{children}</Text>
}

export type Draft = {
  phone?: string
  requestId?: string
  resendAfterSec?: number
  first?: string
  last?: string
  gender?: 'm' | 'f'
  role?: 'client' | 'driver' | 'courier' | 'partner'
  district?: string
  shopPhone?: string
}

export function useDraft(): Draft {
  return (useRoute().params ?? {}) as Draft
}

export function SplashScreen() {
  const navigation = useNavigation<any>()
  useEffect(() => {
    const id = setTimeout(() => navigation.replace('a2'), 1100)
    return () => clearTimeout(id)
  }, [navigation])
  return (
    <Screen light>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <BrandLockup variant="dark" width={220} />
        <Text style={{ color: '#fff', fontSize: 13, lineHeight: 16, marginTop: 18, textAlign: 'center' }}>Taksi · Market · Yetkazish — bitta ilovada</Text>
      </View>
      <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12, textAlign: 'center', marginBottom: 28 }}>Versiya 2.0</Text>
    </Screen>
  )
}

const LANGS = [
  { id: 'UZ', code: 'UZ', title: "O'zbekcha", sub: 'Lotin yozuvi' },
  { id: 'CY', code: 'ЎЗ', title: 'Ўзбекча', sub: 'Кирилл ёзуви' },
  { id: 'RU', code: 'RU', title: 'Русский', sub: 'Russian' },
  { id: 'EN', code: 'EN', title: 'English', sub: 'Ingliz tili' },
] as const

export function LanguageScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const setLang = usePrefs((s) => s.setLang)
  const [pick, setPick] = useState<(typeof LANGS)[number]['id']>('UZ')
  return (
    <Screen
      footer={
        <Primary
          label={t(pick, 'continue')}
          onPress={() => {
            setLang(pick)
            navigation.navigate('a3')
          }}
        />
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
          <BrandLockup variant={p.dark ? 'dark' : 'light'} width={132} />
        </View>
        <Title>{t(pick, 'choose')}</Title>
        <Sub>{t(pick, 'chooseHint')}</Sub>
        <View style={{ marginTop: 22, gap: 10 }}>
          {LANGS.map((item) => {
            const on = pick === item.id
            return (
              <Pressable
                key={item.id}
                onPress={() => setPick(item.id)}
                style={{ height: 66, borderRadius: 16, backgroundColor: p.card, borderWidth: on ? 1 : 0, borderColor: p.teal, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 }}
              >
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: p.field, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: p.dark ? p.muted : '#475467', fontSize: 12, lineHeight: 15, fontWeight: '700' }}>{item.code}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={{ color: p.ink, fontSize: 15, lineHeight: 18, fontWeight: '700' }}>{item.title}</Text>
                  <Text style={{ color: p.muted, fontSize: 12.5, lineHeight: 15, marginTop: 3 }}>{item.sub}</Text>
                </View>
                <Mark bag={loginSvg} name={on ? 'radioOn' : 'radioOff'} />
              </Pressable>
            )
          })}
        </View>
      </ScrollView>
    </Screen>
  )
}

function IntroArt() {
  const { width } = useWindowDimensions()
  const box = Math.min(350, width - 40)
  const scale = box / 350
  return (
    <View style={{ width: box, height: 300 * scale, alignSelf: 'center', marginTop: 8 }}>
      <View style={{ width: 350, height: 300, transform: [{ scale }], transformOrigin: 'top left' }}>
        <Mark bag={flowSvg} name="a3Card" />
        <Mark bag={flowSvg} name="a3Ring" style={{ position: 'absolute', left: 55, top: 30 }} />
        <Mark bag={flowSvg} name="a3Ring2" style={{ position: 'absolute', left: 90, top: 65 }} />
        <Mark bag={flowSvg} name="a3Car" style={{ position: 'absolute', left: 121, top: 96 }} />
        <Mark bag={flowSvg} name="a3Pin" style={{ position: 'absolute', left: 28, top: 30 }} />
        <Mark bag={flowSvg} name="a3Shop" style={{ position: 'absolute', left: 284, top: 44 }} />
        <Mark bag={flowSvg} name="a3Link" style={{ position: 'absolute', left: 40, top: 216 }} />
        <Mark bag={flowSvg} name="a3Bag" style={{ position: 'absolute', left: 276, top: 202 }} />
      </View>
    </View>
  )
}

const INTRO = ['introTitle', 'intro2Title', 'intro3Title'] as const
const INTRO_BODY = ['introBody', 'intro2Body', 'intro3Body'] as const

export function IntroScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [page, setPage] = useState(0)
  const last = page === INTRO.length - 1
  return (
    <Screen
      footer={(
        <>
          <Primary label={t(lang, last ? 'start' : 'next')} onPress={() => (last ? navigation.navigate('a4') : setPage(page + 1))} />
          <Pressable onPress={() => navigation.navigate('a4')} style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ color: p.tint, fontSize: 15, fontWeight: '700' }}>{t(lang, 'skip')}</Text>
          </Pressable>
        </>
      )}
    >
      <IntroArt />
      <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 22 }}>{t(lang, INTRO[page])}</Text>
      <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, marginTop: 10 }}>{t(lang, INTRO_BODY[page])}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
        {INTRO.map((_, index) => (
          <View key={index} style={{ width: index === page ? 20 : 6, height: 6, borderRadius: 3, backgroundColor: index === page ? p.teal : p.track }} />
        ))}
      </View>
    </Screen>
  )
}

function groupPhone(digits: string) {
  const d = digits.slice(0, 9)
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ')
}

export function PhoneScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const [digits, setDigits] = useState('')
  const [ok, setOk] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = ok && digits.length === 9 && !busy
  async function send() {
    setBusy(true)
    setError('')
    try {
      const sent = await requestOtp(`+998${digits}`)
      navigation.navigate('a5', { phone: digits, requestId: sent.requestId, resendAfterSec: sent.resendAfterSec })
    } catch (err) {
      // Backend yetib bo'lmaganda dev buildda interfeysni sinash uchun oldinga o'tamiz.
      if (__DEV__) {
        navigation.navigate('a5', { phone: digits, requestId: DEV_CHALLENGE, resendAfterSec: 0 })
      } else {
        setError(apiError(err))
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen footer={<Primary label={t(lang, 'getCode')} disabled={!ready} onPress={send} />}>
      <Back onPress={() => navigation.goBack()} />
      <Title>{t(lang, 'phoneTitle')}</Title>
      <Sub>{t(lang, 'phoneHint')}</Sub>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 22 }}>
        <View style={{ width: 90, height: 54, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.muted, fontSize: 11 }}>UZ</Text>
          <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>+998</Text>
        </View>
        <TextInput
          value={groupPhone(digits)}
          onChangeText={(value) => setDigits(value.replace(/\D/g, '').slice(0, 9))}
          keyboardType="number-pad"
          placeholder="90 123 45 67"
          placeholderTextColor={p.faint}
          style={{ flex: 1, height: 54, borderRadius: 14, backgroundColor: p.card, borderWidth: 1.5, borderColor: p.teal, paddingHorizontal: 16, color: p.ink, fontSize: 17 }}
        />
      </View>
      <Pressable onPress={() => setOk((value) => !value)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 10 }}>
        <View style={{ width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, borderColor: ok ? p.tint : p.track, backgroundColor: ok ? p.teal : p.card, alignItems: 'center', justifyContent: 'center' }}>
          {ok ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, color: p.muted, fontSize: 12.5 }}>{t(lang, 'terms')}</Text>
      </Pressable>
      {error ? <Text style={{ color: p.danger, fontSize: 13, marginTop: 12 }}>{error}</Text> : null}
      {__DEV__ ? (
        <Pressable
          onPress={() => useAuthStore.getState().setAuth('dev', { id: 'dev', name: 'Eldor Komilov', phone: '+998 90 123 45 67' })}
          style={{ marginTop: 20, height: 44, borderRadius: 12, borderWidth: 1, borderColor: p.warn, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: p.warn, fontSize: 13, fontWeight: '700' }}>DEV: ro‘yxatdan o‘tmay kirish</Text>
        </Pressable>
      ) : null}
    </Screen>
  )
}

export function SmsScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const phone = draft.phone ?? ''
  const [requestId, setRequestId] = useState(draft.requestId ?? '')
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(draft.resendAfterSec ?? 60)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const verifying = useRef(false)
  useEffect(() => {
    const id = setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [])
  function verify(full: string) {
    if (verifying.current) return
    // Dev build, backend yetib bo‘lmagan: istalgan 6 xonali kod ichkariga kiritadi.
    // Haqiqiy requestId bo‘lsa kod serverda tekshiriladi (staging login sinovi uchun).
    if (__DEV__ && requestId === DEV_CHALLENGE) {
      useAuthStore.getState().remember(devSession(phone))
      navigation.navigate('a6', { phone })
      return
    }
    if (!requestId) {
      setError('Kod so‘rovi topilmadi. Qayta yuboring.')
      setCode('')
      return
    }
    verifying.current = true
    setBusy(true)
    setError('')
    verifyOtp({ requestId, code: full, phone: `+998${phone}` })
      .then((session) => {
        useAuthStore.getState().remember(session)
        navigation.navigate('a6', { phone })
      })
      .catch((err) => {
        setError(apiError(err))
        setCode('')
      })
      .finally(() => {
        verifying.current = false
        setBusy(false)
      })
  }
  function onCode(value: string) {
    const next = value.replace(/\D/g, '').slice(0, 6)
    setCode(next)
    if (next.length === 6) verify(next)
  }
  async function resend() {
    if (left > 0 || busy) return
    setBusy(true)
    setError('')
    try {
      const sent = await requestOtp(`+998${phone}`)
      setRequestId(sent.requestId)
      setLeft(sent.resendAfterSec)
      setCode('')
    } catch (err) {
      setError(apiError(err))
    } finally {
      setBusy(false)
    }
  }
  const shown = phone.length === 9 ? `+998 ${phone.slice(0, 2)} *** ** ${phone.slice(7)}` : '+998'
  const wait = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `0:${String(left).padStart(2, '0')}`
  return (
    <Screen>
      <Back onPress={() => navigation.goBack()} />
      <Title>{t(lang, 'codeTitle')}</Title>
      <Sub>{`${shown} ${t(lang, 'codeSent')}`}</Sub>
      {__DEV__ && requestId === DEV_CHALLENGE ? (
        <Text style={{ color: p.warn, fontSize: 12.5, marginTop: 10, lineHeight: 18 }}>
          Dev build: SMS yuborilmaydi. Istalgan 6 xonali kodni kiriting — masalan 111111.
        </Text>
      ) : null}
      <View style={{ marginTop: 22, height: 56 }}>
        <View pointerEvents="none" style={{ flexDirection: 'row', gap: 8 }}>
          {Array.from({ length: 6 }).map((_, index) => {
            const active = index === Math.min(code.length, 5)
            return (
              <View key={index} style={{ flex: 1, height: 56, borderRadius: 12, backgroundColor: p.card, borderWidth: active ? 1.5 : 0, borderColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: p.ink, fontSize: 22, fontWeight: '700' }}>{code[index] ?? ''}</Text>
              </View>
            )
          })}
        </View>
        <TextInput
          value={code}
          onChangeText={onCode}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          editable={!busy}
          caretHidden
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, color: 'transparent' }}
        />
      </View>
      {error ? <Text style={{ color: p.danger, fontSize: 13, marginTop: 12 }}>{error}</Text> : null}
      <Pressable disabled={left > 0 || busy} onPress={resend} style={{ marginTop: 16 }}>
        <Text style={{ color: p.muted, fontSize: 13 }}>{left > 0 ? `${t(lang, 'resend')}: ${wait}` : t(lang, 'resend')}</Text>
      </Pressable>
    </Screen>
  )
}

export function NameScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [gender, setGender] = useState<'m' | 'f'>('m')
  const [photo, setPhoto] = useState<string | null>(null)
  const ready = first.trim().length > 0
  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) return
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 })
    if (!result.canceled) setPhoto(result.assets[0]?.uri ?? null)
  }
  return (
    <Screen
      footer={
        <Primary
          label={t(lang, 'ready')}
          disabled={!ready}
          onPress={() => navigation.navigate('a7', { ...draft, first: first.trim(), last: last.trim(), gender })}
        />
      }
    >
      <Back onPress={() => navigation.goBack()} />
      <Title>{t(lang, 'nameTitle')}</Title>
      <Sub>{t(lang, 'nameHint')}</Sub>
      <Pressable onPress={pickPhoto} style={{ width: 84, height: 84, marginTop: 22 }}>
        <Mark bag={flowSvg} name="a6Avatar" />
        {photo ? <Image source={{ uri: photo }} style={{ position: 'absolute', width: 84, height: 84, borderRadius: 42 }} /> : <Mark bag={flowSvg} name="a6Cam" style={{ position: 'absolute', left: 32, top: 33 }} />}
      </Pressable>
      <View style={{ marginTop: 18, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
        <TextInput
          value={first}
          onChangeText={setFirst}
          placeholder={t(lang, 'firstPh')}
          placeholderTextColor={p.faint}
          style={{ color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }}
        />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <TextInput
          value={last}
          onChangeText={setLast}
          placeholder={t(lang, 'lastPh')}
          placeholderTextColor={p.faint}
          style={{ color: p.ink, fontSize: 15, height: 52, paddingHorizontal: 16 }}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        {([
          ['m', t(lang, 'male')],
          ['f', t(lang, 'female')],
        ] as const).map(([id, label]) => {
          const on = gender === id
          return (
            <Pressable
              key={id}
              onPress={() => setGender(id)}
              style={{ flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal }}
            >
              <Text style={{ color: on ? p.tealDeep : p.ink, fontSize: 14, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

const BENEFITS = [
  { icon: 'a7Car', key: 'b1' },
  { icon: 'a7Shop', key: 'b2' },
  { icon: 'a7Shield', key: 'b3' },
] as const

export function LocationScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  async function allow() {
    await Location.requestForegroundPermissionsAsync()
    navigation.navigate('a8', draft)
  }
  return (
    <Screen
      footer={
        <>
          <Primary label={t(lang, 'allow')} onPress={allow} />
          <Pressable onPress={() => navigation.navigate('a8', draft)} style={{ height: 54, borderRadius: 14, backgroundColor: p.card, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{t(lang, 'later')}</Text>
          </Pressable>
        </>
      }
    >
      <View style={{ alignItems: 'center', marginTop: 36 }}>
        <Mark bag={flowSvg} name="a7Halo" />
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', textAlign: 'center', marginTop: 28 }}>{t(lang, 'locTitle')}</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10 }}>{t(lang, 'locHint')}</Text>
      </View>
      <View style={{ marginTop: 22, backgroundColor: p.card, borderRadius: 16, overflow: 'hidden' }}>
        {BENEFITS.map((item, index) => (
          <View key={item.icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14, borderTopWidth: index ? 1 : 0, borderTopColor: p.line }}>
            <Mark bag={flowSvg} name={item.icon} />
            <Text style={{ flex: 1, color: p.ink, fontSize: 13.5 }}>{t(lang, item.key)}</Text>
          </View>
        ))}
      </View>
    </Screen>
  )
}

const ROLES = [
  { id: 'client', icon: 'a8Client', title: 'client', sub: 'clientSub' },
  { id: 'driver', icon: 'a8Driver', title: 'driver', sub: 'driverSub' },
  { id: 'courier', icon: 'a8Courier', title: 'courier', sub: 'courierSub' },
  { id: 'partner', icon: 'a8Partner', title: 'partner', sub: 'partnerSub' },
] as const

export function RoleScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [role, setRole] = useState<(typeof ROLES)[number]['id']>('client')
  return (
    <Screen
      footer={
        <Primary
          label={t(lang, 'continue')}
          onPress={() => navigation.navigate(role === 'client' ? 'm1' : role === 'driver' ? 'h1' : role === 'courier' ? 'q1' : 'b1', { ...draft, role })}
        />
      }
    >
      <Back onPress={() => navigation.goBack()} />
      <Title>{t(lang, 'roleTitle')}</Title>
      <Sub>{t(lang, 'roleHint')}</Sub>
      <View style={{ marginTop: 18, gap: 10 }}>
        {ROLES.map((item) => {
          const on = role === item.id
          return (
            <Pressable
              key={item.id}
              onPress={() => setRole(item.id)}
              style={{ minHeight: 72, borderRadius: 16, backgroundColor: p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}
            >
              <Mark xml={roleXml(item.icon, on, p.dark)} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{t(lang, item.title)}</Text>
                <Text style={{ color: p.muted, fontSize: 12.5, marginTop: 2 }}>{t(lang, item.sub)}</Text>
              </View>
              <Mark bag={loginSvg} name={on ? 'radioOn' : 'radioOff'} />
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

export function WelcomeScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const first = draft.first || 'Eldor'
  const [error, setError] = useState('')
  return (
    <Screen
      footer={
        <Primary
          label={t(lang, 'start')}
          onPress={() => {
            const name = `${first}${draft.last ? ` ${draft.last}` : ''}`.trim() || first
            if (!useAuthStore.getState().completeAuth(name)) setError('Avval SMS kodni tasdiqlang')
          }}
        />
      }
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Mark bag={flowSvg} name="a9Ok" />
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', marginTop: 24, textAlign: 'center' }}>{t(lang, 'welcome')}, {first}!</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10 }}>{t(lang, 'welcomeBody')}</Text>
        {error ? <Text style={{ color: p.danger, fontSize: 13, textAlign: 'center', marginTop: 12 }}>{error}</Text> : null}
        <View style={{ marginTop: 22, alignSelf: 'stretch', backgroundColor: '#F5C400', borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 38, height: 38 }}>
            <Mark bag={flowSvg} name="a9Badge" />
            <Text style={{ position: 'absolute', left: 0, right: 0, top: 8, textAlign: 'center', color: '#fff', fontSize: 17, fontWeight: '700' }}>%</Text>
          </View>
          <View>
            <Text style={{ color: '#0F172A', fontSize: 15, fontWeight: '700' }}>GOOD20</Text>
            <Text style={{ color: p.promoInk, fontSize: 12, marginTop: 2 }}>{t(lang, 'promo')}</Text>
          </View>
        </View>
      </View>
    </Screen>
  )
}
