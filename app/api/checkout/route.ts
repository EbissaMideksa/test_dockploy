import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { broadcastEvent } from "@/lib/events"
import { decrementStockForItem } from "@/lib/stock"
import { resolveCartId } from "@/lib/cart"
import { createOrderEvent } from "@/lib/order-event"

export async function POST(req: Request) {
  const user = await getApiUser()
  const cartId = await resolveCartId()

  const { phoneNumber, shippingAddress, couponCode, addressId } = await readBody(req)
  const phone = phoneNumber || null
  const shipping = shippingAddress || null

  const selectedAddressId: string | null = addressId || null
  if (selectedAddressId && user) {
    const addr = await prisma.address.findUnique({ where: { id: selectedAddressId } })
    if (!addr || addr.userId !== user.id) {
      return apiError("Address not found", 404)
    }
  }

  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: {
          product: true,
          variant: true,
        },
      },
    },
  })
  if (!cart || cart.items.length === 0) {
    return apiError("Cart is empty", 400)
  }

  let total = 0
  for (const item of cart.items) {
    if (!item.product.isActive) {
      return apiError(`Product "${item.product.name}" is unavailable`, 400)
    }

    const unitPrice = item.variant?.price ?? item.product.price
    total += Number(unitPrice) * item.quantity

    if (item.variant) {
      if (item.variant.stock < item.quantity) {
        return apiError(
          `Only ${item.variant.stock} item(s) of "${item.product.name}" (${item.variant.color}/${item.variant.size}) left in stock`,
          400
        )
      }
    } else if (item.product.stock < item.quantity) {
      return apiError(`Only ${item.product.stock} item(s) of "${item.product.name}" left in stock`, 400)
    }
  }

  const subtotal = total
  let couponDiscount = 0
  let resolvedCouponCode: string | null = null
  if (couponCode) {
    const coupon = await prisma.coupon.findFirst({
      where: { code: { equals: couponCode, mode: "insensitive" } },
    })
    if (!coupon || !coupon.isActive) {
      return apiError("Invalid coupon code", 400)
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return apiError("Coupon has expired", 400)
    }
    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      return apiError("Coupon usage limit reached", 400)
    }
    if (
      coupon.minOrderAmount !== null &&
      subtotal < Number(coupon.minOrderAmount)
    ) {
      return apiError(`Minimum order amount ${coupon.minOrderAmount} required`, 400)
    }
    const couponValue = Number(coupon.value)
    const maxDiscount = coupon.maxDiscount !== null ? Number(coupon.maxDiscount) : null
    if (coupon.type === "FIXED") {
      couponDiscount = Math.min(couponValue, subtotal)
    } else {
      couponDiscount = (subtotal * couponValue) / 100
      if (maxDiscount !== null) couponDiscount = Math.min(couponDiscount, maxDiscount)
    }
    couponDiscount = Math.round(couponDiscount * 100) / 100
    resolvedCouponCode = coupon.code
  }

  total = Math.round((subtotal - couponDiscount) * 100) / 100

  const orderNumber =
    "ORD-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase()

  const order = await prisma.order.create({
    data: {
      orderNumber,
      userId: user?.id ?? null,
      total,
      status: "PENDING",
      shippingAddress: shipping,
      shippingMethod: shipping ? "REMOTE" : "PICKUP",
      addressId: selectedAddressId,
      couponCode: resolvedCouponCode,
      discountAmount: couponDiscount || null,
      items: {
        create: cart.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.variant?.price ?? item.product.price,
        })),
      },
      payment: {
        create: {
          method: "TELEBIRR",
          amount: total,
          status: "PENDING",
          phoneNumber: phone,
          reference: "TB-" + Date.now().toString(36),
        },
      },
    },
    include: { items: true, payment: true },
  })

  if (resolvedCouponCode) {
    await prisma.coupon.update({
      where: { code: resolvedCouponCode },
      data: { usedCount: { increment: 1 } },
    })
  }

  await createOrderEvent(order.id, {
    type: "ORDER_PLACED",
    status: order.status,
    description: `Order ${order.orderNumber} placed`,
  })

  for (const item of cart.items) {
    await decrementStockForItem({
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
    })
  }

  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } })

  broadcastEvent({
    type: "order_created",
    data: {
      orderNumber: order.orderNumber,
      orderId: order.id,
      userId: order.userId,
      total: Number(order.total),
      status: order.status,
    },
    timestamp: new Date().toISOString(),
    orderId: order.id,
  }, { toAdmins: true, ...(order.userId ? { toUserIds: [order.userId] } : {}) })

  return apiJson({ success: true, order }, 201)
}