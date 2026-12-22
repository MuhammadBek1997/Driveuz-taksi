import { create } from 'zustand'
import {
  OrderStatus,
  PartnerOrder,
  Product,
  Role,
  StaffMember,
} from './model'
import { setTokens } from './http'
import {
  acceptPartnerOrder,
  createProduct,
  fetchTestOtp,
  getBalance,
  getPartnerMe,
  listCatalog,
  listPartnerOrders,
  listStaff,
  pauseStore,
  readyPartnerOrder,
  rejectPartnerOrder,
  requestOtp,
  resumeStore,
  setOfferStock,
  verifyPartnerOtp,
  type PartnerMe,
} from './partnerApi'

interface Session {
  phone: string
  role: Role
  name: string
  storeId: string
  storeName: string
  storeAddress: string
}

interface PartnerState {
  session: Session | null
  paused: boolean
  orders: PartnerOrder[]
  products: Product[]
  staff: StaffMember[]
  balance: number
  error: string
  busy: boolean
  challengeId: string | null
  pendingPhone: string
  requestCode: (phone: string) => Promise<void>
  verifyCode: (code: string) => Promise<void>
  logout: () => void
  refresh: () => Promise<void>
  setPaused: (paused: boolean) => Promise<void>
  accept: (id: string) => Promise<void>
  reject: (id: string, reason?: 'out_of_stock' | 'too_busy' | 'closing_soon' | 'other') => Promise<void>
  markReady: (id: string) => Promise<void>
  addProduct: (name: string, price: number) => Promise<void>
  changeStock: (productId: string, delta: number) => Promise<void>
  setStatus: (id: string, status: OrderStatus, rejectReason?: string) => Promise<void>
  togglePicked: (orderId: string, itemId: string) => void
  markMissing: (orderId: string, itemId: string) => void
}

function sessionFrom(me: PartnerMe, phone: string): Session {
  return {
    phone,
    role: me.role,
    name: me.partnerName,
    storeId: me.storeId,
    storeName: me.storeName,
    storeAddress: me.storeAddress,
  }
}

export const usePartner = create<PartnerState>((set, get) => ({
  session: null,
  paused: false,
  orders: [],
  products: [],
  staff: [],
  balance: 0,
  error: '',
  busy: false,
  challengeId: null,
  pendingPhone: '',

  requestCode: async (phone) => {
    set({ busy: true, error: '' })
    try {
      const otp = await requestOtp(phone)
      set({ challengeId: otp.challengeId, pendingPhone: phone, busy: false })
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        const code = await fetchTestOtp(phone)
        if (code) set({ error: `Dev kod: ${code}` })
      }
    } catch (err) {
      set({ busy: false, error: err instanceof Error ? err.message : 'Kod yuborilmadi' })
      throw err
    }
  },

  verifyCode: async (code) => {
    const { challengeId, pendingPhone } = get()
    if (!challengeId) throw new Error('Avval kod so‘rang')
    set({ busy: true, error: '' })
    try {
      const tokens = await verifyPartnerOtp(challengeId, code)
      setTokens(tokens)
      const me = await getPartnerMe()
      set({ session: sessionFrom(me, pendingPhone), paused: Boolean(me.pausedUntil), busy: false, challengeId: null })
      await get().refresh()
    } catch (err) {
      setTokens(null)
      set({ busy: false, error: err instanceof Error ? err.message : 'Kirish amalga oshmadi' })
      throw err
    }
  },

  logout: () => {
    setTokens(null)
    set({ session: null, orders: [], products: [], staff: [], balance: 0, paused: false, challengeId: null })
  },

  refresh: async () => {
    const session = get().session
    if (!session) return
    try {
      const [me, orders, products] = await Promise.all([
        getPartnerMe(),
        listPartnerOrders(),
        listCatalog(session.storeId),
      ])
      let staff: StaffMember[] = []
      let balance = 0
      if (me.role === 'owner') {
        staff = await listStaff().catch(() => [])
      }
      if (me.role !== 'picker') {
        balance = await getBalance().catch(() => 0)
      }
      set({
        session: sessionFrom(me, session.phone),
        paused: Boolean(me.pausedUntil),
        orders,
        products,
        staff,
        balance,
        error: '',
      })
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Ma’lumot yuklanmadi' })
    }
  },

  setPaused: async (paused) => {
    const session = get().session
    if (!session) return
    if (paused) await pauseStore(session.storeId, 30)
    else await resumeStore(session.storeId)
    await get().refresh()
  },

  accept: async (id) => {
    const order = get().orders.find((item) => item.id === id)
    if (!order?.version) return
    await acceptPartnerOrder(id, order.version, 20)
    await get().refresh()
  },

  reject: async (id, reason = 'other') => {
    const order = get().orders.find((item) => item.id === id)
    if (!order?.version) return
    await rejectPartnerOrder(id, order.version, reason)
    await get().refresh()
  },

  markReady: async (id) => {
    const order = get().orders.find((item) => item.id === id)
    if (!order?.version) return
    await readyPartnerOrder(id, order.version)
    await get().refresh()
  },

  addProduct: async (name, price) => {
    const session = get().session
    if (!session) return
    await createProduct({ storeId: session.storeId, name, price })
    await get().refresh()
  },

  changeStock: async (productId, delta) => {
    const session = get().session
    const product = get().products.find((item) => item.id === productId)
    if (!session || !product) return
    await setOfferStock(session.storeId, product, product.stock + delta)
    await get().refresh()
  },

  setStatus: async (id, status) => {
    if (status === 'assembling' || status === 'accepted') await get().accept(id)
    else if (status === 'rejected') await get().reject(id)
    else if (status === 'assembled' || status === 'courier_assigned') await get().markReady(id)
  },

  togglePicked: () => undefined,
  markMissing: () => undefined,
}))

export function hasNewOrder(orders: PartnerOrder[]) {
  return orders.some((order) => order.status === 'created')
}
