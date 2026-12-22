import { ORDER_STATUSES, type OrderStatus } from '../services/contract'
import { statusToScreen, type RideTarget } from '../features/order/statusToScreen'

const EXPECTED: Record<OrderStatus, RideTarget> = {
  scheduled: 't4',
  searching: 't4',
  assigned: 't5',
  arrived: 't6',
  in_progress: 't7',
  picked_up: 't7',
  arrived_dropoff: 't7',
  returning: 't7',
  completed: 't8',
  cancelled: 'ended',
  expired: 'ended',
  returned: 'ended',
  disputed: 'ended',
}

describe('statusToScreen', () => {
  it.each(ORDER_STATUSES)('maps %s', (status) => {
    expect(statusToScreen(status)).toBe(EXPECTED[status])
  })
})
