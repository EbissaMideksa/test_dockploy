import { prisma } from "@/lib/prisma"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code = String(searchParams.get("code") ?? "").trim()
  const orderAmount = Number(searchParams.get("orderAmount") ?? "0")
  if (!code) {
    return new Response(JSON.stringify({ valid: false, message: "Code is required" }), { status: 400 })
  }

  const coupon = await prisma.coupon.findFirst({
    where: { code: { equals: code, mode: "insensitive" } },
  })
  if (!coupon) {
    return new Response(JSON.stringify({ valid: false, message: "Invalid coupon code" }), { status: 404 })
  }
  if (!coupon.isActive) {
    return new Response(JSON.stringify({ valid: false, message: "Coupon is not active" }), { status: 400 })
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    return new Response(JSON.stringify({ valid: false, message: "Coupon has expired" }), { status: 400 })
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return new Response(JSON.stringify({ valid: false, message: "Coupon usage limit reached" }), { status: 400 })
  }
  if (coupon.minOrderAmount !== null && orderAmount < Number(coupon.minOrderAmount)) {
    return new Response(
      JSON.stringify({ valid: false, message: `Minimum order amount ${coupon.minOrderAmount} required` }),
      { status: 400 }
    )
  }

  let discount = 0
  const couponValue = Number(coupon.value)
  const maxDiscount = coupon.maxDiscount !== null ? Number(coupon.maxDiscount) : null
  if (coupon.type === "FIXED") {
    discount = Math.min(couponValue, orderAmount)
  } else {
    discount = (orderAmount * couponValue) / 100
    if (maxDiscount !== null) discount = Math.min(discount, maxDiscount)
  }

  return new Response(
    JSON.stringify({
      valid: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      discountAmount: Math.round(discount * 100) / 100,
      message: "Coupon applied",
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  )
}
