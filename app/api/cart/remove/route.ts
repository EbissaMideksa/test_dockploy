import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { broadcastEvent } from "@/lib/events"
import { resolveCartId } from "@/lib/cart"

export async function POST(req: Request) {
  const user = await getApiUser()
  const cartId = await resolveCartId()

  const { cartItemId } = await readBody(req)
  if (!cartItemId) {
    return apiError("cartItemId is required")
  }

  const item = await prisma.cartItem.findUnique({ where: { id: cartItemId } })

  await prisma.cartItem.deleteMany({
    where: { id: cartItemId, cartId },
  })

  if (user) {
    broadcastEvent({
      type: "cart_updated",
      data: {
        userId: user.id,
        cartItemId,
        action: "removed",
        productId: item?.productId,
      },
      timestamp: new Date().toISOString(),
    }, { toUserIds: [user.id] })
  }

  return apiJson({ success: true })
}