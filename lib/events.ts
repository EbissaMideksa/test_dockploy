export type EventType =
  | "order_created"
  | "order_updated"
  | "payment_completed"
  | "payment_failed"
  | "shipping_updated"
  | "cart_updated"
  | "product_updated"
  | "stock_updated"
  | "auth_login"
  | "auth_logout"

export interface AppEvent {
  type: EventType
  data: unknown
  timestamp: string
  orderId?: string
}

interface ClientConnection {
  write: (data: string) => void
  close: () => void
  userId: string | null
  isAdmin: boolean
}

let eventIdCounter = 0
const clients: Set<ClientConnection> = new Set()

/**
 * Broadcast an event to a targeted audience.
 *
 * - `toAdmins`: send to every admin client
 * - `toUserIds`: send to clients belonging to these user ids
 * - When neither is provided, sends to all connected clients (backward compatible)
 *
 * Order/payment notifications should use `toUserIds: [order.userId]` plus
 * `toAdmins: true` so they reach the stakeholder (order owner) and admins only.
 */
export function broadcastEvent(
  event: AppEvent,
  opts: { toAdmins?: boolean; toUserIds?: string[] } = {}
) {
  const payload = `id: ${++eventIdCounter}\n` +
    `event: ${event.type}\n` +
    `data: ${JSON.stringify(event.data)}\n\n`

  const targetUserIds = new Set(opts.toUserIds ?? [])

  for (const client of clients) {
    let shouldSend = false
    if (!opts.toAdmins && !opts.toUserIds?.length) {
      shouldSend = true // backward compatible: broadcast to everyone
    } else {
      if (opts.toAdmins && client.isAdmin) shouldSend = true
      if (client.userId && targetUserIds.has(client.userId)) shouldSend = true
    }

    if (shouldSend) {
      try {
        client.write(payload)
      } catch {
        clients.delete(client)
      }
    }
  }
}

export function registerClient(
  write: (data: string) => void,
  close: () => void,
  userId: string | null = null,
  isAdmin: boolean = false
) {
  const client: ClientConnection = { write, close, userId, isAdmin }
  clients.add(client)

  return () => {
    clients.delete(client)
    close()
  }
}

export function getClientCount() {
  return clients.size
}
