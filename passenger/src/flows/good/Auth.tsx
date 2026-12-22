import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Button, Field, Header, Mark, Muted, Screen } from '../../ui/components'
import { useTheme } from '../../ui/theme'
import { usePrefs } from '../../store/prefsStore'
import { useAuthStore } from '../../store/authStore'

const LANGS = [
  { id: 'UZ', code: 'UZ', title: "O'zbekcha", sub: 'Lotin yozuvi' },
  { id: 'CY', code: 'ЎЗ', title: 'Ўзбекча', sub: 'Кирилл ёзуви' },
  { id: 'RU', code: 'RU', title: 'Русский', sub: 'Russian' },
  { id: 'EN', code: 'EN', title: 'English', sub: 'Ingliz tili' },
] as const

export function SplashScreen() {
  const navigation = useNavigation<any>()
  const insets = useSafeAreaInsets()
  useEffect(() => {
    const id = setTimeout(() => navigation.replace('Language'), 1100)
    return () => clearTimeout(id)
  }, [navigation])
  return (
    <View style={{ flex: 1, backgroundColor: '#FF5A36' }}>
      <StatusBar style="light" />
      <View style={{ position: 'absolute', top: -120, left: -80, width: 320, height: 320, borderRadius: 160, backgroundColor: '#FF8566' }} />
      <View style={{ position: 'absolute', bottom: -160, right: -100, width: 420, height: 420, borderRadius: 210, backgroundColor: '#A82D0E' }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top }}>
        <Mark size={90} ghost />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22 }}>
          <Text style={{ color: '#fff', fontSize: 34, fontWeight: '700' }}>Good</Text>
          <View style={{ width: 16, height: 5, borderRadius: 3, backgroundColor: '#F5C400', marginHorizontal: 6 }} />
          <Text style={{ color: '#fff', fontSize: 34, fontWeight: '700' }}>drive</Text>
        </View>
        <Text style={{ color: '#fff', fontSize: 13, marginTop: 10 }}>Taksi · Market · Yetkazish — bitta ilovada</Text>
      </View>
      <Text style={{ color: 'rgba(255,255,255,0.75)', textAlign: 'center', marginBottom: Math.max(insets.bottom, 28), fontSize: 12 }}>Versiya 2.0</Text>
    </View>
  )
}

