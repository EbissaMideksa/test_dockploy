import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { broadcastEvent } from "@/lib/events"
import { resolveCartId } from "@/lib/cart"

export async function POST(req: Request) {
  const user = await getApiUser()
  const cartId = await resolveCartId()

  const { productId, variantId, quantity } = await readBody(req)
  if (!productId) {
    return apiError("productId is required")
  }
  const qty = Math.max(1, Number(quantity) || 1)

  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { _count: { select: { variants: true } } },
  })
  if (!product || !product.isActive) {
    return apiError("Product not found", 404)
  }

  const hasVariants = product._count.variants > 0

  if (hasVariants && !variantId) {
    return apiError("Please select a variant for this product", 400)
  }

  if (variantId && !hasVariants) {
    return apiError("This product does not have variants", 400)
  }

  let stock = product.stock
  if (variantId) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } })
    if (!variant || variant.productId !== productId) {
      return apiError("Variant not found", 404)
    }
    stock = variant.stock
  }
  if (stock < qty) {
    return apiError(`Only ${stock} item(s) left in stock`, 400)
  }

  const cart = await prisma.cart.findUnique({ where: { id: cartId } })
  if (!cart) {
    return apiError("Cart not found", 404)
  }

  const existing = await prisma.cartItem.findFirst({
    where: { cartId: cart.id, productId, variantId },
  })
  if (existing) {
    const newQty = existing.quantity + qty
    if (stock < newQty) {
      return apiError(`Only ${stock} item(s) left in stock`, 400)
    }
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: newQty },
    })
  } else {
    await prisma.cartItem.create({
      data: { cartId: cart.id, productId, variantId, quantity: qty },
    })
  }

  if (user) {
    broadcastEvent({
      type: "cart_updated",
      data: {
        userId: user.id,
        productId,
        variantId,
        action: "added",
        quantity: qty,
      },
      timestamp: new Date().toISOString(),
    }, { toUserIds: [user.id] })
  }

  return apiJson({ success: true })
}