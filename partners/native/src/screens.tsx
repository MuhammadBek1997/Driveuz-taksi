import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RootStack } from './navigation/types'
import { ROLE_LABEL, som, STATUS_LABEL } from './model'
import { usePartner } from './store'
import { colors } from './theme'

type DeskProps = NativeStackScreenProps<RootStack, 'Desk'>
type OrderProps = NativeStackScreenProps<RootStack, 'Order'>
type HandoffProps = NativeStackScreenProps<RootStack, 'Handoff'>
type FinanceProps = NativeStackScreenProps<RootStack, 'Finance'>

function digitsPhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('998')) return `+${digits}`
  return `+998${digits.slice(-9)}`
}

export function JoinScreen() {
  const requestCode = usePartner((s) => s.requestCode)
  const verifyCode = usePartner((s) => s.verifyCode)
  const error = usePartner((s) => s.error)
  const busy = usePartner((s) => s.busy)
  const challengeId = usePartner((s) => s.challengeId)
  const [phone, setPhone] = useState('90 123 45 67')
  const [code, setCode] = useState('')
  const insets = useSafeAreaInsets()
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, gap: 10 }}>
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.navy }}>Hamkor kirishi</Text>
      <Text style={{ color: colors.secondary }}>Do‘kon xodimi telefoni va SMS kod</Text>
      <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="90 123 45 67" style={input} />
      {challengeId ? (
        <TextInput value={code} onChangeText={setCode} keyboardType="number-pad" placeholder="6 xonali kod" maxLength={6} style={input} />
      ) : null}
      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
      <Pressable
        disabled={busy}
        onPress={() => {
          if (!challengeId) void requestCode(digitsPhone(phone))
          else void verifyCode(code.trim())
        }}
        style={primary}
      >
        <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>{busy ? 'Kuting…' : challengeId ? 'Kirish' : 'Kod yuborish'}</Text>
      </Pressable>
    </ScrollView>
  )
}

const TABS = ['Bosh', 'Buyurtmalar', "Qo'shish", 'Katalog', "Do'kon"] as const

function Bar({ tab, setTab }: { tab: (typeof TABS)[number]; setTab: (tab: (typeof TABS)[number]) => void }) {
  return (
    <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>
      {TABS.map((item) => (
        <Pressable key={item} onPress={() => setTab(item)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: tab === item ? colors.accent : colors.secondary }}>{item}</Text>
        </Pressable>
      ))}
    </View>
  )
}

