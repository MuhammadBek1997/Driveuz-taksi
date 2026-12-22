import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { Button, Card, Field, Header, Muted, Screen } from '../../ui/components'
import { cartTotal, useCart } from '../../store/cartStore'

function Go({ title, sub, onPress }: { title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <Card>
        <Text style={{ fontWeight: '700' }}>{title}</Text>
        {sub ? <Muted>{sub}</Muted> : null}
      </Card>
    </Pressable>
  )
}

export function PeregonScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll footer={<Button title="Haydovchi chaqirish" onPress={() => navigation.navigate('MyCar')} />}>
      <Header title="Peregon" onBack={() => navigation.goBack()} />
      <Card>
        <Muted>Qayerdan</Muted>
        <Text style={{ fontWeight: '700' }}>Chilonzor 9-kvartal</Text>
        <Muted>Qayerga</Muted>
        <Text style={{ fontWeight: '700' }}>Yunusobod, Mustaqillik 15</Text>
      </Card>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Muted>Taxminiy narx</Muted>
          <Text style={{ fontSize: 22, fontWeight: '700' }}>85 000 so'm</Text>
          <Muted>~25 daq</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function MyCarScreen() {
  const navigation = useNavigation<any>()
  const [model, setModel] = useState('Chevrolet Malibu')
  const [plate, setPlate] = useState('01 B 555 CA')
  return (
    <Screen scroll footer={<Button title="Saqlash" onPress={() => navigation.navigate('PeregonFound')} />}>
      <Header title="Mening mashinam" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontSize: 28, textAlign: 'center' }}>🚗</Text>
        <Text style={{ textAlign: 'center', fontWeight: '700' }}>{plate}</Text>
      </Card>
      <View style={{ gap: 10, marginTop: 12 }}>
        <Field label="Model" value={model} onChangeText={setModel} />
        <Field label="Davlat raqami" value={plate} onChangeText={setPlate} />
      </View>
      <Text style={{ marginTop: 16, fontWeight: '700', color: '#64748B' }}>HUJJATLAR</Text>
      <Card><Muted>Texpasport va sug'urta saqlangan. Fayl yuklanmaydi.</Muted></Card>
    </Screen>
  )
}

export function PeregonFoundScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Yo'lga chiqdi" onPress={() => navigation.navigate('PeregonRoad')} />}>
      <Header title="Haydovchi 5 daqiqada" onBack={() => navigation.goBack()} />
      <Muted>Peregon · Mashinangiz yoniga piyoda keladi</Muted>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Jasur T. · 5.0</Text>
          <Muted>12 yil tajriba · 480 ta peregon</Muted>
          <Muted>Safar sug'urtalangan · haydovchi tekshiruvdan o'tgan</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function PeregonRoadScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Yetib keldi" onPress={() => navigation.navigate('PeregonDone')} />}>
      <Header title="Mashinangiz yo'lda" />
      <Text style={{ fontSize: 20, fontWeight: '700' }}>Uyga 15 daqiqada yetasiz</Text>
      <Muted>Chilonzor 9-kvartal · 5.7 km</Muted>
      <View style={{ marginTop: 12, gap: 8 }}>
        <Card><Text>Haydovchi keldi</Text></Card>
        <Card><Text style={{ fontWeight: '700' }}>Yo'lda</Text><Muted>Jasur haydayapti · Tezlik 62 km/s · Malibu 01 B 555 CA</Muted></Card>
        <Card><Muted>Yetib keldi</Muted></Card>
      </View>
    </Screen>
  )
}

export function PeregonDoneScreen() {
  const navigation = useNavigation<any>()
  const [stars, setStars] = useState(5)
  return (
    <Screen footer={<Button title="Tayyor" onPress={() => navigation.navigate('Tabs')} />}>
      <Header title="Peregon yakunlandi" />
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Kalitlaringiz sizda</Text>
      <Muted>Jasurni baholang</Muted>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)}><Text style={{ fontSize: 28 }}>{n <= stars ? '★' : '☆'}</Text></Pressable>
        ))}
      </View>
    </Screen>
  )
}

