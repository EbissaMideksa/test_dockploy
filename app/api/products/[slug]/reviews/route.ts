import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } })
  if (!product) {
    return apiError("Product not found", 404)
  }

  const [reviews, agg] = await Promise.all([
    prisma.review.findMany({
      where: { productId: product.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        authorName: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    prisma.review.aggregate({
      where: { productId: product.id },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ])

  return apiJson({
    average: agg._avg.rating ?? 0,
    count: agg._count._all,
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      authorName: r.authorName ?? r.user?.name ?? "Anonymous",
      createdAt: r.createdAt,
    })),
  })
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }

  const { slug } = await params
  const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } })
  if (!product) {
    return apiError("Product not found", 404)
  }

  const body = await readBody(req)
  const rating = Math.max(1, Math.min(5, Number(body.rating) || 0))
  if (!rating) {
    return apiError("Rating is required")
  }

  const review = await prisma.review.create({
    data: {
      productId: product.id,
      userId: user.id,
      rating,
      title: body.title ? String(body.title) : null,
      body: body.body ? String(body.body) : null,
    },
  })

  return apiJson({ success: true, review }, 201)
}