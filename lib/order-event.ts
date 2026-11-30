import { prisma } from "./prisma"
import { broadcastEvent } from "./events"
import type { OrderEventType, OrderStatus, ShippingStatus } from "@prisma/client"

export async function createOrderEvent(orderId: string, data: {
  type: OrderEventType
  description?: string
  status?: OrderStatus
  shippingStatus?: ShippingStatus
}) {
  const event = await prisma.orderEvent.create({
    data: {
      orderId,
      type: data.type,
      description: data.description,
      status: data.status,
      shippingStatus: data.shippingStatus,
    },
  })

  const broadcastType = data.status
    ? "order_updated"
    : data.shippingStatus
      ? "shipping_updated"
      : "order_created"

  broadcastEvent({
    type: broadcastType,
    data: {
      orderId,
      orderNumber: undefined,
      userId: undefined,
      ...(data.status ? { status: data.status, previousStatus: undefined } : {}),
      ...(data.shippingStatus ? { shippingStatus: data.shippingStatus, previousShippingStatus: undefined } : {}),
      description: data.description,
    },
    timestamp: new Date().toISOString(),
    orderId,
  })

  return event
}