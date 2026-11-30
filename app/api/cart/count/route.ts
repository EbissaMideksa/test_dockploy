import { resolveCartId } from "@/lib/cart"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"

export async function GET() {
  const cartId = await resolveCartId()
  const items = await prisma.cartItem.findMany({ where: { cartId } })
  const count = items.reduce((sum, i) => sum + i.quantity, 0)
  return NextResponse.json({ count })
}