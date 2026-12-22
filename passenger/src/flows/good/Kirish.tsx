import { ReactNode, useState } from 'react'
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import * as ImagePicker from 'expo-image-picker'
import { usePrefs } from '../../store/prefsStore'
import { usePaint } from '../../ui/theme'
import { useAuthStore } from '../../store/authStore'
import { t } from '../../ui/copy'
import { k, KKey, stepOf } from '../../ui/kirishCopy'
import { Back, Draft, Primary, useDraft } from './Login'





function Bars({ total, step }: { total: number; step: number }) {
  const p = usePaint()
  return (
    <View style={{ flexDirection: 'row', gap: 5, marginTop: 12 }}>
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: index < step ? p.teal : p.bar }} />
      ))}
    </View>
  )
}

function Flow({
  center,
  step,
  total,
  title,
  hint,
  children,
  footer,
}: {
  center?: string
  step: number
  total: number
  title: string
  hint?: string
  children: ReactNode
  footer: ReactNode
}) {
  const p = usePaint()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20 }}>
        <View style={{ height: 36, justifyContent: 'center' }}>
          <Back onPress={() => navigation.goBack()} />
          {center ? <Text style={{ position: 'absolute', left: 44, right: 44, textAlign: 'center', color: p.ink, fontSize: 16, fontWeight: '700' }}>{center}</Text> : null}
        </View>
        <Bars total={total} step={step} />
        <Text style={{ color: p.muted, fontSize: 12, marginTop: 10 }}>{stepOf(lang, step, total)}</Text>
        <Text style={{ color: p.ink, fontSize: 24, fontWeight: '700', marginTop: 4 }}>{title}</Text>
        {hint ? <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, marginTop: 6 }}>{hint}</Text> : null}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
        {children}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16), gap: 8 }}>{footer}</View>
    </KeyboardAvoidingView>
  )
}

function Field({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  const p = usePaint()
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={{ color: p.muted, fontSize: 13, marginBottom: 6 }}>{label}</Text> : null}
      <View style={{ minHeight: 52, borderRadius: 14, backgroundColor: p.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}>{children}</View>
      {hint ? <Text style={{ color: p.faint, fontSize: 12, marginTop: 6 }}>{hint}</Text> : null}
    </View>
  )
}

