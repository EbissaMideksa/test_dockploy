"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Table } from "@/components/ui/table"
import { TableBody } from "@/components/ui/table"
import { TableCell } from "@/components/ui/table"
import { TableHead } from "@/components/ui/table"
import { TableHeader } from "@/components/ui/table"
import { TableRow } from "@/components/ui/table"
import AddToCartButton from "@/components/AddToCartButton"
import { RatingStars } from "@/components/RatingStars"

interface WishProduct {
  id: string
  slug: string
  name: string
  price: number
  imageUrl: string | null
  stock: number
}

export default function WishlistPage() {
  const [products, setProducts] = useState<WishProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: "", type: "" as "error" | "success" })

  async function loadWishlist() {
    const res = await fetch("/api/wishlist", { cache: "no-store" })
    if (res.ok) {
      const data = await res.json()
      setProducts(data.products || [])
    } else if (res.status === 401) {
      setMessage({ text: "Please log in to view your wishlist.", type: "error" })
    }
    setLoading(false)
  }

  useEffect(() => {
    queueMicrotask(() => {
      void loadWishlist()
    })
  }, [])

  async function remove(productId: string) {
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    })
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== productId))
      setMessage({ text: "Removed from wishlist", type: "success" })
    }
  }

  if (loading) return <p className="text-center py-10">Loading wishlist…</p>

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl font-bold text-foreground mb-6">Wishlist</h1>
      {message.text && (
        <p className={`mb-4 text-sm ${message.type === "error" ? "text-destructive" : "text-emerald-600"}`}>{message.text}</p>
      )}
      {products.length === 0 ? (
        <div className="text-center py-12">
          <h3 className="text-lg font-medium">Your wishlist is empty</h3>
          <p className="text-muted-foreground">Heart items while browsing to save them here.</p>
          <Link href="/" className="mt-4 inline-block text-primary font-semibold hover:underline">
            Browse Products
          </Link>
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-center">Rating</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="text-center">Stock</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="flex items-center gap-3">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="h-12 w-12 rounded object-cover" />
                    ) : (
                      <span className="h-12 w-12 rounded border border-input flex items-center justify-center text-xs text-muted-foreground">?</span>
                    )}
                    <div>
                      <Link href={`/products/${p.slug}`} className="font-medium text-foreground hover:text-primary">
                        {p.name}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <RatingStars rating={0} />
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(p.price)}
                  </TableCell>
                  <TableCell className="text-center text-sm font-medium">
                    {p.stock > 0 ? `In stock (${p.stock})` : <span className="text-destructive">Out of stock</span>}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex gap-2 justify-end">
                      <AddToCartButton productId={p.id} stock={p.stock} />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void remove(p.id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </div>
  )
}