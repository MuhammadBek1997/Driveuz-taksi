import { useEffect, useRef, useState } from 'react'
import { ScrollView, View, type ScrollViewInstance } from 'react-native'
import { ClientTabs, HistoryScreen, ProfileScreen } from './Client'
import { HomeScreen } from './Home'
import { MapScreen } from './MapScreen'
import { MarketHomeScreen } from './Market'
import { DashProvider, TAB_ORDER, useDash } from '../../store/dashStore'
import { useResumeActiveOrder } from './Ride'

const PAGES = [HistoryScreen, MapScreen, HomeScreen, MarketHomeScreen, ProfileScreen]

function Board({ width, height }: { width: number; height: number }) {
  const index = useDash((s) => s.index)
  const source = useDash((s) => s.source)
  const ref = useRef<ScrollViewInstance>(null)
  const [offset] = useState(() => ({ x: useDash.getState().index * width, y: 0 }))

  useEffect(() => {
    ref.current?.scrollTo({ x: index * width, animated: source === 'tab' })
  }, [index, source, width])

  return (
    <>
      <ScrollView
        ref={ref}
        horizontal
        scrollEnabled={false}
        nestedScrollEnabled
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        contentOffset={offset}
        style={{ width, height }}
      >
        {PAGES.map((Page, page) => (
          <View key={TAB_ORDER[page]} style={{ width, height }}>
            <Page />
          </View>
        ))}
      </ScrollView>
      <ClientTabs active={TAB_ORDER[index]} />
    </>
  )
}

export function Dashboard() {
  useResumeActiveOrder()
  const [box, setBox] = useState({ width: 0, height: 0 })
  return (
    <DashProvider value>
      <View
        style={{ flex: 1 }}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout
          setBox((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
        }}
      >
        {box.width > 0 ? <Board width={box.width} height={box.height} /> : null}
      </View>
    </DashProvider>
  )
}
