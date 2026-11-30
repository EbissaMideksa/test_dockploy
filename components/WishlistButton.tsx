"use client"

import { useState } from "react"

interface WishlistButtonProps {
  productId: string
  initialActive?: boolean
  className?: string
}

export default function WishlistButton({ productId, initialActive = false, className = "" }: WishlistButtonProps) {
  const [active, setActive] = useState(initialActive)
  const [loading, setLoading] = useState(false)

  async function toggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (loading) return
    setLoading(true)
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      })
      if (res.status === 401) {
        window.location.href = "/login"
        return
      }
      if (res.ok) {
        const data = await res.json()
        setActive(!!data.active)
        window.dispatchEvent(new Event("wishlist-updated"))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      aria-label={active ? "Remove from wishlist" : "Add to wishlist"}
      className={`inline-flex items-center justify-center rounded-full border border-input bg-background p-2 hover:bg-secondary transition-colors ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-5 w-5 ${active ? "text-destructive" : "text-muted-foreground"}`}
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 10-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 000-7.8z" />
      </svg>
    </button>
  )
}