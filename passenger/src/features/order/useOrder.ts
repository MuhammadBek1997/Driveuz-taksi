import { skipToken, useQuery } from '@tanstack/react-query'
import { isFinalStatus, type Order } from '../../services/contract'
import { getActiveOrders, getOrder } from '../../services/orders'
import { queryClient } from '../../services/queryClient'

// No contract WebSocket on staging yet (TODO(staging-drift: G-08, G-09)): poll while the order is live.
export const ORDER_POLL_MS = 4_000

export const orderKey = (orderId: string) => ['order', orderId] as const

export function useOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: ['order', orderId ?? ''],
    queryFn: orderId ? ({ signal }) => getOrder(orderId, signal) : skipToken,
    refetchInterval: (query) => {
      const order = query.state.data
      return order && isFinalStatus(order.status) ? false : ORDER_POLL_MS
    },
    staleTime: 0,
    retry: 2,
  })
}

// Apply a server response (create/cancel) to the cache so screens see it without waiting for the next poll.
export function putOrder(order: Order) {
  queryClient.setQueryData(orderKey(order.id), order)
}

export function cachedOrder(orderId: string): Order | undefined {
  return queryClient.getQueryData<Order>(orderKey(orderId))
}

export async function fetchActiveOrder(): Promise<Order | null> {
  const orders = await getActiveOrders()
  const taxi = orders.find((order) => order.type === 'taxi' && !isFinalStatus(order.status))
  if (taxi) putOrder(taxi)
  return taxi ?? null
}
