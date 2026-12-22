import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { Button, Card, CityMap, Header, Muted, Screen } from '../../ui/components'
import { useTheme } from '../../ui/theme'

const RESULTS = [
  { title: 'Toshkent City Mall', sub: "Furqat ko'chasi, 5 · 4.2 km" },
  { title: 'Toshkent City Park', sub: "Navoiy ko'chasi · 4.6 km" },
]

export function AddressScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  return (
    <Screen scroll>
      <Header title="Qayerga boramiz?" onBack={() => navigation.goBack()} />
      <Card>
        <Muted>Qayerdan</Muted>
        <Text style={{ fontWeight: '700' }}>Mustaqillik ko'chasi, 15</Text>
        <View style={{ height: 8 }} />
        <Muted>Qayerga</Muted>
        <Text style={{ fontWeight: '700' }}>Manzilni tanlang</Text>
      </Card>
      <Text style={{ color: colors.secondary, fontWeight: '700', marginTop: 16 }}>NATIJALAR</Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        {RESULTS.map((item) => (
          <Pressable key={item.title} onPress={() => navigation.navigate('Pin', item)}>
            <Card>
              <Text style={{ fontWeight: '700' }}>{item.title}</Text>
              <Muted>{item.sub}</Muted>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

export function PinScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen pad={false} map footer={<Button title="Shu yerdan olib ketish" onPress={() => navigation.navigate('Tariff')} />}>
      <CityMap>
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12 }}>
          <Header title="Manzil" onBack={() => navigation.goBack()} />
        </View>
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16 }}>
          <Card>
            <Text style={{ fontWeight: '700' }}>3 daq · Olib ketish</Text>
            <Text style={{ fontWeight: '700', marginTop: 8 }}>Mustaqillik ko'chasi, 15</Text>
            <Muted>Toshkent, Yunusobod tumani</Muted>
            <Muted>Mo'ljal: 2-podyezd, do'kon oldida</Muted>
          </Card>
        </View>
      </CityMap>
    </Screen>
  )
}

const TARIFFS = [
  { id: 'eco', name: 'Ekonom', price: '14 000', eta: '3 daq', seats: '4' },
  { id: 'comf', name: 'Komfort', price: '19 000', eta: '2 daq', seats: '4' },
  { id: 'biz', name: 'Biznes', price: '34 000', eta: '6 daq', seats: '4' },
]

export function TariffScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [id, setId] = useState('comf')
  const picked = TARIFFS.find((item) => item.id === id) || TARIFFS[1]
  return (
    <Screen footer={<Button title={`${picked.name} · ${picked.price} so'm`} onPress={() => navigation.navigate('Searching')} />}>
      <Header title="Tarif" onBack={() => navigation.goBack()} />
      <Muted>22 daq · 8.4 km · Mustaqillik 15</Muted>
      <View style={{ gap: 8, marginTop: 16 }}>
        {TARIFFS.map((item) => (
          <Pressable key={item.id} onPress={() => setId(item.id)}>
            <Card style={{ borderColor: id === item.id ? colors.accent : colors.border }}>
              <Text style={{ fontWeight: '700' }}>{item.name}</Text>
              <Text style={{ fontWeight: '700' }}>{item.price} so'm</Text>
              <Muted>{`${item.eta} · ${item.seats} kishi`}</Muted>
            </Card>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}

export function SearchingScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Bekor qilish" variant="danger" onPress={() => navigation.navigate('CancelRide')} />}>
      <Header title="Haydovchi qidirilmoqda" />
      <Muted>Yaqin atrofda 8 ta haydovchi bor. Odatda 1 daqiqadan kam vaqt ketadi.</Muted>
      <View style={{ marginTop: 16 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Komfort · Karta 4417</Text>
          <Muted>Toshkent City Mall · 19 000</Muted>
        </Card>
      </View>
      <View style={{ marginTop: 12 }}>
        <Button title="Haydovchi topildi" onPress={() => navigation.navigate('Found')} />
      </View>
    </Screen>
  )
}

export function FoundScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<View style={{ gap: 8 }}><Button title="Haydovchi keldi" onPress={() => navigation.navigate('Arrived')} /><Button title="Bekor" variant="secondary" onPress={() => navigation.navigate('CancelRide')} /></View>}>
      <Header title="3 daqiqada keladi" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontWeight: '700' }}>Sardor · 4.9</Text>
        <Muted>Komfort · Chevrolet Cobalt · oq</Muted>
        <Muted>01 A 777 BA</Muted>
        <Muted>Mustaqillik ko'chasi, 15 — 2-podyezd</Muted>
      </Card>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <View style={{ flex: 1 }}><Button title="Qo'ng'iroq" variant="secondary" onPress={() => navigation.navigate('Chat')} /></View>
        <View style={{ flex: 1 }}><Button title="Xabar" variant="secondary" onPress={() => navigation.navigate('Chat')} /></View>
      </View>
    </Screen>
  )
}