export function IntercityScreen() {
  const navigation = useNavigation<any>()
  const [seats, setSeats] = useState(1)
  return (
    <Screen scroll footer={<Button title="Reyslarni qidirish" onPress={() => navigation.navigate('Rides')} />}>
      <Header title="Shaharlararo" onBack={() => navigation.goBack()} />
      <Muted>Qayerga yo'l oldingiz?</Muted>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Toshkent</Text>
          <Text style={{ fontWeight: '700' }}>Samarqand</Text>
          <Muted>Sana · ertaga</Muted>
          <Text style={{ marginTop: 8 }}>Yo'lovchi: {seats}</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <View style={{ flex: 1 }}><Button title="−" variant="secondary" onPress={() => setSeats((n) => Math.max(1, n - 1))} /></View>
            <View style={{ flex: 1 }}><Button title="+" variant="secondary" onPress={() => setSeats((n) => n + 1)} /></View>
          </View>
        </Card>
      </View>
    </Screen>
  )
}

const RIDES = [
  { name: 'Akmal', time: '08:30', price: '80 000', rate: '4.9' },
  { name: 'Sardor', time: '11:00', price: '75 000', rate: '4.8' },
  { name: 'Murod', time: '16:40', price: '70 000', rate: '4.7' },
]

export function RidesScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="Toshkent → Samarqand" onBack={() => navigation.goBack()} />
      <View style={{ gap: 8, marginTop: 8 }}>
        {RIDES.map((ride) => (
          <Go key={ride.name} title={`${ride.time} · ${ride.name}`} sub={`${ride.price} so'm · ${ride.rate}`} onPress={() => navigation.navigate('Offer', ride)} />
        ))}
      </View>
    </Screen>
  )
}

export function OfferScreen() {
  const navigation = useNavigation<any>()
  const [price, setPrice] = useState('80000')
  return (
    <Screen footer={<Button title="Taklif yuborish" onPress={() => navigation.navigate('Reply')} />}>
      <Header title="Joy band qilish" onBack={() => navigation.goBack()} />
      <Field label="Sizning narxingiz" value={price} onChangeText={setPrice} keyboard="number-pad" />
    </Screen>
  )
}

export function ReplyScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="O'rinni olish" onPress={() => navigation.navigate('Ticket')} />}>
      <Header title="Taklif holati" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontWeight: '700' }}>Akmal 80 000 so'mni qabul qildi</Text>
        <Muted>Ertaga 08:30 · Toshkent → Samarqand</Muted>
      </Card>
      <Text style={{ marginTop: 16, fontWeight: '700', color: '#64748B' }}>BOSHQA HAYDOVCHILAR</Text>
      <Card><Muted>Sardor · 75 000 · javob kutilmoqda</Muted></Card>
    </Screen>
  )
}

export function TicketScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Tayyor" onPress={() => navigation.navigate('Tabs')} />}>
      <Header title="Chipta" />
      <Text style={{ fontSize: 24, fontWeight: '700' }}>O'rin band qilindi!</Text>
      <Muted>Haydovchi jo'nashdan 1 soat oldin qo'ng'iroq qiladi</Muted>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>GD-8841</Text>
          <Muted>Akmal · 08:30 · 1 o'rin</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function CargoScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll footer={<Button title="Takliflarni olish · dan 125 000 so'm" onPress={() => navigation.navigate('CargoOffers')} />}>
      <Header title="Yuk tashish" onBack={() => navigation.goBack()} />
      <Card>
        <Muted>Qayerdan</Muted>
        <Text style={{ fontWeight: '700' }}>Chilonzor, Bunyodkor 12</Text>
        <Muted>Qayerga</Muted>
        <Text style={{ fontWeight: '700' }}>Sergeli, Yangi Sergeli 4</Text>
      </Card>
      <Text style={{ marginTop: 12, fontWeight: '700' }}>Transport turi</Text>
      <Card><Text>Labo · 1 t · mebel</Text></Card>
    </Screen>
  )
}