function Input({ value, onChangeText, placeholder, keyboardType }: { value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'number-pad' | 'phone-pad' }) {
  const p = usePaint()
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={p.faint}
      keyboardType={keyboardType}
      style={{ flex: 1, color: p.ink, fontSize: 15, paddingVertical: 14 }}
    />
  )
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ height: 36, paddingHorizontal: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? p.chip : p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal }}>
      <Text style={{ color: on ? p.tealDeep : p.ink, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

function Choice({ title, sub, on, onPress, mark }: { title: string; sub?: string; on: boolean; onPress: () => void; mark?: 'radio' | 'check' }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ minHeight: 64, borderRadius: 16, backgroundColor: p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        {sub ? <Text style={{ color: p.muted, fontSize: 12.5, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 22, height: 22, borderRadius: mark === 'check' ? 6 : 11, borderWidth: 1.5, borderColor: on ? p.teal : p.track, backgroundColor: on ? p.teal : p.card, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
      </View>
    </Pressable>
  )
}

function ToggleRow({ title, sub, on, onPress }: { title: string; sub?: string; on: boolean; onPress: () => void }) {
  const p = usePaint()
  return (
    <Pressable onPress={onPress} style={{ minHeight: 64, borderRadius: 16, backgroundColor: p.card, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        {sub ? <Text style={{ color: p.muted, fontSize: 12.5, marginTop: 2 }}>{sub}</Text> : null}
      </View>
      <View style={{ width: 46, height: 28, borderRadius: 14, backgroundColor: on ? p.tint : p.track, justifyContent: 'center', paddingHorizontal: 3 }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignSelf: on ? 'flex-end' : 'flex-start' }} />
      </View>
    </Pressable>
  )
}

function Note({ children }: { children: string }) {
  const p = usePaint()
  return (
    <View style={{ backgroundColor: p.chip, borderRadius: 14, padding: 12, marginBottom: 12 }}>
      <Text style={{ color: p.tealDeep, fontSize: 13, lineHeight: 18 }}>{children}</Text>
    </View>
  )
}

function Section({ children }: { children: string }) {
  const p = usePaint()
  return <Text style={{ color: p.faint, fontSize: 12, fontWeight: '700', letterSpacing: 0.4, marginBottom: 8, marginTop: 4 }}>{children}</Text>
}

const AREAS = [
  { id: 'xovos', drivers: '312', shops: '48', open: true },
  { id: 'yangiyer', drivers: '204', shops: '35', open: true },
  { id: 'guliston', drivers: '0', shops: '0', open: false },
] as const

function maskDate(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}.${digits.slice(2)}`
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`
}

function ageOf(value: string) {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  const born = new Date(year, month - 1, day)
  if (born.getFullYear() !== year || born.getMonth() !== month - 1 || born.getDate() !== day) return null
  const now = new Date()
  let age = now.getFullYear() - year
  const monthDelta = now.getMonth() - born.getMonth()
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < day)) age -= 1
  return age
}

function maskPassport(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const letters = raw.replace(/\d/g, '').slice(0, 2)
  const digits = raw.replace(/\D/g, '').slice(0, 7)
  return digits ? `${letters} ${digits}`.trim() : letters
}

function maskCard(value: string) {
  return value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
}

function cardBrand(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.startsWith('8600')) return 'Uzcard'
  if (digits.startsWith('9860')) return 'Humo'
  return digits.length >= 4 ? 'Card' : ''
}

function AreaPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const [open, setOpen] = useState(false)
  const current = AREAS.find((item) => item.id === value)
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: p.muted, fontSize: 13, marginBottom: 6 }}>{k(lang, 'area')}</Text>
      <Pressable onPress={() => setOpen((state) => !state)} style={{ height: 52, borderRadius: 14, backgroundColor: p.card, justifyContent: 'center', paddingHorizontal: 14 }}>
        <Text style={{ color: current ? p.ink : p.faint, fontSize: 15 }}>{current ? k(lang, current.id) : k(lang, 'area')}</Text>
      </Pressable>
      {open ? (
        <View style={{ marginTop: 8 }}>
          {AREAS.filter((item) => item.open).map((item) => (
            <Choice key={item.id} title={k(lang, item.id)} on={value === item.id} onPress={() => { onChange(item.id); setOpen(false) }} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

function Quiz({ questions, onDone }: { questions: string[]; onDone: () => void }) {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const [index, setIndex] = useState(0)
  function answer() {
    if (index + 1 >= questions.length) onDone()
    else setIndex(index + 1)
  }
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' }}>
      <View style={{ backgroundColor: p.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 28 }}>
        <Text style={{ color: p.muted, fontSize: 12 }}>{index + 1} / {questions.length}</Text>
        <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700', marginTop: 8, marginBottom: 16 }}>{questions[index]}</Text>
        <Primary label={k(lang, 'yes')} onPress={answer} />
        <Pressable onPress={answer} style={{ height: 54, borderRadius: 14, backgroundColor: p.canvas, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
          <Text style={{ color: p.ink, fontSize: 16, fontWeight: '700' }}>{k(lang, 'no')}</Text>
        </Pressable>
      </View>
    </View>
  )
}

function enterApp(draft: Draft) {
  const name = `${draft.first ?? ''}${draft.last ? ` ${draft.last}` : ''}`.trim() || 'Eldor'
  useAuthStore.getState().completeAuth(name)
}

export function DistrictScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [query, setQuery] = useState('')
  const [pick, setPick] = useState('xovos')
  const list = AREAS.filter((item) => k(lang, item.id).toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Flow step={1} total={3} title={k(lang, 'districtTitle')} hint={k(lang, 'districtHint')} footer={<Primary label={t(lang, 'continue')} disabled={!pick} onPress={() => navigation.navigate('m2', { ...draft, district: pick })} />}>
      <Field>
        <Input value={query} onChangeText={setQuery} placeholder={k(lang, 'searchPh')} />
      </Field>
      <Note>{k(lang, 'detected')}</Note>
      <Section>{k(lang, 'region')}</Section>
      {list.map((item) => (
        <Choice
          key={item.id}
          title={k(lang, item.id)}
          sub={item.open ? k(lang, 'openMeta').replace('{d}', item.drivers).replace('{s}', item.shops) : k(lang, 'soonMeta')}
          on={pick === item.id}
          onPress={() => item.open && setPick(item.id)}
        />
      ))}
    </Flow>
  )
}

export function PlacesScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [home, setHome] = useState<string>(k(lang, 'homeAddr'))
  const [work, setWork] = useState('')
  const [editing, setEditing] = useState<'home' | 'work' | null>(null)
  const [landmark, setLandmark] = useState('')
  const [family, setFamily] = useState(false)
  function go() {
    navigation.navigate('m3', draft)
  }
  return (
    <Flow
      step={2}
      total={3}
      title={k(lang, 'placesTitle')}
      hint={k(lang, 'placesHint')}
      footer={
        <>
          <Pressable onPress={go} style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ color: p.muted, fontSize: 14 }}>{t(lang, 'skip')}</Text>
          </Pressable>
          <Primary label={t(lang, 'continue')} onPress={go} />
        </>
      }
    >
      <Choice title={t(lang, 'home')} sub={home || k(lang, 'homeAddr')} on mark="check" onPress={() => setEditing('home')} />
      {editing === 'home' ? <Field><Input value={home} onChangeText={setHome} placeholder={k(lang, 'homeAddr')} /></Field> : null}
      <Choice title={t(lang, 'work')} sub={work || k(lang, 'addAddr')} on={Boolean(work)} onPress={() => setEditing('work')} />
      {editing === 'work' ? <Field><Input value={work} onChangeText={setWork} placeholder={k(lang, 'workPh')} /></Field> : null}
      <Field label={k(lang, 'landmark')} hint={k(lang, 'landmarkHint')}>
        <Input value={landmark} onChangeText={setLandmark} placeholder={k(lang, 'landmarkPh')} />
      </Field>
      <ToggleRow title={k(lang, 'family')} sub={k(lang, 'familyHint')} on={family} onPress={() => setFamily((value) => !value)} />
    </Flow>
  )
}

const INTERESTS: KKey[] = ['taxi', 'pharmacy', 'market', 'restaurant', 'cargo', 'city', 'peregon']

export function InterestsScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [picked, setPicked] = useState<string[]>(['taxi'])
  const [pay, setPay] = useState<'cash' | 'card'>('cash')
  const [card, setCard] = useState('')
  const [code, setCode] = useState('')
  const [applied, setApplied] = useState(false)
  function toggle(id: string) {
    setPicked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]))
  }
  return (
    <Flow step={3} total={3} title={k(lang, 'needTitle')} hint={k(lang, 'needHint')} footer={<Primary label={t(lang, 'ready')} disabled={picked.length === 0 || (pay === 'card' && card.replace(/\D/g, '').length < 16)} onPress={() => navigation.navigate('a9', draft)} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {INTERESTS.map((id) => (
          <Chip key={id} label={k(lang, id)} on={picked.includes(id)} onPress={() => toggle(id)} />
        ))}
      </View>
      <Section>{k(lang, 'payHow')}</Section>
      <Choice title={k(lang, 'cash')} on={pay === 'cash'} onPress={() => setPay('cash')} />
      <Choice title={k(lang, 'card')} sub={pay === 'card' && cardBrand(card) ? cardBrand(card) : undefined} on={pay === 'card'} onPress={() => setPay('card')} />
      {pay === 'card' ? (
        <Field>
          <Input value={card} onChangeText={(value) => setCard(maskCard(value))} placeholder={k(lang, 'cardPh')} keyboardType="number-pad" />
          {cardBrand(card) ? <Text style={{ color: p.tint, fontWeight: '700' }}>{cardBrand(card)}</Text> : null}
        </Field>
      ) : null}
      <Field label={k(lang, 'promo')}>
        <Input value={code} onChangeText={(value) => { setCode(value.toUpperCase()); setApplied(false) }} placeholder={k(lang, 'promoPh')} />
        <Pressable disabled={!code.trim()} onPress={() => setApplied(true)}>
          <Text style={{ color: code.trim() ? p.tint : p.faint, fontWeight: '700' }}>{applied ? k(lang, 'applied') : k(lang, 'apply')}</Text>
        </Pressable>
      </Field>
    </Flow>
  )
}

