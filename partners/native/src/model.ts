export type Role = 'picker' | 'manager' | 'owner'

export type OrderStatus =
  | 'created'
  | 'accepted'
  | 'assembling'
  | 'assembled'
  | 'courier_assigned'
  | 'picked_up'
  | 'rejected'

export interface OrderItem {
  id: string
  title: string
  qty: number
  price: number
  picked: boolean
  missing: boolean
}

export interface PartnerOrder {
  id: string
  number: string
  status: OrderStatus
  clientName: string
  total: number
  minutesAgo: number
  comment?: string
  substitution: 'call_me' | 'replace_similar' | 'remove'
  items: OrderItem[]
  rejectReason?: string
  version?: number
  rawState?: string
  courierLabel?: string
}

export interface Product {
  id: string
  title: string
  price: number
  stock: number
  unit: string
  offerVersion?: number
}

export interface StaffMember {
  id: string
  name: string
  role: Role
  phone: string
}

export const STORE_NAME = 'Baraka do‘koni'
export const STORE_CITY = 'Yangiyer'

export const ROLE_LABEL: Record<Role, string> = {
  picker: 'Yig‘uvchi',
  manager: 'Menejer',
  owner: 'Egasi',
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  created: 'Yangi',
  accepted: 'Qabul qilindi',
  assembling: 'Yig‘ilmoqda',
  assembled: 'Yig‘ildi',
  courier_assigned: 'Kuryer kelyapti',
  picked_up: 'Kuryerga berildi',
  rejected: 'Rad etildi',
}

export const SUBSTITUTION_LABEL = {
  call_me: 'O‘rniga qo‘yishdan oldin qo‘ng‘iroq',
  replace_similar: 'O‘xshashiga almashtirish mumkin',
  remove: 'Bo‘lmasa olib tashlansin',
}

export function som(value: number) {
  return `${value.toLocaleString('uz-UZ')} so‘m`
}

export const seedOrders = (): PartnerOrder[] => [
  {
    id: 'o1',
    number: '48213',
    status: 'created',
    clientName: 'Mijoz',
    total: 57000,
    minutesAgo: 1,
    comment: 'Nonni alohida soling',
    substitution: 'call_me',
    items: [
      { id: 'i1', title: 'Non', qty: 2, price: 4000, picked: false, missing: false },
      { id: 'i2', title: 'Sut 1L', qty: 1, price: 14000, picked: false, missing: false },
      { id: 'i3', title: 'Guruch 1kg', qty: 1, price: 18000, picked: false, missing: false },
      { id: 'i4', title: 'Tuxum 10', qty: 1, price: 17000, picked: false, missing: false },
    ],
  },
  {
    id: 'o2',
    number: '48202',
    status: 'assembling',
    clientName: 'Mijoz',
    total: 46000,
    minutesAgo: 12,
    substitution: 'replace_similar',
    items: [
      { id: 'i5', title: 'Somsa', qty: 4, price: 8000, picked: true, missing: false },
      { id: 'i6', title: 'Choy 100g', qty: 1, price: 14000, picked: false, missing: false },
    ],
  },
  {
    id: 'o3',
    number: '48190',
    status: 'courier_assigned',
    clientName: 'Mijoz',
    total: 32000,
    minutesAgo: 28,
    substitution: 'remove',
    items: [
      { id: 'i7', title: 'Suv 1.5L', qty: 2, price: 5000, picked: true, missing: false },
      { id: 'i8', title: 'Yog‘ 1L', qty: 1, price: 22000, picked: true, missing: false },
    ],
  },
]

export const seedProducts = (): Product[] => [
  { id: 'p1', title: 'Non', price: 4000, stock: 40, unit: 'dona' },
  { id: 'p2', title: 'Sut 1L', price: 14000, stock: 18, unit: 'dona' },
  { id: 'p3', title: 'Guruch 1kg', price: 18000, stock: 12, unit: 'qop' },
  { id: 'p4', title: 'Tuxum 10', price: 17000, stock: 9, unit: 'quti' },
  { id: 'p5', title: 'Suv 1.5L', price: 5000, stock: 60, unit: 'dona' },
]

export const seedStaff = (): StaffMember[] => [
  { id: 's1', name: 'Dilshod Karimov', role: 'picker', phone: '+998 90 111 22 33' },
  { id: 's2', name: 'Madina Aliyeva', role: 'manager', phone: '+998 93 444 55 66' },
  { id: 's3', name: 'Aziz Rahimov', role: 'owner', phone: '+998 97 777 88 99' },
]
