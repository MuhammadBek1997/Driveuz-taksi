import { useEffect } from 'react'
import { useNavigation, useRoute } from '@react-navigation/native'
import { FigmaFrame, Hit } from '../../ui/FigmaFrame'
import { useAuthStore } from '../../store/authStore'

const tabs = (): Hit[] => [
  { x: 8, y: 748, w: 74, h: 78, go: 'c2' },
  { x: 82, y: 748, w: 74, h: 78, go: 'c4' },
  { x: 150, y: 718, w: 90, h: 108, go: 'c1' },
  { x: 232, y: 748, w: 78, h: 78, go: 'm1' },
  { x: 308, y: 748, w: 74, h: 78, go: 'c5' },
]

const back = (go: string): Hit => ({ x: 8, y: 48, w: 56, h: 56, go })
const cta = (go: string, y = 620): Hit => ({ x: 16, y, w: 358, h: 86, go })

type Frame = { image: number; hits: Hit[]; auto?: string; light?: boolean }

export const FRAMES: Record<string, Frame> = {
  a1: { image: require('../../../assets/figma/a1.png'), hits: [], auto: 'a2', light: true },
  a2: { image: require('../../../assets/figma/a2.png'), hits: [{ x: 20, y: 740, w: 350, h: 70, go: 'a3' }] },
  a3: { image: require('../../../assets/figma/a3.png'), hits: [{ x: 20, y: 740, w: 350, h: 70, go: 'a4' }, { x: 220, y: 48, w: 160, h: 40, go: 'a4' }] },
  a4: { image: require('../../../assets/figma/a4.png'), hits: [back('a3'), { x: 16, y: 400, w: 358, h: 90, go: 'a5' }] },
  a5: { image: require('../../../assets/figma/a5.png'), hits: [back('a4'), { x: 16, y: 150, w: 358, h: 90, go: 'a6' }] },
  a6: { image: require('../../../assets/figma/a6.png'), hits: [back('a5'), { x: 16, y: 700, w: 358, h: 90, go: 'a7' }] },
  a7: { image: require('../../../assets/figma/a7.png'), hits: [back('a6'), { x: 16, y: 640, w: 358, h: 160, go: 'a8' }] },
  a8: { image: require('../../../assets/figma/a8.png'), hits: [back('a7'), { x: 16, y: 740, w: 358, h: 70, go: 'a9' }] },
  a9: { image: require('../../../assets/figma/a9.png'), hits: [{ x: 16, y: 740, w: 358, h: 70, go: 'auth' }] },

  c1: {
    image: require('../../../assets/figma/c1.png'),
    hits: [
      { x: 286, y: 58, w: 44, h: 44, go: 'c6' },
      { x: 330, y: 58, w: 44, h: 44, go: 'c5' },
      { x: 16, y: 176, w: 358, h: 130, go: 't1' },
      { x: 16, y: 310, w: 358, h: 170, go: 't1' },
      { x: 16, y: 482, w: 176, h: 146, go: 'p1' },
      { x: 196, y: 482, w: 176, h: 146, go: 'i1' },
      { x: 16, y: 628, w: 358, h: 70, go: 'y1' },
      { x: 16, y: 704, w: 260, h: 40, go: 't1' },
      ...tabs(),
    ],
  },
  c2: { image: require('../../../assets/figma/c2.png'), hits: [{ x: 16, y: 170, w: 358, h: 380, go: 'c3' }, ...tabs()] },
  c3: { image: require('../../../assets/figma/c3.png'), hits: [back('c2'), { x: 16, y: 560, w: 358, h: 80, go: 'c6' }, ...tabs()] },
  c4: { image: require('../../../assets/figma/c4.png'), hits: [{ x: 12, y: 590, w: 366, h: 150, go: 'm2' }, ...tabs()] },
  c5: {
    image: require('../../../assets/figma/c5.png'),
    hits: [
      { x: 16, y: 270, w: 358, h: 160, go: 'c8' },
      { x: 16, y: 438, w: 358, h: 80, go: 'c6' },
      { x: 16, y: 518, w: 358, h: 80, go: 'c7' },
      { x: 16, y: 604, w: 358, h: 56, go: 'logout' },
      ...tabs(),
    ],
  },
  c6: { image: require('../../../assets/figma/c6.png'), hits: [back('c5'), ...tabs()] },
  c7: { image: require('../../../assets/figma/c7.png'), hits: [back('c5'), ...tabs()] },
  c8: { image: require('../../../assets/figma/c8.png'), hits: [back('c5'), ...tabs()] },

  t1: { image: require('../../../assets/figma/t1.png'), hits: [back('c1'), { x: 16, y: 150, w: 358, h: 520, go: 't2' }, ...tabs()] },
  t2: { image: require('../../../assets/figma/t2.png'), hits: [back('t1'), cta('t3'), ...tabs()] },
  t3: { image: require('../../../assets/figma/t3.png'), hits: [back('t2'), cta('t4'), ...tabs()] },
  t4: { image: require('../../../assets/figma/t4.png'), hits: [back('t3'), cta('t5'), ...tabs()] },
  t5: { image: require('../../../assets/figma/t5.png'), hits: [back('t4'), cta('t6'), { x: 16, y: 560, w: 120, h: 50, go: 't9' }, ...tabs()] },
  t6: { image: require('../../../assets/figma/t6.png'), hits: [back('t5'), cta('t7', 660), ...tabs()] },
  t7: { image: require('../../../assets/figma/t7.png'), hits: [cta('t8'), ...tabs()] },
  t8: { image: require('../../../assets/figma/t8.png'), hits: [cta('c1', 660), ...tabs()] },
  t9: { image: require('../../../assets/figma/t9.png'), hits: [back('t5'), { x: 16, y: 740, w: 358, h: 70, go: 'c1' }] },

  p1: { image: require('../../../assets/figma/p1.png'), hits: [back('c1'), cta('p2', 680)] },
  p2: { image: require('../../../assets/figma/p2.png'), hits: [back('p1'), cta('p3', 680)] },
  p3: { image: require('../../../assets/figma/p3.png'), hits: [back('p2'), cta('p4', 680)] },
  p4: { image: require('../../../assets/figma/p4.png'), hits: [back('p3'), cta('p5', 680)] },
  p5: { image: require('../../../assets/figma/p5.png'), hits: [cta('c1', 680)] },

  i1: { image: require('../../../assets/figma/i1.png'), hits: [back('c1'), cta('i2', 680)] },
  i2: { image: require('../../../assets/figma/i2.png'), hits: [back('i1'), { x: 16, y: 160, w: 358, h: 500, go: 'i3' }] },
  i3: { image: require('../../../assets/figma/i3.png'), hits: [back('i2'), cta('i4', 680)] },
  i4: { image: require('../../../assets/figma/i4.png'), hits: [back('i3'), cta('i5', 680)] },
  i5: { image: require('../../../assets/figma/i5.png'), hits: [back('i4'), cta('c1', 680)] },

  m1: {
    image: require('../../../assets/figma/m1.png'),
    hits: [
      { x: 320, y: 52, w: 52, h: 48, go: 's1' },
      { x: 16, y: 310, w: 116, h: 130, go: 'm2' },
      { x: 136, y: 310, w: 116, h: 130, go: 'd1' },
      { x: 256, y: 310, w: 118, h: 130, go: 'm3' },
      { x: 16, y: 448, w: 116, h: 130, go: 'j1' },
      { x: 136, y: 448, w: 116, h: 130, go: 'x1' },
      { x: 256, y: 448, w: 118, h: 130, go: 'm3' },
      ...tabs(),
    ],
  },
  m2: { image: require('../../../assets/figma/m2.png'), hits: [back('m1'), { x: 16, y: 180, w: 358, h: 480, go: 's1' }, ...tabs()] },
  m3: { image: require('../../../assets/figma/m3.png'), hits: [back('m1'), { x: 16, y: 160, w: 358, h: 500, go: 'm4' }, ...tabs()] },
  m4: { image: require('../../../assets/figma/m4.png'), hits: [back('m3'), cta('s1'), ...tabs()] },
  d1: { image: require('../../../assets/figma/d1.png'), hits: [back('m1'), { x: 16, y: 180, w: 358, h: 420, go: 'd3' }, { x: 300, y: 52, w: 70, h: 44, go: 'd2' }] },
  d2: { image: require('../../../assets/figma/d2.png'), hits: [back('d1'), cta('d3', 680)] },
  d3: { image: require('../../../assets/figma/d3.png'), hits: [back('d1'), cta('s1', 680)] },
  j1: { image: require('../../../assets/figma/j1.png'), hits: [back('m1'), { x: 16, y: 180, w: 358, h: 480, go: 's1' }] },
  x1: { image: require('../../../assets/figma/x1.png'), hits: [back('m1'), { x: 16, y: 180, w: 358, h: 480, go: 's1' }] },
  s1: { image: require('../../../assets/figma/s1.png'), hits: [back('m1'), cta('s2', 680)] },
  s2: { image: require('../../../assets/figma/s2.png'), hits: [back('s1'), cta('s3', 680)] },
  s3: { image: require('../../../assets/figma/s3.png'), hits: [cta('s4', 680)] },
  s4: { image: require('../../../assets/figma/s4.png'), hits: [cta('s5', 640)] },
  s5: { image: require('../../../assets/figma/s5.png'), hits: [cta('m1', 680)] },

  y1: { image: require('../../../assets/figma/y1.png'), hits: [back('c1'), cta('y2', 680)] },
  y2: { image: require('../../../assets/figma/y2.png'), hits: [back('y1'), { x: 16, y: 160, w: 358, h: 520, go: 'y3' }] },
  y3: { image: require('../../../assets/figma/y3.png'), hits: [back('y2'), cta('c1', 680)] },
}

export function FrameScreen() {
  const route = useRoute()
  const navigation = useNavigation<any>()
  const setAuth = useAuthStore((s) => s.setAuth)
  const logout = useAuthStore((s) => s.logout)
  const spec = FRAMES[route.name]
  useEffect(() => {
    if (!spec?.auto) return
    const id = setTimeout(() => navigation.replace(spec.auto), 1100)
    return () => clearTimeout(id)
  }, [navigation, spec])
  if (!spec) return null
  return (
    <FigmaFrame
      source={spec.image}
      hits={spec.hits}
      light={spec.light}
      onGo={(go) => {
        if (go === 'auth') {
          if (__DEV__) setAuth('demo', { id: 'eldor', name: 'Eldor Komilov', phone: '+998 90 123 45 67' })
          return
        }
        if (go === 'logout') {
          logout()
          return
        }
        navigation.navigate(go)
      }}
    />
  )
}