const EXPERIENCE = ['exp0', 'exp1', 'exp3', 'exp5'] as const

export function DriverPersonalScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [birth, setBirth] = useState('')
  const [passport, setPassport] = useState('')
  const [area, setArea] = useState(draft.district ?? 'xovos')
  const [exp, setExp] = useState<(typeof EXPERIENCE)[number]>('exp3')
  const age = ageOf(birth)
  const ready = age !== null && age >= 21 && passport.length === 10 && (exp === 'exp3' || exp === 'exp5')
  return (
    <Flow center={k(lang, 'becomeDriver')} step={1} total={4} title={k(lang, 'personal')} hint={k(lang, 'driverCheck')} footer={<Primary label={t(lang, 'continue')} disabled={!ready} onPress={() => navigation.navigate('h3', { ...draft, district: area })} />}>
      <Field label={k(lang, 'birth')}>
        <Input value={birth} onChangeText={(value) => setBirth(maskDate(value))} placeholder={k(lang, 'birthPh')} keyboardType="number-pad" />
      </Field>
      <Field label={k(lang, 'passport')}>
        <Input value={passport} onChangeText={(value) => setPassport(maskPassport(value))} placeholder={k(lang, 'passportPh')} />
      </Field>
      <AreaPicker value={area} onChange={setArea} />
      <Section>{k(lang, 'experience')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {EXPERIENCE.map((id) => (
          <Chip key={id} label={k(lang, id)} on={exp === id} onPress={() => setExp(id)} />
        ))}
      </View>
      <Note>{k(lang, 'ageRule')}</Note>
    </Flow>
  )
}

