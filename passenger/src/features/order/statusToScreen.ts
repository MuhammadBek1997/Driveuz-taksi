import type { OrderStatus } from '../../services/contract'

// Ride stack screens: t4 searching, t5 driver assigned, t6 driver arrived, t7 riding, t8 rate.
export type RideScreen = 't4' | 't5' | 't6' | 't7' | 't8'

// `ended` = the order is over without a trip (cancelled, expired, returned, disputed): go home.
export type RideTarget = RideScreen | 'ended'

export function statusToScreen(status: OrderStatus): RideTarget {
  switch (status) {
    case 'scheduled':
    case 'searching':
      return 't4'
    case 'assigned':
      return 't5'
    case 'arrived':
      return 't6'
    case 'in_progress':
    case 'picked_up':
    case 'arrived_dropoff':
    case 'returning':
      return 't7'
    case 'completed':
      return 't8'
    case 'cancelled':
    case 'expired':
    case 'returned':
    case 'disputed':
      return 'ended'
  }
}