export function CargoOffersScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="Takliflar" onBack={() => navigation.goBack()} />
      <Muted>Labo · 1 t · 18 km</Muted>
      <View style={{ marginTop: 12 }}>
        <Go title="Rustam X. · 120 000 so'm" sub="Labo · 01 L 223 AA" onPress={() => navigation.navigate('CargoTrack')} />
      </View>
    </Screen>
  )
}

export function CargoTrackScreen() {
  const navigation = useNavigation<any>()
  const steps = ['Yuklandi', "Yo'lda", 'Tushirish', 'Tugadi']
  return (
    <Screen footer={<Button title="Yakunlash" onPress={() => navigation.navigate('Tabs')} />}>
      <Header title="Yuk yo'lda" onBack={() => navigation.goBack()} />
      <Text style={{ fontWeight: '700' }}>Sergeliga 19 daqiqa · 8.6 km</Text>
      <Muted>Labo · Rustam X. · 01 L 223 AA</Muted>
      <View style={{ gap: 8, marginTop: 12 }}>
        {steps.map((step, index) => (
          <Card key={step}><Text style={{ fontWeight: index === 1 ? '800' : '500' }}>{step}</Text></Card>
        ))}
      </View>
    </Screen>
  )
}

const SHOPS = [
  { id: 'food', title: 'Oziq-ovqat', sub: 'Korzinka · Chilonzor · 25–35 daq', to: 'Grocery' },
  { id: 'cafe', title: 'Restoran va kafe', sub: 'Taomlar va ichimliklar', to: 'Cafes' },
  { id: 'drug', title: 'Dorixona', sub: 'Oxy Pharm · 24/7 · 20–30 daq', to: 'Pharmacy' },
  { id: 'tech', title: 'Kerakli jihozlar', sub: 'TechnoMart · 40–60 daq', to: 'Gadgets' },
  { id: 'home', title: "Xo'jalik mollari", sub: "Uy-ro'zg'or · 30–45 daq", to: 'Household' },
]

export function MarketHomeScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="Marketplace" />
      <View style={{ gap: 8 }}>
        {SHOPS.map((shop) => (
          <Go key={shop.id} title={shop.title} sub={shop.sub} onPress={() => navigation.navigate(shop.to)} />
        ))}
        <Go title="Savat" sub="Rasmiylashtirish" onPress={() => navigation.navigate('Basket')} />
      </View>
    </Screen>
  )
}

const GOODS = [
  { id: 'milk', title: 'Sut 1 l', price: 12000, place: 'Korzinka' },
  { id: 'bread', title: 'Non', price: 4000, place: 'Korzinka' },
  { id: 'rice', title: 'Guruch 1 kg', price: 28000, place: 'Korzinka' },
]