export function LanguageScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const setLang = usePrefs((s) => s.setLang)
  const [pick, setPick] = useState<(typeof LANGS)[number]['id']>('UZ')
  return (
    <Screen
      scroll
      footer={<Button title="Davom etish" onPress={() => { if (pick === 'UZ' || pick === 'RU') setLang(pick); navigation.navigate('Intro') }} />}
    >
      <Mark size={48} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700', marginTop: 18 }}>Tilni tanlang</Text>
      <Text style={{ color: colors.secondary, fontSize: 14, marginTop: 8, lineHeight: 20 }}>Ilova tilini keyinroq sozlamalardan ham o'zgartirishingiz mumkin.</Text>
      <View style={{ gap: 10, marginTop: 22 }}>
        {LANGS.map((item) => {
          const on = pick === item.id
          return (
            <Pressable
              key={item.id}
              onPress={() => setPick(item.id)}
              style={{
                height: 66,
                borderRadius: 16,
                backgroundColor: colors.surface,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? colors.accent : colors.border,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.subtle, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#475467', fontWeight: '700', fontSize: 12 }}>{item.code}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
                <Text style={{ color: colors.secondary, fontSize: 12.5, marginTop: 2 }}>{item.sub}</Text>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 0 : 1.5, borderColor: '#D0D5DD', backgroundColor: on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
              </View>
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

export function IntroScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  return (
    <Screen footer={<Button title="Keyingisi" onPress={() => navigation.navigate('Phone')} />}>
      <Pressable onPress={() => navigation.navigate('Phone')} hitSlop={8}>
        <Text style={{ color: colors.accent, textAlign: 'right', fontWeight: '700', fontSize: 13 }}>O'tkazib yuborish</Text>
      </Pressable>
      <View style={{ marginTop: 18, height: 280, borderRadius: 28, backgroundColor: '#E7F7F5', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 168, height: 168, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.72)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 108, height: 108, borderRadius: 54, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 34, height: 16, borderRadius: 5, backgroundColor: '#fff' }} />
            <View style={{ position: 'absolute', top: 30, width: 22, height: 10, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 2, borderColor: '#fff', borderBottomWidth: 0 }} />
          </View>
        </View>
        <MiniBadge top={24} left={24} label="⌖" />
        <MiniBadge top={36} right={24} label="⌂" />
        <MiniBadge bottom={28} left={36} label="⌁" />
        <MiniBadge bottom={42} right={28} label="▢" />
      </View>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700', marginTop: 22 }}>Taksi 3 daqiqada</Text>
      <Text style={{ color: colors.secondary, fontSize: 14, lineHeight: 20, marginTop: 8 }}>Shahar bo'ylab, peregon yoki shaharlararo — manzilni yozing, qolganini biz hal qilamiz.</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 18 }}>
        <View style={{ width: 22, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#D0D5DD' }} />
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#D0D5DD' }} />
      </View>
    </Screen>
  )
}

function MiniBadge({ label, top, left, right, bottom }: { label: string; top?: number; left?: number; right?: number; bottom?: number }) {
  return (
    <View style={{ position: 'absolute', top, left, right, bottom, width: 36, height: 36, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FF5A36', fontWeight: '700' }}>{label}</Text>
    </View>
  )
}

export function PhoneScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [phone, setPhone] = useState('90 123 45 67')
  const [ok, setOk] = useState(true)
  const digits = phone.replace(/\D/g, '')
  return (
    <Screen scroll footer={<Button title="Kod olish" disabled={!ok || digits.length < 9} onPress={() => navigation.navigate('Sms', { phone })} />}>
      <Header title="" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>Telefon raqamingiz</Text>
      <Text style={{ color: colors.secondary, marginTop: 6, fontSize: 14 }}>Tasdiqlash kodini SMS orqali yuboramiz.</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
        <View style={{ height: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>uz  +998</Text>
        </View>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          style={{ flex: 1, height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontSize: 16 }}
        />
      </View>
      <Pressable onPress={() => setOk((v) => !v)} style={{ flexDirection: 'row', gap: 10, marginTop: 16, alignItems: 'center' }}>
        <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: ok ? colors.accent : colors.surface, borderWidth: ok ? 0 : 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
          {ok ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>Foydalanish shartlari va maxfiylik siyosatiga roziman</Text>
      </Pressable>
    </Screen>
  )
}

export function SmsScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [code, setCode] = useState('')
  const input = useRef<{ focus: () => void }>(null)
  return (
    <Screen scroll footer={<Button title="Tasdiqlash" disabled={code.trim().length < 6} onPress={() => navigation.navigate('Name')} />}>
      <Header title="" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>Kodni kiriting</Text>
      <Text style={{ color: colors.secondary, marginTop: 6, fontSize: 14 }}>+998 90 *** ** 67 raqamiga 6 xonali kod yubordik.</Text>
      <Pressable onPress={() => input.current?.focus()} style={{ flexDirection: 'row', gap: 8, marginTop: 20 }}>
        {Array.from({ length: 6 }).map((_, index) => {
          const active = index === code.length || (index === 5 && code.length === 6)
          return (
            <View key={index} style={{ width: 46, height: 54, borderRadius: 12, borderWidth: 1.5, borderColor: active && index === Math.min(code.length, 5) ? colors.accent : colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>{code[index] || ''}</Text>
            </View>
          )
        })}
      </Pressable>
      <TextInput
        ref={input}
        value={code}
        onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        autoFocus
        style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
      />
      <Text style={{ marginTop: 14, color: colors.secondary }}>Qayta yuborish: 0:41</Text>
    </Screen>
  )
}

export function NameScreen() {
  const navigation = useNavigation<any>()
  const [first, setFirst] = useState('Eldor')
  const [last, setLast] = useState('Komilov')
  const [gender, setGender] = useState<'Erkak' | 'Ayol'>('Erkak')
  const { colors } = useTheme()
  return (
    <Screen scroll footer={<Button title="Tayyor" disabled={!first.trim() || !last.trim()} onPress={() => navigation.navigate('Location', { name: `${first.trim()} ${last.trim()}` })} />}>
      <Header title="" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>Tanishib olaylik</Text>
      <Muted>Haydovchi va kuryer sizga shu ism bilan murojaat qiladi.</Muted>
      <View style={{ gap: 12, marginTop: 16 }}>
        <Field label="Ism" value={first} onChangeText={setFirst} placeholder="Ismingiz" />
        <Field label="Familiya" value={last} onChangeText={setLast} placeholder="Familiyangiz" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        {(['Erkak', 'Ayol'] as const).map((item) => (
          <Pressable key={item} onPress={() => setGender(item)} style={{ flex: 1, height: 52, borderRadius: 14, borderWidth: gender === item ? 1.5 : 1, borderColor: gender === item ? colors.accent : colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ textAlign: 'center', fontWeight: '700', color: colors.text }}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

export function LocationAskScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const go = () => navigation.navigate('Role')
  return (
    <Screen footer={<View style={{ gap: 8 }}><Button title="Ruxsat berish" onPress={go} /><Button title="Keyinroq" variant="secondary" onPress={go} /></View>}>
      <Header title="" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>Joylashuvingizga ruxsat bering</Text>
      <Text style={{ color: colors.secondary, marginTop: 8, lineHeight: 20 }}>Taksi sizni aniq joydan olishi va yaqin do'konlarni ko'rsatishimiz uchun kerak.</Text>
      <View style={{ gap: 10, marginTop: 22 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14 }}>
          <Text style={{ fontWeight: '700', color: colors.text }}>Haydovchi sizni tez topadi</Text>
        </View>
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 14 }}>
          <Text style={{ fontWeight: '700', color: colors.text }}>Yaqin hamkor do'konlar</Text>
        </View>
        <Muted>Ma'lumot faqat safar vaqtida ishlatiladi. Joylashuv hozir so'ralmaydi.</Muted>
      </View>
    </Screen>
  )
}

const ROLES = [
  { id: 'client', title: 'Mijoz', sub: 'Taksi chaqirish va xarid qilish' },
  { id: 'driver', title: 'Haydovchi', sub: 'Taksi, peregon va shaharlararo reyslar' },
  { id: 'courier', title: 'Kuryer', sub: 'Buyurtmalarni yetkazib berish' },
  { id: 'partner', title: 'Hamkor (biznes)', sub: "Do'kon, dorixona yoki restoran" },
]

export function RoleScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [role, setRole] = useState('client')
  return (
    <Screen scroll footer={<Button title="Davom etish" onPress={() => navigation.navigate('Hello', { role })} />}>
      <Header title="" onBack={() => navigation.goBack()} />
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700' }}>Kim sifatida kirasiz?</Text>
      <Text style={{ color: colors.secondary, marginTop: 6, marginBottom: 16 }}>Rolni keyin profil orqali almashtirish mumkin.</Text>
      <View style={{ gap: 10 }}>
        {ROLES.map((item) => {
          const on = role === item.id
          return (
            <Pressable
              key={item.id}
              onPress={() => setRole(item.id)}
              style={{
                minHeight: 72,
                borderRadius: 16,
                backgroundColor: colors.surface,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? colors.accent : colors.border,
                paddingHorizontal: 14,
                paddingVertical: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: on ? colors.accent : colors.subtle, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: on ? '#fff' : '#667085', fontWeight: '700' }}>{item.title.slice(0, 1)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: colors.text, fontSize: 15 }}>{item.title}</Text>
                <Text style={{ color: colors.secondary, fontSize: 12.5, marginTop: 2 }}>{item.sub}</Text>
              </View>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 0 : 1.5, borderColor: '#D0D5DD', backgroundColor: on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
              </View>
            </Pressable>
          )
        })}
      </View>
    </Screen>
  )
}

export function HelloScreen() {
  const setAuth = useAuthStore((s) => s.setAuth)
  const { colors } = useTheme()
  return (
    <Screen footer={<Button title="Boshlash" onPress={() => setAuth('demo', { id: 'eldor', name: 'Eldor Komilov', phone: '+998 90 123 45 67' })} />}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
        <View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: '#E8F7EE', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: '#22A45A', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 28, fontWeight: '700' }}>✓</Text>
          </View>
        </View>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: '700', marginTop: 22, textAlign: 'center' }}>Xush kelibsiz, Eldor!</Text>
        <Text style={{ color: colors.secondary, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>Hisobingiz tayyor. Birinchi taksi safaringizga 20% chegirma sovg'a qilamiz.</Text>
        <View style={{ marginTop: 18, alignSelf: 'stretch', backgroundColor: '#F5C400', borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#F5C400', fontWeight: '700' }}>%</Text>
          </View>
          <View>
            <Text style={{ fontWeight: '700', color: '#111', fontSize: 16 }}>GOOD20</Text>
            <Text style={{ color: '#3F3F46', fontSize: 12, marginTop: 2 }}>Promokod avtomatik qo'llanadi</Text>
          </View>
        </View>
      </View>
    </Screen>
  )
}