export function DeskScreen({ navigation }: DeskProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Bosh')
  const session = usePartner((s) => s.session)
  const orders = usePartner((s) => s.orders)
  const products = usePartner((s) => s.products)
  const logout = usePartner((s) => s.logout)
  const refresh = usePartner((s) => s.refresh)
  const accept = usePartner((s) => s.accept)
  const reject = usePartner((s) => s.reject)
  const addProduct = usePartner((s) => s.addProduct)
  const paused = usePartner((s) => s.paused)
  const setPaused = usePartner((s) => s.setPaused)
  const error = usePartner((s) => s.error)
  const insets = useSafeAreaInsets()
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const fresh = orders.find((order) => order.status === 'created')
  const openCount = orders.filter((order) => order.status !== 'picked_up' && order.status !== 'rejected').length

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => { void refresh() }, 5000)
    return () => clearInterval(timer)
  }, [refresh])

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}>
        {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
        {tab === 'Bosh' ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>{session?.storeName}</Text>
            <Text style={{ color: colors.secondary }}>{session?.storeAddress}</Text>
            {fresh ? (
              <View style={{ backgroundColor: colors.navy, borderRadius: 16, padding: 14, gap: 8 }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>Yangi buyurtma {fresh.number}</Text>
                <Text style={{ color: '#CBD5E1' }}>{fresh.items.length} ta mahsulot · {som(fresh.total)}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable onPress={() => { void reject(fresh.id, 'other') }} style={{ flex: 1, backgroundColor: '#334155', borderRadius: 12, padding: 10 }}><Text style={{ color: '#fff', textAlign: 'center' }}>Rad etish</Text></Pressable>
                  <Pressable onPress={() => { void accept(fresh.id).then(() => navigation.navigate('Order', { orderId: fresh.id })) }} style={{ flex: 1, backgroundColor: colors.accent, borderRadius: 12, padding: 10 }}><Text style={{ color: '#fff', textAlign: 'center' }}>Qabul qilish</Text></Pressable>
                </View>
              </View>
            ) : null}
            <Pressable onPress={() => setTab('Buyurtmalar')} style={card}><Text style={{ fontWeight: '700' }}>Bugungi buyurtmalar</Text><Text style={{ color: colors.secondary }}>{openCount} ta jarayonda</Text></Pressable>
          </>
        ) : null}
        {tab === 'Buyurtmalar' ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>Buyurtmalar</Text>
            {orders.length === 0 ? <Text style={{ color: colors.secondary }}>Hozircha buyurtma yo‘q</Text> : null}
            {orders.map((order) => (
              <Pressable
                key={order.id}
                onPress={() => navigation.navigate(order.status === 'assembled' || order.status === 'courier_assigned' ? 'Handoff' : 'Order', { orderId: order.id })}
                style={card}
              >
                <Text style={{ fontWeight: '800' }}>#{order.number} · {STATUS_LABEL[order.status]}</Text>
                <Text style={{ color: colors.secondary }}>{order.items.length} ta · {som(order.total)}</Text>
              </Pressable>
            ))}
          </>
        ) : null}
        {tab === "Qo'shish" ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>Yangi mahsulot</Text>
            <Text style={{ color: colors.secondary }}>Nomi</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Mahsulot nomi" style={input} />
            <Text style={{ color: colors.secondary }}>Narx</Text>
            <TextInput value={price} onChangeText={setPrice} keyboardType="number-pad" placeholder="so'm" style={input} />
            <Pressable
              onPress={() => {
                const amount = Number(price.replace(/\D/g, ''))
                if (!name.trim() || amount < 100) return
                void addProduct(name.trim(), amount).then(() => { setName(''); setPrice(''); setTab('Katalog') })
              }}
              style={primary}
            >
              <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>Saqlash</Text>
            </Pressable>
          </>
        ) : null}
        {tab === 'Katalog' ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>Katalog</Text>
            <Text style={{ color: colors.secondary }}>{products.length} ta</Text>
            {products.map((item) => (
              <View key={item.id} style={card}>
                <Text style={{ fontWeight: '700' }}>{item.title}</Text>
                <Text style={{ color: colors.secondary }}>{som(item.price)} · qoldiq {item.stock || 'cheksiz'}</Text>
              </View>
            ))}
          </>
        ) : null}
        {tab === "Do'kon" ? (
          <>
            <Text style={{ fontSize: 24, fontWeight: '800' }}>Do'kon</Text>
            <View style={card}><Text style={{ fontWeight: '800' }}>{session?.storeName}</Text><Text style={{ color: colors.secondary }}>{session?.storeAddress} · {paused ? 'pauza' : 'ochiq'}</Text></View>
            {session?.role !== 'picker' ? (
              <Pressable onPress={() => { void setPaused(!paused) }} style={card}><Text style={{ fontWeight: '700' }}>{paused ? 'Do‘konni ochish' : '30 daqiqa pauza'}</Text></Pressable>
            ) : null}
            {session?.role !== 'picker' ? (
              <Pressable onPress={() => navigation.navigate('Finance')} style={card}><Text style={{ fontWeight: '700' }}>Moliya</Text></Pressable>
            ) : null}
            <Text style={{ color: colors.secondary }}>{session ? ROLE_LABEL[session.role] : ''}</Text>
            <Pressable onPress={logout} style={card}><Text>Chiqish</Text></Pressable>
          </>
        ) : null}
      </ScrollView>
      <Bar tab={tab} setTab={setTab} />
    </View>
  )
}