const COLORS = ['white', 'black', 'silver', 'grey', 'other'] as const
const HOURS = ['08:00 — 22:00', '09:00 — 21:00', '10:00 — 23:00', '00:00 — 23:59']

export function DriverCarScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [color, setColor] = useState<(typeof COLORS)[number]>('white')
  const [custom, setCustom] = useState('')
  const [ac, setAc] = useState(true)
  const [gas, setGas] = useState(false)
  const ready = model.trim().length > 2 && plate.trim().length >= 6 && (color !== 'other' || custom.trim().length > 0)
  return (
    <Flow center={k(lang, 'becomeDriver')} step={3} total={4} title={k(lang, 'carTitle')} footer={<Primary label={t(lang, 'continue')} disabled={!ready} onPress={() => navigation.navigate('h4', draft)} />}>
      <Field label={k(lang, 'carModel')}>
        <Input value={model} onChangeText={setModel} placeholder={k(lang, 'carPh')} />
      </Field>
      <Field label={k(lang, 'plate')} hint={k(lang, 'plateHint')}>
        <Input value={plate} onChangeText={(value) => setPlate(value.toUpperCase())} placeholder={k(lang, 'platePh')} />
      </Field>
      <Section>{k(lang, 'color')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {COLORS.map((id) => (
          <Chip key={id} label={k(lang, id)} on={color === id} onPress={() => setColor(id)} />
        ))}
      </View>
      {color === 'other' ? (
        <Field>
          <Input value={custom} onChangeText={setCustom} placeholder={k(lang, 'otherPh')} />
        </Field>
      ) : null}
      <ToggleRow title={k(lang, 'ac')} sub={k(lang, 'acHint')} on={ac} onPress={() => setAc((value) => !value)} />
      <ToggleRow title={k(lang, 'gas')} sub={k(lang, 'gasHint')} on={gas} onPress={() => setGas((value) => !value)} />
      {ready ? <Note>{k(lang, 'comfort')}</Note> : null}
    </Flow>
  )
}

