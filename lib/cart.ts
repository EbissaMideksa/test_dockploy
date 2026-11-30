import { cookies } from "next/headers"
import { getApiUser } from "./api"
import { prisma } from "./prisma"

const GUEST_COOKIE = "guest_cart"
const GUEST_MAX_AGE = 60 * 60 * 24 * 30

export async function resolveCartId(): Promise<string> {
  const user = await getApiUser()
  if (user) {
    let cart = await prisma.cart.findUnique({ where: { userId: user.id } })
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId: user.id } })
    }
    return cart.id
  }

  const store = await cookies()
  const existingToken = store.get(GUEST_COOKIE)?.value
  if (existingToken) {
    const cart = await prisma.cart.findUnique({ where: { guestToken: existingToken } })
    if (cart) return cart.id
  }

  const token = crypto.randomUUID()
  const cart = await prisma.cart.create({ data: { guestToken: token } })
  store.set(GUEST_COOKIE, token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
    maxAge: GUEST_MAX_AGE,
  })
  return cart.id
}

export async function mergeGuestCartOnLogin(userId: string) {
  const store = await cookies()
  const token = store.get(GUEST_COOKIE)?.value
  if (!token) return

  const guestCart = await prisma.cart.findUnique({
    where: { guestToken: token },
    include: { items: true },
  })
  store.delete(GUEST_COOKIE)
  if (!guestCart || guestCart.items.length === 0) {
    if (guestCart) await prisma.cart.delete({ where: { id: guestCart.id } })
    return
  }

  let userCart = await prisma.cart.findUnique({ where: { userId } })
  if (!userCart) {
    userCart = await prisma.cart.create({ data: { userId } })
  }

  for (const item of guestCart.items) {
    const existing = await prisma.cartItem.findFirst({
      where: { cartId: userCart.id, productId: item.productId, variantId: item.variantId },
    })
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + item.quantity },
      })
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: userCart.id,
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
        },
      })
    }
  }

  await prisma.cartItem.deleteMany({ where: { cartId: guestCart.id } })
  await prisma.cart.delete({ where: { id: guestCart.id } })
}