export function OrderScreen({ navigation, route }: OrderProps) {
  const insets = useSafeAreaInsets()
  const orders = usePartner((s) => s.orders)
  const accept = usePartner((s) => s.accept)
  const reject = usePartner((s) => s.reject)
  const markReady = usePartner((s) => s.markReady)
  const order = orders.find((item) => item.id === route.params.orderId) ?? orders[0]
  if (!order) {
    return (
      <View style={{ flex: 1, padding: 16, paddingTop: insets.top + 12 }}>
        <Text>Buyurtma topilmadi</Text>
      </View>
    )
  }
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <Text style={{ fontSize: 22, fontWeight: '800' }}>#{order.number}</Text>
      <Text style={{ color: colors.secondary }}>{STATUS_LABEL[order.status]}</Text>
      <View style={card}>
        {order.items.map((item) => <Text key={item.id}>{item.title} × {item.qty}</Text>)}
      </View>
      {order.comment ? <Text style={{ color: colors.secondary }}>{order.comment}</Text> : null}
      <Text style={{ fontWeight: '800' }}>Jami · {som(order.total)}</Text>
      {order.status === 'created' ? (
        <>
          <Pressable onPress={() => { void reject(order.id, 'out_of_stock').then(() => navigation.goBack()) }} style={[primary, { backgroundColor: colors.error }]}><Text style={{ color: '#fff', textAlign: 'center' }}>Rad etish</Text></Pressable>
          <Pressable onPress={() => { void accept(order.id) }} style={primary}><Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Qabul · 20 daq</Text></Pressable>
        </>
      ) : null}
      {order.status === 'assembling' || order.status === 'accepted' ? (
        <Pressable onPress={() => { void markReady(order.id).then(() => navigation.navigate('Handoff', { orderId: order.id })) }} style={primary}><Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Tayyor</Text></Pressable>
      ) : null}
    </ScrollView>
  )
}

export function HandoffScreen({ navigation, route }: HandoffProps) {
  const insets = useSafeAreaInsets()
  const orders = usePartner((s) => s.orders)
  const order = orders.find((item) => item.id === route.params.orderId) ?? orders.find((item) => item.status === 'assembled' || item.status === 'courier_assigned')
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <Text style={{ fontSize: 22, fontWeight: '800' }}>#{order?.number ?? '—'}</Text>
      <Text style={{ color: colors.secondary }}>{order ? STATUS_LABEL[order.status] : 'Kuryer kutilmoqda'}</Text>
      <Text style={{ fontWeight: '700' }}>{order?.courierLabel ?? 'Kuryer hali biriktirilmagan'}</Text>
      <Text style={{ color: colors.secondary }}>Buyurtma kuryer olgach avtomatik yopiladi. Hamkor ilovasida topshirish kodi kiritilmaydi.</Text>
      <Pressable onPress={() => navigation.navigate('Desk')} style={primary}>
        <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '700' }}>Bosh sahifa</Text>
      </Pressable>
    </ScrollView>
  )
}

export function FinanceScreen({ navigation }: FinanceProps) {
  const insets = useSafeAreaInsets()
  const balance = usePartner((s) => s.balance)
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvas }} contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, gap: 10 }}>
      <Pressable onPress={() => navigation.goBack()}><Text style={{ color: colors.accent }}>Orqaga</Text></Pressable>
      <Text style={{ fontSize: 24, fontWeight: '800' }}>Moliya</Text>
      <View style={card}><Text style={{ color: colors.secondary }}>Hamkor balansi</Text><Text style={{ fontSize: 24, fontWeight: '800' }}>{som(balance)}</Text></View>
    </ScrollView>
  )
}

const card = { backgroundColor: colors.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 4 }
const primary = { backgroundColor: colors.accent, borderRadius: 16, minHeight: 52, justifyContent: 'center' as const, paddingHorizontal: 12 }
const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 12, minHeight: 48, paddingHorizontal: 12 }
