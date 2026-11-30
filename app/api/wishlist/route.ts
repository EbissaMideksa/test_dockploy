import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }

  const items = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    include: { product: true },
    orderBy: { createdAt: "desc" },
  })

  return apiJson({
    ids: items.map((i) => i.productId),
    products: items.map((i) => ({
      id: i.product.id,
      slug: i.product.slug,
      name: i.product.name,
      price: Number(i.product.price),
      imageUrl: i.product.imageUrl,
      stock: i.product.stock,
    })),
  })
}

export async function POST(req: Request) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }

  const { productId } = await readBody(req)
  if (!productId) {
    return apiError("productId is required")
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId: user.id, productId } },
  })

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } })
    return apiJson({ active: false })
  }

  await prisma.wishlistItem.create({ data: { userId: user.id, productId } })
  return apiJson({ active: true })
}