export function GroceryScreen() {
  const navigation = useNavigation<any>()
  const add = useCart((s) => s.add)
  return (
    <Screen scroll footer={<Button title="Savatga" onPress={() => navigation.navigate('Basket')} />}>
      <Header title="Korzinka" onBack={() => navigation.goBack()} />
      <Muted>Chilonzor · 25–35 daq</Muted>
      <View style={{ gap: 8, marginTop: 12 }}>
        {GOODS.map((item) => (
          <Card key={item.id}>
            <Text style={{ fontWeight: '700' }}>{item.title}</Text>
            <Muted>{`${item.price.toLocaleString('uz-UZ')} so'm`}</Muted>
            <View style={{ marginTop: 8 }}>
              <Button title="Qo'shish" variant="secondary" onPress={() => add(item)} />
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  )
}

export function CafesScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen scroll>
      <Header title="Restoran va kafe" onBack={() => navigation.goBack()} />
      <Go title="Rayhon choyxona" sub="Milliy taom · 20–30 daq" onPress={() => navigation.navigate('Menu')} />
    </Screen>
  )
}

const DISHES = [
  { id: 'plov', title: 'Palov', price: 45000, place: 'Rayhon' },
  { id: 'shorva', title: "Sho'rva", price: 32000, place: 'Rayhon' },
  { id: 'tea', title: 'Choy', price: 8000, place: 'Rayhon' },
]

export function MenuScreen() {
  const navigation = useNavigation<any>()
  const add = useCart((s) => s.add)
  return (
    <Screen scroll footer={<Button title="Savatga" onPress={() => navigation.navigate('Basket')} />}>
      <Header title="Menyu" onBack={() => navigation.goBack()} />
      <View style={{ gap: 8 }}>
        {DISHES.map((item) => (
          <Card key={item.id}>
            <Text style={{ fontWeight: '700' }}>{item.title}</Text>
            <Muted>{`${item.price.toLocaleString('uz-UZ')} so'm`}</Muted>
            <View style={{ marginTop: 8 }}><Button title="Qo'shish" variant="secondary" onPress={() => add(item)} /></View>
          </Card>
        ))}
      </View>
    </Screen>
  )
}

export function PharmacyScreen() {
  const navigation = useNavigation<any>()
  const [q, setQ] = useState('')
  return (
    <Screen scroll footer={<Button title="Filtr" variant="secondary" onPress={() => navigation.navigate('Filter', { q })} />}>
      <Header title="Dorixona" onBack={() => navigation.goBack()} />
      <Muted>Oxy Pharm · 24/7 · 20–30 daq</Muted>
      <Field label="Qidiruv" value={q} onChangeText={setQ} placeholder="Dori nomini yozing…" />
    </Screen>
  )
}

export function FilterScreen() {
  const navigation = useNavigation<any>()
  return (
    <Screen footer={<Button title="Mahsulot" onPress={() => navigation.navigate('Drug')} />}>
      <Header title="Filtr" onBack={() => navigation.goBack()} />
      <Card><Text>Retseptsiz</Text><Muted>Oxy Pharm · 24/7</Muted></Card>
    </Screen>
  )
}

export function DrugScreen() {
  const navigation = useNavigation<any>()
  const add = useCart((s) => s.add)
  return (
    <Screen footer={<Button title="Savatga" onPress={() => { add({ id: 'para', title: 'Paracetamol', price: 18000, place: 'Oxy Pharm' }); navigation.navigate('Basket') }} />}>
      <Header title="Paracetamol" onBack={() => navigation.goBack()} />
      <Card>
        <Text style={{ fontWeight: '700' }}>Paracetamol 500 mg</Text>
        <Muted>18 000 so'm · Oxy Pharm</Muted>
      </Card>
    </Screen>
  )
}

export function GadgetsScreen() {
  const navigation = useNavigation<any>()
  const add = useCart((s) => s.add)
  return (
    <Screen scroll footer={<Button title="Savatga" onPress={() => navigation.navigate('Basket')} />}>
      <Header title="Kerakli jihozlar" onBack={() => navigation.goBack()} />
      <Muted>TechnoMart · 40–60 daq · Zaryadka, naushnik, asbob…</Muted>
      <View style={{ marginTop: 12 }}>
        <Button title="Zaryadka · 89 000" variant="secondary" onPress={() => add({ id: 'cable', title: 'Zaryadka', price: 89000, place: 'TechnoMart' })} />
      </View>
    </Screen>
  )
}

export function HouseholdScreen() {
  const navigation = useNavigation<any>()
  const add = useCart((s) => s.add)
  return (
    <Screen scroll footer={<Button title="Savatga" onPress={() => navigation.navigate('Basket')} />}>
      <Header title="Xo'jalik mollari" onBack={() => navigation.goBack()} />
      <Muted>Uy-ro'zg'or · 30–45 daq · Kukun, sovun, salfetka…</Muted>
      <View style={{ marginTop: 12 }}>
        <Button title="Sovun · 9 000" variant="secondary" onPress={() => add({ id: 'soap', title: 'Sovun', price: 9000, place: "Uy-ro'zg'or" })} />
      </View>
    </Screen>
  )
}

export function BasketScreen() {
  const navigation = useNavigation<any>()
  const items = useCart((s) => s.items)
  const setQty = useCart((s) => s.setQty)
  const clear = useCart((s) => s.clear)
  const total = cartTotal(items)
  return (
    <Screen scroll footer={<Button title={`Rasmiylashtirish · ${total.toLocaleString('uz-UZ')} so'm`} disabled={!items.length} onPress={() => navigation.navigate('Checkout')} />}>
      <Header title="Savat" onBack={() => navigation.goBack()} right={<Pressable onPress={clear}><Text>Tozalash</Text></Pressable>} />
      <View style={{ gap: 8 }}>
        {items.length === 0 ? <Muted>Savat bo'sh. Do'kondan mahsulot qo'shing.</Muted> : null}
        {items.map((item) => (
          <Card key={item.id}>
            <Text style={{ fontWeight: '700' }}>{item.title}</Text>
            <Muted>{`${item.place} · ${(item.price * item.qty).toLocaleString('uz-UZ')} so'm`}</Muted>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1 }}><Button title="−" variant="secondary" onPress={() => setQty(item.id, item.qty - 1)} /></View>
              <Text style={{ alignSelf: 'center', fontWeight: '700' }}>{item.qty}</Text>
              <View style={{ flex: 1 }}><Button title="+" variant="secondary" onPress={() => setQty(item.id, item.qty + 1)} /></View>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  )
}

export function CheckoutScreen() {
  const navigation = useNavigation<any>()
  const total = cartTotal(useCart((s) => s.items))
  return (
    <Screen footer={<Button title={`To'lash · ${total.toLocaleString('uz-UZ')} so'm`} onPress={() => navigation.navigate('Accepted')} />}>
      <Header title="Rasmiylashtirish" onBack={() => navigation.goBack()} />
      <Card>
        <Muted>Mahsulotlar</Muted>
        <Text style={{ fontWeight: '700' }}>{total.toLocaleString('uz-UZ')} so'm</Text>
        <Muted>Yetkazish · Bepul</Muted>
        <Muted>Mustaqillik 15, 14-xonadon</Muted>
      </Card>
    </Screen>
  )
}

export function AcceptedScreen() {
  const navigation = useNavigation<any>()
  const clear = useCart((s) => s.clear)
  return (
    <Screen footer={<Button title="Kuzatish" onPress={() => { clear(); navigation.navigate('Delivery') }} />}>
      <Header title="Buyurtma qabul qilindi" />
      <Text style={{ fontSize: 22, fontWeight: '700' }}>#GD-48213</Text>
      <Muted>Do'kon tayyorlashni boshladi</Muted>
    </Screen>
  )
}

export function DeliveryScreen() {
  const navigation = useNavigation<any>()
  const steps = ['Qabul', 'Tayyor', "Yo'lda", 'Yetkazildi']
  return (
    <Screen footer={<Button title="Yetkazildi" onPress={() => navigation.navigate('Delivered')} />}>
      <Header title="Yetkazish" onBack={() => navigation.goBack()} />
      <Text style={{ fontSize: 20, fontWeight: '700' }}>9 daqiqada yetadi</Text>
      <Muted>Kuryer yo'lda · 1.3 km · #GD-48213</Muted>
      <View style={{ gap: 8, marginTop: 12 }}>
        {steps.map((step) => <Card key={step}><Text>{step}</Text></Card>)}
      </View>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Text style={{ fontWeight: '700' }}>Doniyor · kuryer</Text>
          <Muted>Moto · 4.9</Muted>
          <Muted>Topshirish kodi · 4819</Muted>
        </Card>
      </View>
    </Screen>
  )
}

export function DeliveredScreen() {
  const navigation = useNavigation<any>()
  const [stars, setStars] = useState(5)
  return (
    <Screen footer={<Button title="Tayyor" onPress={() => navigation.navigate('Tabs')} />}>
      <Header title="Yetkazildi" />
      <Muted>Doniyorni baholang</Muted>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)}><Text style={{ fontSize: 28 }}>{n <= stars ? '★' : '☆'}</Text></Pressable>
        ))}
      </View>
    </Screen>
  )
}