export function DriverPayScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [card, setCard] = useState('')
  const [agree, setAgree] = useState(false)
  const [quiz, setQuiz] = useState(false)
  const [done, setDone] = useState(false)
  const digits = card.replace(/\D/g, '')
  const questions = [k(lang, 'q1'), k(lang, 'q2'), k(lang, 'q3'), k(lang, 'q4'), k(lang, 'q5')]
  return (
    <View style={{ flex: 1 }}>
      <Flow
        center={k(lang, 'becomeDriver')}
        step={4}
        total={4}
        title={k(lang, 'payoutTitle')}
        hint={k(lang, 'payoutHint')}
        footer={<Primary label={k(lang, 'submit')} disabled={digits.length < 16 || !agree} onPress={() => navigation.navigate('sent', { ...draft, role: 'driver' })} />}
      >
        <Field label={k(lang, 'cardNo')}>
          <Input value={card} onChangeText={(value) => setCard(maskCard(value))} placeholder="8600 0000 0000 0000" keyboardType="number-pad" />
          {cardBrand(card) ? <Text style={{ color: p.tint, fontWeight: '700' }}>{cardBrand(card)}</Text> : null}
        </Field>
        <View style={{ backgroundColor: p.card, borderRadius: 16, marginBottom: 12 }}>
          {[
            [k(lang, 'commission'), '7%'],
            [k(lang, 'withdraw'), k(lang, 'dailyFree')],
            [k(lang, 'firstWeek'), k(lang, 'freeWeek')],
          ].map(([left, right], index) => (
            <View key={left} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: p.line }}>
              <Text style={{ color: p.muted, fontSize: 14 }}>{left}</Text>
              <Text style={{ color: p.ink, fontSize: 14, fontWeight: '700' }}>{right}</Text>
            </View>
          ))}
        </View>
        <Choice title={k(lang, 'safety')} sub={k(lang, 'safetySub')} on={done} mark="check" onPress={() => !done && setQuiz(true)} />
        <Pressable onPress={() => setAgree((value) => !value)} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 4 }}>
          <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: agree ? p.tint : p.track, backgroundColor: agree ? p.teal : p.card, alignItems: 'center', justifyContent: 'center' }}>
            {agree ? <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text> : null}
          </View>
          <Text style={{ flex: 1, color: p.ink, fontSize: 13, lineHeight: 18 }}>{k(lang, 'agreeDriver')}</Text>
        </Pressable>
      </Flow>
      {quiz ? <Quiz questions={questions} onDone={() => { setDone(true); setQuiz(false) }} /> : null}
    </View>
  )
}

export function CourierPersonalScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [birth, setBirth] = useState('')
  const [passport, setPassport] = useState('')
  const [area, setArea] = useState(draft.district ?? 'yangiyer')
  const age = ageOf(birth)
  const ready = age !== null && age >= 18 && passport.length === 10
  return (
    <Flow center={k(lang, 'becomeCourier')} step={1} total={4} title={k(lang, 'personal')} hint={k(lang, 'courierCheck')} footer={<Primary label={t(lang, 'continue')} disabled={!ready} onPress={() => navigation.navigate('q3', { ...draft, district: area })} />}>
      <Field label={k(lang, 'birth')}>
        <Input value={birth} onChangeText={(value) => setBirth(maskDate(value))} placeholder={k(lang, 'birthPh')} keyboardType="number-pad" />
      </Field>
      <Field label={k(lang, 'passport')}>
        <Input value={passport} onChangeText={(value) => setPassport(maskPassport(value))} placeholder={k(lang, 'passportPh')} />
      </Field>
      <AreaPicker value={area} onChange={setArea} />
      <Note>{k(lang, 'courierAge')}</Note>
    </Flow>
  )
}

const DAYS: KKey[] = ['du', 'se', 'ch', 'pa', 'ju', 'sh', 'ya']
const SLOTS = [
  ['morning', 'morningTime'],
  ['noon', 'noonTime'],
  ['evening', 'eveningTime'],
] as const
const ORDERS: KKey[] = ['pharmacy', 'food', 'restaurant', 'parcel']

export function CourierScheduleScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [days, setDays] = useState<string[]>(['du', 'se', 'ch', 'pa', 'ju'])
  const [slots, setSlots] = useState<string[]>(['morning', 'noon'])
  const [orders, setOrders] = useState<string[]>(['pharmacy'])
  function toggle(list: string[], id: string, set: (value: string[]) => void) {
    set(list.includes(id) ? list.filter((item) => item !== id) : [...list, id])
  }
  const ready = days.length > 0 && slots.length > 0 && orders.length > 0
  return (
    <Flow center={k(lang, 'becomeCourier')} step={3} total={4} title={k(lang, 'whenTitle')} hint={k(lang, 'whenHint')} footer={<Primary label={t(lang, 'continue')} disabled={!ready} onPress={() => navigation.navigate('q4', draft)} />}>
      <Section>{k(lang, 'days')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {DAYS.map((id) => (
          <Chip key={id} label={k(lang, id)} on={days.includes(id)} onPress={() => toggle(days, id, setDays)} />
        ))}
      </View>
      <Section>{k(lang, 'times')}</Section>
      {SLOTS.map(([id, time]) => (
        <Choice key={id} title={k(lang, id)} sub={k(lang, time)} on={slots.includes(id)} mark="check" onPress={() => toggle(slots, id, setSlots)} />
      ))}
      <Section>{k(lang, 'which')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ORDERS.map((id) => (
          <Chip key={id} label={k(lang, id)} on={orders.includes(id)} onPress={() => toggle(orders, id, setOrders)} />
        ))}
      </View>
    </Flow>
  )
}

