import { cookies } from "next/headers"
import jwt from "jsonwebtoken"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import { readBody } from "@/lib/api"
import { createOrderEvent } from "@/lib/order-event"
import type { OrderEventType, OrderStatus, ShippingStatus } from "@prisma/client"

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me"

async function requireAdmin() {
  try {
    const token = (await cookies()).get("token")?.value
    if (!token) return null
    const payload = jwt.verify(token, JWT_SECRET) as { role: string }
    return payload.role === "ADMIN" ? payload : null
  } catch {
    return null
  }
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin()
  if (!admin) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 })
  }
  const { id } = await params
  const body = await readBody(_req)
  const { status, shippingStatus } = body

  const data: { status?: OrderStatus; shippingStatus?: ShippingStatus } = {}
  if (status) data.status = status as OrderStatus
  if (shippingStatus) data.shippingStatus = shippingStatus as ShippingStatus

  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) {
    return new Response(JSON.stringify({ error: "Order not found" }), { status: 404 })
  }

  await prisma.order.update({ where: { id }, data })

  if (status) {
    await createOrderEvent(order.id, {
      type: "STATUS_CHANGED",
      status,
      userId: order.userId ?? undefined,
      description: `Order status changed from ${order.status} to ${status}`,
    })
  }

  if (shippingStatus) {
    let type: OrderEventType = "STATUS_CHANGED"
    if (shippingStatus === "SHIPPED") type = "SHIPPED"
    if (shippingStatus === "DELIVERED") type = "DELIVERED"
    if (shippingStatus === "CANCELLED") type = "CANCELLED"
    await createOrderEvent(order.id, {
      type,
      shippingStatus,
      userId: order.userId ?? undefined,
      description: `Shipping status changed to ${shippingStatus}`,
    })
  }

  return NextResponse.json({ success: true })
}
