import { prisma } from "@/lib/prisma"
import { getCurrentUser } from "@/lib/auth"
import Link from "next/link"
import AddToCartButton from "@/components/AddToCartButton"
import { ImageZoom } from "@/components/ImageZoom"
import { RatingStars } from "@/components/RatingStars"
import WishlistButton from "@/components/WishlistButton"

export const dynamic = "force-dynamic"

type SearchParams = {
  cat?: string
  q?: string
  sort?: string
  min?: string
  max?: string
  stock?: string
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { cat, q, sort, min, max, stock } = await searchParams
  const user = await getCurrentUser()

  const where: Record<string, unknown> = { isActive: true }
  if (cat) where.category = { slug: cat }
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ]
  }
  if (min && !Number.isNaN(Number(min))) where.price = { ...(where.price as object), gte: Number(min) }
  if (max && !Number.isNaN(Number(max))) where.price = { ...(where.price as object), lte: Number(max) }
  if (stock === "1") {
    where.OR = [
      { stock: { gt: 0 } },
      { variants: { some: { stock: { gt: 0 } } } },
    ]
  }

  let orderBy: Record<string, unknown> = { createdAt: "desc" }
  if (sort === "price_asc") orderBy = { price: "asc" }
  else if (sort === "price_desc") orderBy = { price: "desc" }
  else if (sort === "name") orderBy = { name: "asc" }

  const [categories, products, ratingGroups, wishlist] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, take: 8 }),
    prisma.product.findMany({
      where,
      include: {
        category: true,
        _count: { select: { variants: true } },
        variants: { select: { stock: true } },
      },
      orderBy,
      take: 48,
    }),
    prisma.review.groupBy({
      by: ["productId"],
      _avg: { rating: true },
      _count: { _all: true },
    }),
    user
      ? prisma.wishlistItem.findMany({ where: { userId: user.id }, select: { productId: true } })
      : Promise.resolve([] as { productId: string }[]),
  ])

  const ratingMap = new Map(ratingGroups.map((r) => [r.productId, r]))
  const wishlistSet = new Set(wishlist.map((w) => w.productId))

  const buildHref = (overrides: Partial<SearchParams>) => {
    const params = new URLSearchParams()
    const merged = { cat, q, sort, min, max, stock, ...overrides }
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, String(v))
    }
    const qs = params.toString()
    return qs ? `/?${qs}` : "/"
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-foreground">Products</h1>
        <form action="/" method="GET" className="flex items-center gap-2">
          {cat && <input type="hidden" name="cat" value={cat} />}
          <input
            name="q"
            type="text"
            defaultValue={q ?? ""}
            placeholder="Search items..."
            className="border border-input rounded-md p-2 focus-visible:ring-2 focus-visible:ring-ring w-[260px]"
          />
          <button type="submit" className="border border-input rounded-md px-3 py-2 text-sm hover:bg-secondary">
            Search
          </button>
        </form>
      </div>

      {categories.length > 0 && (
        <div className="overflow-x-auto pb-2">
          <p className="block text-sm font-medium text-muted-foreground mb-1">Categories</p>
          <div className="flex gap-2">
            <Link href={buildHref({ cat: undefined })} className="border border-input text-muted-foreground px-3 py-1 text-sm rounded-md hover:bg-secondary whitespace-nowrap">
              All
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={buildHref({ cat: c.slug })}
                className={`border border-input px-3 py-1 text-sm rounded-md hover:bg-secondary whitespace-nowrap ${cat === c.slug ? "bg-primary text-white" : "text-muted-foreground"}`}
              >
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <form action="/" method="GET" className="flex flex-wrap items-end gap-3 mb-6 p-3 border border-input rounded-lg bg-muted/30">
        {cat && <input type="hidden" name="cat" value={cat} />}
        {q && <input type="hidden" name="q" value={q} />}
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Min price</label>
          <input name="min" type="number" defaultValue={min ?? ""} placeholder="0" className="border border-input rounded-md p-1 w-24" />
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Max price</label>
          <input name="max" type="number" defaultValue={max ?? ""} placeholder="Any" className="border border-input rounded-md p-1 w-24" />
        </div>
        <div>
          <label className="block text-xs text-muted-foreground mb-1">Sort</label>
          <select name="sort" defaultValue={sort ?? ""} className="border border-input rounded-md p-1">
            <option value="">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="name">Name</option>
          </select>
        </div>
        <label className="flex items-center gap-1 text-sm mb-1">
          <input type="checkbox" name="stock" value="1" defaultChecked={stock === "1"} />
          In stock only
        </label>
        <button type="submit" className="border border-input rounded-md px-3 py-1 text-sm hover:bg-secondary mb-1">
          Apply
        </button>
      </form>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {products.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            <h3 className="text-lg font-medium">No products found</h3>
            <p>Try adjusting your search or browse all categories.</p>
          </div>
        ) : (
          products.map((product, index) => {
            const variantCount = product._count.variants
            const totalStock = variantCount > 0
              ? product.variants.reduce((sum, v) => sum + v.stock, 0)
              : product.stock
            const rating = ratingMap.get(product.id)
            const avg = rating?._avg.rating ?? 0
            const count = rating?._count._all ?? 0

            return (
              <article key={product.id} className="card relative" style={{ animationDelay: `${index * 0.05}s` }}>
                <div className="absolute top-2 right-2 z-10">
                  <WishlistButton productId={product.id} initialActive={wishlistSet.has(product.id)} />
                </div>
                <div className="product-image">
                  {product.imageUrl ? (
                    <ImageZoom src={product.imageUrl} alt={product.name} className="h-40" />
                  ) : (
                    <span className="flex h-40 items-center justify-center rounded-lg border-2 border-dashed border-input bg-muted text-muted-foreground">
                      No image
                    </span>
                  )}
                </div>
                <div className="product-info mt-2">
                  <span className="text-xs font-medium text-muted-foreground">{product.category?.name ?? "General"}</span>
                  <h3 className="text-base font-semibold text-foreground mt-1">
                    <Link href={`/products/${product.slug}`} className="hover:text-primary">{product.name}</Link>
                  </h3>
                  {count > 0 && (
                    <div className="mt-1">
                      <RatingStars rating={avg} count={count} />
                    </div>
                  )}
                  <div className="product-stock mt-1 text-sm font-medium">
                    {totalStock > 0 ? `In stock (${totalStock})` : "Out of stock"}
                  </div>
                  <p className="product-price text-foreground mt-1">
                    {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(Number(product.price))}
                  </p>
                  {variantCount > 0 ? (
                    <Link
                      href={`/products/${product.slug}`}
                      className="inline-block mt-1 rounded-md border border-input px-3 py-1 text-sm text-muted-foreground hover:bg-secondary"
                    >
                      Choose options
                    </Link>
                  ) : (
                    <div className="mt-1">
                      <AddToCartButton productId={product.id} stock={totalStock} />
                    </div>
                  )}
                </div>
              </article>
            )
          })
        )}
      </div>
    </div>
  )
}