export function CourierGearScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [bag, setBag] = useState<'own' | 'office'>('own')
  const [card, setCard] = useState('')
  const [quiz, setQuiz] = useState(false)
  const [done, setDone] = useState(false)
  const digits = card.replace(/\D/g, '')
  return (
    <View style={{ flex: 1 }}>
      <Flow center={k(lang, 'becomeCourier')} step={4} total={4} title={k(lang, 'bagTitle')} footer={<Primary label={k(lang, 'submit')} disabled={digits.length < 16} onPress={() => navigation.navigate('sent', { ...draft, role: 'courier' })} />}>
        <Section>{k(lang, 'bag')}</Section>
        <Choice title={k(lang, 'ownBag')} sub={k(lang, 'ownBagHint')} on={bag === 'own'} onPress={() => setBag('own')} />
        <Choice title={k(lang, 'officeBag')} sub={k(lang, 'officeBagHint')} on={bag === 'office'} onPress={() => setBag('office')} />
        <Field label={k(lang, 'payoutCard')}>
          <Input value={card} onChangeText={(value) => setCard(maskCard(value))} placeholder="9860 0000 0000 0000" keyboardType="number-pad" />
          {cardBrand(card) ? <Text style={{ color: p.tint, fontWeight: '700' }}>{cardBrand(card)}</Text> : null}
        </Field>
        <Choice title={k(lang, 'rules')} sub={k(lang, 'rulesSub')} on={done} mark="check" onPress={() => !done && setQuiz(true)} />
        <Note>{k(lang, 'bonus')}</Note>
      </Flow>
      {quiz ? <Quiz questions={[k(lang, 'q1'), k(lang, 'q2'), k(lang, 'q3'), k(lang, 'q4'), k(lang, 'q5'), k(lang, 'q6')]} onDone={() => { setDone(true); setQuiz(false) }} /> : null}
    </View>
  )
}

const BIZ: KKey[] = ['shop', 'pharmacy', 'cafe', 'fast', 'gift', 'other']