export function ArrivedScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Chiqyapman" onPress={() => navigation.navigate('Riding')} />}>
      <Header title="Haydovchi yetib keldi" />
      <Text style={{ fontSize: 40, fontWeight: '700' }}>2:59</Text>
      <Muted>Bepul kutish: 3 daqiqa. Keyin har daqiqa 500 so'm.</Muted>
      <View style={{ marginTop: 16 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Sardor · 4.9</Text>
          <Muted>Chevrolet Cobalt · oq · 01 A 777 BA</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function RidingScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Safar tugadi" onPress={() => navigation.navigate('Rate')} />}>
      <Header title="Safarda" />
      <View style={{ height: 180, borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
        <CityMap />
      </View>
      <Text style={{ fontSize: 22, fontWeight: '700' }}>19:52 da yetib borasiz</Text>
      <Muted>Toshkent City Mall · 4.8 km qoldi</Muted>
      <View style={{ marginTop: 12 }}>
        <Card><Muted>Komfort · Karta 4417 · 19 000 so'm</Muted></Card>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <View style={{ flex: 1 }}><Button title="Ulashish" variant="secondary" onPress={() => navigation.navigate('Chat')} /></View>
        <View style={{ flex: 1 }}><Button title="To'xtash" variant="secondary" onPress={() => navigation.navigate('Chat')} /></View>
        <View style={{ flex: 1 }}><Button title="SOS" variant="danger" onPress={() => navigation.navigate('Sos')} /></View>
      </View>
    </Screen>
  )
}

export function RateScreen() {
  const navigation = useNavigation<any>()
  const [stars, setStars] = useState(5)
  const { colors } = useTheme()
  return (
    <Screen footer={<Button title="Tayyor" onPress={() => navigation.navigate('Tabs')} />}>
      <Header title="Safar qanday o'tdi?" />
      <Muted>Sardor · Chevrolet Cobalt · 16 000 so'm</Muted>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)}>
            <Text style={{ fontSize: 32, color: n <= stars ? colors.warning : colors.border }}>★</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 12 }}>
        <Card><Text>Choy puli qo'shilmaydi</Text></Card>
      </View>
    </Screen>
  )
}

const REASONS = ['Haydovchi juda uzoqda', "Rejam o'zgardi", 'Narx qimmat', "Haydovchi bekor qilishni so'radi", 'Boshqa sabab']

export function CancelRideScreen() {
  const navigation = useNavigation<any>()
  const { colors } = useTheme()
  const [reason, setReason] = useState(REASONS[0])
  return (
    <Screen scroll footer={<View style={{ gap: 8 }}><Button title="Safarni bekor qilish" variant="danger" onPress={() => navigation.navigate('Tabs')} /><Button title="Ortga qaytish" variant="secondary" onPress={() => navigation.goBack()} /></View>}>
      <Header title="Nega bekor qilyapsiz?" onBack={() => navigation.goBack()} />
      <Muted>Javobingiz xizmatni yaxshilashga yordam beradi</Muted>
      <View style={{ gap: 8, marginTop: 12 }}>
        {REASONS.map((item) => (
          <Pressable key={item} onPress={() => setReason(item)}>
            <Card style={{ borderColor: reason === item ? colors.accent : colors.border }}>
              <Text>{item}</Text>
            </Card>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 12 }}>
        <Muted>Haydovchi 2 daqiqadan beri yo'lda — bekor qilish bepul</Muted>
      </View>
    </Screen>
  )
}

export function ChatScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Yopish" variant="secondary" onPress={() => navigation.goBack()} />}>
      <Header title="Sardor" onBack={() => navigation.goBack()} />
      <Card><Text>2-podyezd oldida turibman.</Text></Card>
      <View style={{ marginTop: 8 }}>
        <Muted>Qo'ng'iroq va xabar shu yerda qoladi. Tarmoqqa ulanmaydi.</Muted>
      </View>
    </Screen>
  )
}

export function SosScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Yopish" onPress={() => navigation.goBack()} />}>
      <Header title="SOS" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontWeight: '700' }}>Yordam chaqiruvi</Text>
        <Muted>Safar ma'lumoti saqlanadi. Tashqi qo'ng'iroq qilinmaydi.</Muted>
      </Card>
    </Screen>
  )
}
