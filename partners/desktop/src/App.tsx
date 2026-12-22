import { useEffect, useState } from 'react'
import {
  PartnerOrder,
  ROLE_LABEL,
  som,
  STATUS_LABEL,
} from './model'
import { setTokens } from './http'
import {
  acceptPartnerOrder,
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
import type { Product, Role, StaffMember } from './model'

interface Session {
  phone: string
  role: Role
  name: string
  storeId: string
  storeName: string
  storeAddress: string
}

function digitsPhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('998')) return `+${digits}`
  return `+998${digits.slice(-9)}`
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

export function useDesktopPartner() {
  const [session, setSession] = useState<Session | null>(null)
  const [paused, setPaused] = useState(false)
  const [orders, setOrders] = useState<PartnerOrder[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [balance, setBalance] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [pendingPhone, setPendingPhone] = useState('')

  async function refresh(current = session) {
    if (!current) return
    try {
      const [me, nextOrders, nextProducts] = await Promise.all([
        getPartnerMe(),
        listPartnerOrders(),
        listCatalog(current.storeId),
      ])
      const nextStaff = me.role === 'owner' ? await listStaff().catch(() => []) : []
      const nextBalance = me.role === 'picker' ? 0 : await getBalance().catch(() => 0)
      setSession(sessionFrom(me, current.phone))
      setPaused(Boolean(me.pausedUntil))
      setOrders(nextOrders)
      setProducts(nextProducts)
      setStaff(nextStaff)
      setBalance(nextBalance)
      setSelectedId((id) => id ?? nextOrders[0]?.id ?? null)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ma’lumot yuklanmadi')
    }
  }

  async function sendCode(phone: string) {
    setBusy(true)
    setError('')
    try {
      const otp = await requestOtp(phone)
      setChallengeId(otp.challengeId)
      setPendingPhone(phone)
      if (import.meta.env.DEV) {
        const code = await fetchTestOtp(phone)
        if (code) setError(`Dev kod: ${code}`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kod yuborilmadi')
      throw err
    } finally {
      setBusy(false)
    }
  }

  async function enter(code: string) {
    if (!challengeId) throw new Error('Avval kod so‘rang')
    setBusy(true)
    setError('')
    try {
      const tokens = await verifyPartnerOtp(challengeId, code)
      setTokens(tokens)
      const me = await getPartnerMe()
      const next = sessionFrom(me, pendingPhone)
      setSession(next)
      setChallengeId(null)
      await refresh(next)
    } catch (err) {
      setTokens(null)
      setError(err instanceof Error ? err.message : 'Kirish amalga oshmadi')
      throw err
    } finally {
      setBusy(false)
    }
  }

  async function setStorePaused(next: boolean) {
    if (!session) return
    if (next) await pauseStore(session.storeId, 30)
    else await resumeStore(session.storeId)
    await refresh()
  }

  async function accept(id: string) {
    const order = orders.find((item) => item.id === id)
    if (!order?.version) return
    await acceptPartnerOrder(id, order.version, 20)
    await refresh()
  }

  async function reject(id: string) {
    const order = orders.find((item) => item.id === id)
    if (!order?.version) return
    await rejectPartnerOrder(id, order.version, 'other')
    await refresh()
  }

  async function markReady(id: string) {
    const order = orders.find((item) => item.id === id)
    if (!order?.version) return
    await readyPartnerOrder(id, order.version)
    await refresh()
  }

  async function changeStock(productId: string, delta: number) {
    if (!session) return
    const product = products.find((item) => item.id === productId)
    if (!product) return
    await setOfferStock(session.storeId, product, Math.max(0, product.stock + delta))
    await refresh()
  }

  function logout() {
    setTokens(null)
    setSession(null)
    setOrders([])
    setProducts([])
    setStaff([])
    setBalance(0)
    setSelectedId(null)
  }

  return {
    session,
    paused,
    orders,
    products,
    staff,
    balance,
    selectedId,
    error,
    busy,
    challengeId,
    setSelectedId,
    sendCode,
    enter,
    logout,
    refresh,
    setStorePaused,
    accept,
    reject,
    markReady,
    changeStock,
  }
}

export type DesktopState = ReturnType<typeof useDesktopPartner>

export function App() {
  const state = useDesktopPartner()
  const fresh = state.orders.some((order) => order.status === 'created')

  useEffect(() => {
    if (!state.session) return
    void state.refresh()
    const timer = window.setInterval(() => { void state.refresh() }, 5000)
    return () => window.clearInterval(timer)
  }, [state.session?.storeId])

  useEffect(() => {
    if (!state.session || !fresh || state.paused) return
    const beep = () => {
      const ctx = new AudioContext()
      const tone = ctx.createOscillator()
      const gain = ctx.createGain()
      tone.frequency.value = 880
      gain.gain.value = 0.08
      tone.connect(gain)
      gain.connect(ctx.destination)
      tone.start()
      tone.stop(ctx.currentTime + 0.25)
      window.setTimeout(() => void ctx.close(), 400)
      window.partnerDesktop?.notify('Yangi buyurtma', 'Qabul qilmaguncha signal qayta-qayta yangraydi')
    }
    beep()
    const timer = window.setInterval(beep, 30000)
    return () => window.clearInterval(timer)
  }, [state.session, fresh, state.paused])

  if (!state.session) return <Login state={state} />
  return <Desk state={state} />
}

function Login({ state }: { state: DesktopState }) {
  const [phone, setPhone] = useState('90 123 45 67')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'phone' | 'code'>('phone')

  async function send() {
    if (phone.replace(/\D/g, '').length < 9) {
      return
    }
    try {
      await state.sendCode(digitsPhone(phone))
      setStep('code')
    } catch {
      // xato state.error da
    }
  }

  async function enter() {
    if (code.trim().length < 6) return
    await state.enter(code.trim())
  }

  return (
    <main className="login">
      <h1>Zoomer Hamkor</h1>
      <p>Xodim telefoni bilan kiring. Lavozim serverdan keladi.</p>
      {step === 'phone' ? (
        <label>
          Telefon
          <span className="phone">
            <b>+998</b>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} />
          </span>
          <button onClick={() => { void send() }} disabled={state.busy}>Kod yuborish</button>
        </label>
      ) : (
        <label>
          SMS kod
          <input value={code} maxLength={6} onChange={(event) => setCode(event.target.value)} />
          <button onClick={() => { void enter() }} disabled={state.busy}>Kirish</button>
        </label>
      )}
      {state.error ? <p className="error">{state.error}</p> : null}
    </main>
  )
}

function Desk({ state }: { state: DesktopState }) {
  const selected = state.orders.find((order) => order.id === state.selectedId) ?? null
  const role = state.session?.role ?? 'picker'
  const fresh = state.orders.some((order) => order.status === 'created')

  return (
    <div className="desk">
      <header>
        <div>
          <strong>Zoomer Hamkor</strong>
          <span>
            {state.session?.storeName} · {state.session?.name} · {ROLE_LABEL[role]}
          </span>
        </div>
        <div className="header-actions">
          {role !== 'picker' ? (
            <button onClick={() => { void state.setStorePaused(!state.paused) }}>
              {state.paused ? 'Do‘konni ochish' : 'Pauza'}
            </button>
          ) : null}
          <button onClick={state.logout}>Chiqish</button>
        </div>
      </header>
      {state.error ? <div className="banner warn">{state.error}</div> : null}
      {state.paused ? <div className="banner warn">Do‘kon pauzada. Yangi buyurtma qabul qilinmaydi.</div> : null}
      {fresh && !state.paused ? (
        <div className="banner alert">Yangi buyurtma. Qabul qilmaguncha signal har 30 soniyada yangraydi.</div>
      ) : null}
      <div className="body">
        <aside>
          {state.orders.length === 0 ? <p className="muted">Hozircha buyurtma yo‘q</p> : null}
          {state.orders.map((order) => (
            <button
              key={order.id}
              className={order.id === selected?.id ? 'order on' : 'order'}
              onClick={() => state.setSelectedId(order.id)}
            >
              <b>#{order.number}</b>
              <span>{STATUS_LABEL[order.status]}</span>
              <small>
                {order.items.length} ta · {som(order.total)}
              </small>
            </button>
          ))}
        </aside>
        <section>{selected ? <OrderCard order={selected} state={state} /> : <p>Buyurtma tanlang</p>}</section>
        <aside className="side">
          {role !== 'picker' ? (
            <>
              <h2>Qoldiq</h2>
              {state.products.map((product) => (
                <div key={product.id} className="stock">
                  <span>
                    {product.title}
                    <small>
                      {product.stock} {product.unit}
                    </small>
                  </span>
                  <button onClick={() => { void state.changeStock(product.id, -1) }}>−</button>
                  <button onClick={() => { void state.changeStock(product.id, 1) }}>+</button>
                </div>
              ))}
            </>
          ) : (
            <p className="muted">Yig‘uvchi katalogni o‘zgartirmaydi.</p>
          )}
          {role === 'owner' ? (
            <>
              <h2>Xodimlar</h2>
              {state.staff.map((person) => (
                <p key={person.id}>
                  {person.name}
                  <small>
                    {ROLE_LABEL[person.role]} · {person.phone}
                  </small>
                </p>
              ))}
              <h2>Hisob</h2>
              <p>
                {som(state.balance)}
                <small>Hamkor balansi</small>
              </p>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

function OrderCard({ order, state }: { order: PartnerOrder; state: DesktopState }) {
  return (
    <article>
      <h2>#{order.number}</h2>
      <p>{STATUS_LABEL[order.status]}</p>
      {order.comment ? <p className="muted">{order.comment}</p> : null}
      {order.courierLabel ? <p>{order.courierLabel}</p> : null}
      <ul>
        {order.items.map((item) => (
          <li key={item.id}>
            <span>
              {item.title} × {item.qty}
              <small>{som(item.price)}</small>
            </span>
          </li>
        ))}
      </ul>
      {order.status === 'created' ? (
        <div className="actions">
          <button className="primary" onClick={() => { void state.accept(order.id) }}>
            Qabul qilish
          </button>
          <button className="danger" onClick={() => { void state.reject(order.id) }}>
            Rad etish
          </button>
        </div>
      ) : null}
      {order.status === 'assembling' || order.status === 'accepted' ? (
        <button className="primary" onClick={() => { void state.markReady(order.id) }}>
          Tayyor
        </button>
      ) : null}
    </article>
  )
}
