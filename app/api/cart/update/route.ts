import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { broadcastEvent } from "@/lib/events"
import { resolveCartId } from "@/lib/cart"

export async function POST(req: Request) {
  const user = await getApiUser()
  const cartId = await resolveCartId()

  const { cartItemId, quantity } = await readBody(req)
  if (!cartItemId) {
    return apiError("cartItemId is required")
  }
  const qty = Math.max(1, Number(quantity) || 1)

  const item = await prisma.cartItem.findUnique({
    where: { id: cartItemId },
    include: { variant: true },
  })
  if (!item || item.cartId !== cartId) {
    return apiError("Item not found", 404)
  }

  let stock = 0
  if (item.variant) {
    stock = item.variant.stock
  } else {
    const product = await prisma.product.findUnique({ where: { id: item.productId } })
    stock = product?.stock ?? 0
  }

  if (stock < qty) {
    return apiError(`Only ${stock} item(s) left in stock`, 400)
  }

  await prisma.cartItem.update({
    where: { id: cartItemId },
    data: { quantity: qty },
  })

  if (user) {
    broadcastEvent({
      type: "cart_updated",
      data: {
        userId: user.id,
        cartItemId,
        action: "updated",
        productId: item.productId,
        quantity: qty,
      },
      timestamp: new Date().toISOString(),
    }, { toUserIds: [user.id] })
  }

  return apiJson({ success: true })
}