export function BizTypeScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [type, setType] = useState<KKey | ''>('')
  return (
    <Flow center={k(lang, 'becomePartner')} step={1} total={4} title={k(lang, 'bizWhat')} hint={k(lang, 'bizWhatHint')} footer={<Primary label={t(lang, 'continue')} disabled={!type} onPress={() => navigation.navigate('b2', draft)} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {BIZ.map((id) => {
          const on = type === id
          return (
            <Pressable key={id} onPress={() => setType(id)} style={{ width: '48%', height: 104, borderRadius: 16, backgroundColor: p.card, borderWidth: on ? 1.5 : 0, borderColor: p.teal, alignItems: 'center', justifyContent: 'center', padding: 10 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? p.teal : p.canvas, marginBottom: 8 }} />
              <Text style={{ color: p.ink, fontSize: 14, fontWeight: '700', textAlign: 'center' }}>{k(lang, id)}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={{ height: 12 }} />
      <Note>{k(lang, 'branchNote')}</Note>
    </Flow>
  )
}

export function BizInfoScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [name, setName] = useState('')
  const [inn, setInn] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [edit, setEdit] = useState(true)
  const innDigits = inn.replace(/\D/g, '')
  const ready = name.trim().length > 1 && innDigits.length === 9 && phone.replace(/\D/g, '').length >= 9 && address.trim().length > 3
  return (
    <Flow center={k(lang, 'becomePartner')} step={2} total={4} title={k(lang, 'bizInfo')} footer={<Primary label={t(lang, 'continue')} disabled={!ready} onPress={() => navigation.navigate('b3', { ...draft, shopPhone: phone })} />}>
      <Field label={k(lang, 'bizName')}>
        <Input value={name} onChangeText={setName} placeholder={k(lang, 'bizNamePh')} />
      </Field>
      <Field label={k(lang, 'inn')} hint={k(lang, 'innHint')}>
        <Input value={inn} onChangeText={(value) => setInn(value.replace(/\D/g, '').slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 '))} placeholder={k(lang, 'innPh')} keyboardType="number-pad" />
      </Field>
      <Field label={k(lang, 'shopPhone')}>
        <Input value={phone} onChangeText={setPhone} placeholder={k(lang, 'shopPhonePh')} keyboardType="phone-pad" />
      </Field>
      <Text style={{ color: p.muted, fontSize: 13, marginBottom: 6 }}>{k(lang, 'address')}</Text>
      <View style={{ height: 150, borderRadius: 16, backgroundColor: p.soft, marginBottom: 10, justifyContent: 'flex-end', padding: 10 }}>
        <View style={{ position: 'absolute', alignSelf: 'center', top: 36, width: 18, height: 18, borderRadius: 9, backgroundColor: p.teal }} />
        <View style={{ backgroundColor: p.card, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' }}>
          {edit ? (
            <TextInput value={address} onChangeText={setAddress} placeholder={k(lang, 'addressPh')} placeholderTextColor={p.faint} style={{ flex: 1, color: p.ink, fontSize: 14, padding: 0 }} />
          ) : (
            <Text style={{ flex: 1, color: p.ink, fontSize: 14 }}>{address}</Text>
          )}
          <Pressable onPress={() => setEdit((value) => !value)}>
            <Text style={{ color: p.tint, fontWeight: '700', marginLeft: 8 }}>{k(lang, 'change')}</Text>
          </Pressable>
        </View>
      </View>
    </Flow>
  )
}

export function BizHoursScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [days, setDays] = useState<string[]>(['du', 'se', 'ch', 'pa', 'ju', 'sh'])
  const [hours, setHours] = useState(0)
  const [prep, setPrep] = useState<KKey>('m10')
  const [radius, setRadius] = useState(5)
  const [own, setOwn] = useState(false)
  return (
    <Flow center={k(lang, 'becomePartner')} step={3} total={4} title={k(lang, 'hoursTitle')} footer={<Primary label={t(lang, 'continue')} disabled={days.length === 0} onPress={() => navigation.navigate('b4', draft)} />}>
      <Section>{k(lang, 'workDays')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {DAYS.map((id) => (
          <Chip key={id} label={k(lang, id)} on={days.includes(id)} onPress={() => setDays((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]))} />
        ))}
      </View>
      <Field label={k(lang, 'hours')}>
        <Pressable onPress={() => setHours((index) => (index + 1) % HOURS.length)} style={{ flex: 1, paddingVertical: 14 }}>
          <Text style={{ color: p.ink, fontSize: 15 }}>{HOURS[hours]}</Text>
        </Pressable>
      </Field>
      <Section>{k(lang, 'prep')}</Section>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {(['m5', 'm10', 'm20', 'm30'] as const).map((id) => (
          <Chip key={id} label={k(lang, id)} on={prep === id} onPress={() => setPrep(id)} />
        ))}
      </View>
      <View style={{ backgroundColor: p.card, borderRadius: 16, padding: 14, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{k(lang, 'radius')}</Text>
          <Text style={{ color: p.tint, fontWeight: '700' }}>{radius} km</Text>
        </View>
        <View
          style={{ height: 28, justifyContent: 'center' }}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(event) => setRadius(Math.min(12, Math.max(1, Math.round((event.nativeEvent.locationX / 280) * 12) || 1)))}
          onResponderMove={(event) => setRadius(Math.min(12, Math.max(1, Math.round((event.nativeEvent.locationX / 280) * 12) || 1)))}
        >
          <View style={{ height: 6, borderRadius: 3, backgroundColor: p.bar }}>
            <View style={{ width: `${(radius / 12) * 100}%`, height: 6, borderRadius: 3, backgroundColor: p.teal }} />
          </View>
          <View style={{ position: 'absolute', left: `${(radius / 12) * 100}%`, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', borderWidth: 3, borderColor: p.teal }} />
        </View>
      </View>
      <ToggleRow title={k(lang, 'ownCourier')} sub={k(lang, 'ownCourierHint')} on={own} onPress={() => setOwn((value) => !value)} />
    </Flow>
  )
}

async function pickFile() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return false
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 })
  return !result.canceled
}

export function BizDocsScreen() {
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const [files, setFiles] = useState({ cert: false, license: false, photo: false })
  const [account, setAccount] = useState('')
  const [mfo, setMfo] = useState('')
  async function upload(key: keyof typeof files) {
    if (await pickFile()) setFiles((state) => ({ ...state, [key]: true }))
  }
  const ready = files.cert && account.replace(/\D/g, '').length >= 8 && mfo.replace(/\D/g, '').length === 5
  return (
    <Flow center={k(lang, 'becomePartner')} step={4} total={4} title={k(lang, 'docsTitle')} footer={<Primary label={k(lang, 'submit')} disabled={!ready} onPress={() => navigation.navigate('sent', { ...draft, role: 'partner' })} />}>
      <Section>{k(lang, 'docs')}</Section>
      <Choice title={k(lang, 'certificate')} sub={files.cert ? k(lang, 'uploaded') : k(lang, 'upload')} on={files.cert} mark="check" onPress={() => upload('cert')} />
      <Choice title={k(lang, 'license')} sub={files.license ? k(lang, 'uploaded') : k(lang, 'upload')} on={files.license} mark="check" onPress={() => upload('license')} />
      <Choice title={k(lang, 'shopPhoto')} sub={files.photo ? k(lang, 'uploaded') : k(lang, 'upload')} on={files.photo} mark="check" onPress={() => upload('photo')} />
      <Section>{k(lang, 'transfer')}</Section>
      <Field>
        <Input value={account} onChangeText={(value) => setAccount(value.replace(/\D/g, '').slice(0, 20))} placeholder={k(lang, 'accountPh')} keyboardType="number-pad" />
      </Field>
      <Field>
        <Input value={mfo} onChangeText={(value) => setMfo(value.replace(/\D/g, '').slice(0, 5))} placeholder={k(lang, 'mfoPh')} keyboardType="number-pad" />
      </Field>
      <Note>{k(lang, 'feeNote')}</Note>
    </Flow>
  )
}

export function SentScreen() {
  const p = usePaint()
  const lang = usePrefs((s) => s.lang)
  const draft = useDraft()
  const insets = useSafeAreaInsets()
  const partner = draft.role === 'partner'
  const body = draft.role === 'driver' ? k(lang, 'sentDriver') : draft.role === 'courier' ? k(lang, 'sentCourier') : k(lang, 'sentPartner')
  const steps: [KKey, KKey][] = [
    ['s1', 's1s'],
    ['s2', 's2s'],
    ['s3', 's3s'],
    ['s4', 's4s'],
    ['s5', 's5s'],
  ]
  async function finish() {
    if (partner) {
      const digits = (draft.shopPhone ?? '').replace(/\D/g, '')
      const tel = digits.length >= 9 ? `+${digits.startsWith('998') ? digits : `998${digits.replace(/^998/, '')}`}` : '+998671234567'
      await Linking.openURL(`tel:${tel}`)
    }
    enterApp(draft)
  }
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas, paddingTop: insets.top + 24, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 16) }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <View style={{ alignItems: 'center', marginTop: 36 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: p.onTeal, fontSize: 42, fontWeight: '700' }}>✓</Text>
        </View>
        <Text style={{ color: p.ink, fontSize: 26, fontWeight: '700', textAlign: 'center', marginTop: 22 }}>{k(lang, 'sentTitle')}</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 }}>{body}</Text>
      </View>
      {partner ? (
        <View style={{ backgroundColor: p.card, borderRadius: 16, marginTop: 22 }}>
          {steps.map(([title, sub], index) => (
            <View key={title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: index ? 1 : 0, borderTopColor: p.line }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: index === 0 ? p.teal : p.canvas, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: index === 0 ? '#fff' : p.teal, fontWeight: '700' }}>{index + 1}</Text>
              </View>
              <View>
                <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{k(lang, title)}</Text>
                <Text style={{ color: p.muted, fontSize: 12, marginTop: 2 }}>{k(lang, sub)}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : <View style={{ flex: 1 }} />}
      <View style={{ flex: partner ? undefined : 1 }} />
      <Primary label={partner ? k(lang, 'call') : t(lang, 'start')} onPress={finish} />
    </View>
  )
}
