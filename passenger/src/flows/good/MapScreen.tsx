import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text, TextInput } from '../../ui/fonts'
import { useNavigation } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { usePaint } from '../../ui/theme'
import { usePrefs } from '../../store/prefsStore'
import { useInDash } from '../../store/dashStore'
import { t } from '../../ui/copy'
import { ClientTabs } from './Client'

type Place = { id: string; name: string; address: string; kind: 'home' | 'work' | 'other' }

const SEED: Place[] = [
  { id: 'home', name: '', address: '', kind: 'home' },
  { id: 'work', name: '', address: '', kind: 'work' },
]

/**
 * Tab formerly labelled "Xarita" (shops map). Replaced with saved places —
 * taxi map lives inside the ride flow after "Taksi chaqirish".
 */
export function MapScreen() {
  const p = usePaint()
  const navigation = useNavigation<any>()
  const lang = usePrefs((s) => s.lang)
  const inDash = useInDash()
  const insets = useSafeAreaInsets()
  const [places, setPlaces] = useState<Place[]>(SEED)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')

  function labelOf(place: Place) {
    if (place.kind === 'home') return t(lang, 'home')
    if (place.kind === 'work') return t(lang, 'work')
    return place.name
  }

  function openTaxi(place: Place) {
    const dest = place.address.trim() || labelOf(place)
    navigation.navigate('t1', { to: dest || undefined })
  }

  function add() {
    if (!name.trim() || !address.trim()) return
    setPlaces((list) => [...list, { id: `${Date.now()}`, name: name.trim(), address: address.trim(), kind: 'other' }])
    setName('')
    setAddress('')
  }

  const emptyHint =
    lang === 'RU' ? 'Адрес не указан' : lang === 'EN' ? 'No address yet' : 'Manzil kiritilmagan'
  const addTitle = lang === 'RU' ? 'Добавить место' : lang === 'EN' ? 'Add a place' : 'Joy qo‘shish'
  const namePh = lang === 'RU' ? 'Название' : lang === 'EN' ? 'Name' : 'Nomi'
  const addrPh = lang === 'RU' ? 'Адрес' : lang === 'EN' ? 'Address' : 'Manzil'
  const save = lang === 'RU' ? 'Сохранить' : lang === 'EN' ? 'Save' : 'Saqlash'
  const subtitle =
    lang === 'RU'
      ? 'Дом, работа и частые адреса — откройте такси одним нажатием'
      : lang === 'EN'
        ? 'Home, work and frequent places — open taxi in one tap'
        : 'Uy, ish va tez-tez boradigan manzillar — bir bosishda taksi'

  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <StatusBar style={p.dark ? 'light' : 'dark'} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120 }}
      >
        <Text style={{ color: p.ink, fontSize: 27, lineHeight: 33, fontWeight: '700' }}>{t(lang, 'map')}</Text>
        <Text style={{ color: p.muted, fontSize: 14, lineHeight: 18, marginTop: 6 }}>{subtitle}</Text>

        <View style={{ marginTop: 16, gap: 10 }}>
          {places.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => openTaxi(place)}
              accessibilityRole="button"
              accessibilityLabel={labelOf(place)}
              style={{
                backgroundColor: p.card,
                borderRadius: 16,
                padding: 14,
                minHeight: 64,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: place.kind === 'home' ? p.soft : p.field,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: place.kind === 'work' ? 2 : 5,
                    backgroundColor: place.kind === 'other' ? p.muted : p.teal,
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: p.ink, fontSize: 15, fontWeight: '700' }}>{labelOf(place)}</Text>
                <Text numberOfLines={2} style={{ color: p.muted, fontSize: 13, marginTop: 2 }}>
                  {place.address.trim() || emptyHint}
                </Text>
              </View>
              {place.kind === 'other' ? (
                <Pressable
                  onPress={() => setPlaces((list) => list.filter((row) => row.id !== place.id))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove"
                  style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: p.danger, fontWeight: '700', fontSize: 18 }}>×</Text>
                </Pressable>
              ) : null}
            </Pressable>
          ))}
        </View>

        <View style={{ marginTop: 16, backgroundColor: p.card, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: p.ink, fontWeight: '700', marginBottom: 8 }}>{addTitle}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={namePh}
            placeholderTextColor={p.faint}
            style={{ color: p.ink, fontSize: 15, height: 44 }}
          />
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.line }} />
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder={addrPh}
            placeholderTextColor={p.faint}
            style={{ color: p.ink, fontSize: 15, height: 44 }}
          />
          <Pressable
            onPress={add}
            accessibilityRole="button"
            style={{ marginTop: 10, height: 48, borderRadius: 14, backgroundColor: p.teal, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: p.onTeal, fontWeight: '700' }}>{save}</Text>
          </Pressable>
        </View>
      </ScrollView>
      {inDash ? null : <ClientTabs active="c4" />}
    </View>
  )
}
