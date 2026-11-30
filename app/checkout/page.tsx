"use client"

import { useEffect, useState, useRef } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { CardHeader } from "@/components/ui/card"
import { CardTitle } from "@/components/ui/card"
import { CardContent } from "@/components/ui/card"
import { Table } from "@/components/ui/table"
import { TableBody } from "@/components/ui/table"
import { TableCell } from "@/components/ui/table"
import { TableHead } from "@/components/ui/table"
import { TableHeader } from "@/components/ui/table"
import { TableRow } from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"

interface CartItem {
  id: string
  label: string
  product: { name: string; price: number; imageUrl: string | null; stock: number }
  quantity: number
}

interface CartData {
  items: CartItem[]
  total: number
}

interface Address {
  id: string
  label: string
  name: string | null
  phone: string | null
  street: string | null
  city: string | null
  region: string | null
  postalCode: string | null
  country: string
  isDefault: boolean
}

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartData>({ items: [], total: 0 })
  const [loading, setLoading] = useState(true)
  const [phone, setPhone] = useState("")
  const [shippingAddress, setShippingAddress] = useState("")
  const [suggestions, setSuggestions] = useState<Array<{ display_name: string; lat: string; lon: string }>>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [message, setMessage] = useState<{ text: string; type: string }>({ text: "", type: "" })
  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [couponCode, setCouponCode] = useState("")
  const [couponDiscount, setCouponDiscount] = useState(0)
  const [couponMessage, setCouponMessage] = useState<{ text: string; type: string }>({ text: "", type: "" })
  const [applyingCoupon, setApplyingCoupon] = useState(false)
  const autocompleteRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/cart", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: CartData) => {
        if (!cancelled) {
          setCart(data)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/addresses", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: Address[]) => {
        if (!cancelled) {
          setAddresses(data)
          if (data.length > 0 && !selectedAddressId) {
            const def = data.find((a) => a.isDefault)
            setSelectedAddressId(def ? def.id : data[0].id)
          }
        }
      })
    return () => {
      cancelled = true
    }
  }, [selectedAddressId])

  useEffect(() => {
    let cancelled = false

    async function fetchSuggestions() {
      if (!shippingAddress || shippingAddress.length < 3) {
        setSuggestions([])
        setShowSuggestions(false)
        return
      }
      const controller = new AbortController()
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(shippingAddress)}&countrycodes=et&limit=5`,
          { signal: controller.signal, headers: { "Accept-Language": "en" } },
        )
        const data = await res.json()
        if (!cancelled) {
          setSuggestions(data as Array<{ display_name: string; lat: string; lon: string }>)
          setShowSuggestions(data.length > 0)
        }
      } catch {
        if (!cancelled) {
          setSuggestions([])
          setShowSuggestions(false)
        }
      }
    }

    fetchSuggestions()
    return () => {
      cancelled = true
    }
  }, [shippingAddress])

  function selectSuggestion(address: string) {
    setShippingAddress(address)
    setSuggestions([])
    setShowSuggestions(false)
  }

  async function applyCoupon() {
    if (!couponCode.trim()) return
    setApplyingCoupon(true)
    setCouponMessage({ text: "", type: "" })
    try {
      const res = await fetch(
        `/api/coupons/validate?code=${encodeURIComponent(couponCode.trim())}&orderAmount=${cart.total}`,
        { cache: "no-store" },
      )
      const data = await res.json()
      if (res.ok && data.valid) {
        setCouponDiscount(data.discountAmount || 0)
        setCouponMessage({ text: "Coupon applied", type: "success" })
      } else {
        setCouponDiscount(0)
        setCouponMessage({ text: data.message || "Invalid coupon", type: "error" })
      }
    } catch {
      setCouponDiscount(0)
      setCouponMessage({ text: "Failed to apply coupon", type: "error" })
    } finally {
      setApplyingCoupon(false)
    }
  }

  function removeCoupon() {
    setCouponCode("")
    setCouponDiscount(0)
    setCouponMessage({ text: "", type: "" })
  }

  const subtotal = cart.total
  const discountedTotal = Math.round((subtotal - couponDiscount) * 100) / 100

  async function handleCheckout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!phone.trim()) {
      setMessage({ text: "Phone number is required", type: "error" })
      return
    }
    const useSavedAddress = selectedAddressId != null
    if (!useSavedAddress && !shippingAddress.trim()) {
      setMessage({ text: "Shipping address is required", type: "error" })
      return
    }
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phoneNumber: phone,
        shippingAddress: useSavedAddress ? "" : shippingAddress,
        couponCode: couponCode.trim() || null,
        addressId: selectedAddressId || null,
      }),
    })
    if (res.ok) {
      const data = await res.json()
      setMessage({
        text: `Order ${data.order.orderNumber} created. Complete payment via Telebirr.`,
        type: "success",
      })
      setTimeout(() => {
        window.location.href = `/payment`
      }, 1200)
    } else {
      const err = await res.json()
      setMessage({ text: err.error || "Checkout failed", type: "error" })
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[700px] py-8">
        <Card>
          <CardContent className="p-12 text-center">
            <div className="animate-pulse bg-secondary rounded h-24 w-24 mx-auto mb-4"></div>
            <div className="animate-pulse bg-secondary rounded h-4 w-[40%] mx-auto mb-2"></div>
            <div className="animate-pulse bg-secondary rounded h-6 w-[60%] mx-auto"></div>
          </CardContent>
        </Card>
      </div>
    )
  }
  if (cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-[700px] py-8">
        <Card>
          <CardContent className="p-12 text-center">
            <CardTitle>Your cart is empty</CardTitle>
            <p className="text-muted-foreground">Looks like you have not added anything yet.</p>
            <Button asChild>
              <Link href="/" className="block">Browse Products</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[1000px] py-8">
      <div className="flex items-center gap-2 mb-6">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">1</div>
          <div className="text-sm font-medium text-primary">Checkout</div>
        </div>
        <div className="h-px w-8 bg-muted"></div>
        <div className="flex items-center gap-2 opacity-50">
          <div className="w-6 h-6 rounded-full bg-muted text-muted-foreground text-xs font-bold flex items-center justify-center">2</div>
          <div className="text-sm font-medium text-muted-foreground">Payment</div>
        </div>
        <div className="h-px w-8 bg-muted"></div>
        <div className="flex items-center gap-2 opacity-50">
          <div className="w-6 h-6 rounded-full bg-muted text-muted-foreground text-xs font-bold flex items-center justify-center">3</div>
          <div className="text-sm font-medium text-muted-foreground">Complete</div>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_380px] gap-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground mb-6">Checkout</h1>
          <p className="text-muted-foreground mb-6">Review your order and shipping details before payment.</p>

          {message.text && (
            <p className={`mb-4 text-sm ${message.type === "error" ? "text-destructive" : "text-emerald-600"}`}>
              {message.text}
            </p>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Shipping Details</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCheckout} className="space-y-4">
                {addresses.length > 0 ? (
                  <div className="space-y-3">
                    <Label>Saved address</Label>
                    <div className="space-y-2">
                      {addresses.map((a) => (
                        <label
                          key={a.id}
                          onClick={() => setSelectedAddressId(a.id)}
                          className={`block cursor-pointer border rounded-md p-3 hover:bg-secondary transition-colors ${
                            selectedAddressId === a.id ? "bg-primary/10 border-primary" : "border-input"
                          }`}
                        >
                          <input
                            type="radio"
                            name="address"
                            value={a.id}
                            checked={selectedAddressId === a.id}
                            onChange={() => setSelectedAddressId(a.id)}
                            className="sr-only"
                          />
                          <div className="flex items-start gap-2">
                            <span className="font-medium text-foreground">{a.label}</span>
                            {a.isDefault && <Badge variant="secondary">Default</Badge>}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {a.name ?? "—"} · {a.phone ?? "—"}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {[a.street, a.city, a.region, a.postalCode, a.country]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        </label>
                      ))}
                    </div>
                    <div className="pt-3 border-t border-border">
                      <div className="space-y-2">
                        <Label>Or enter a new address</Label>
                        <div className="relative w-full">
                          <Input
                            ref={autocompleteRef}
                            name="shippingAddress"
                            type="text"
                            placeholder="Start typing an address…"
                            value={shippingAddress}
                            onChange={(e) => {
                              setShippingAddress(e.target.value)
                              setSelectedAddressId(null)
                            }}
                            onFocus={() => setShowSuggestions(suggestions.length > 0)}
                          />
                          {showSuggestions && suggestions.length > 0 && (
                            <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto bg-background border border-input rounded-lg shadow-lg">
                              {suggestions.map((s, i) => (
                                <div
                                  key={i}
                                  onClick={() => selectSuggestion(s.display_name)}
                                  className={`p-2 text-sm cursor-pointer border-b border-input last:border-0 ${
                                    i % 2 === 0 ? "bg-background" : "bg-muted/50"
                                  }`}
                                >
                                  {s.display_name}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Selecting a saved address above clears this field.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Telebirr Phone Number</Label>
                    <Input
                      name="phoneNumber"
                      type="tel"
                      required
                      placeholder="e.g. 0912345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    <div className="space-y-2">
                      <Label>Shipping Address</Label>
                      <div className="relative w-full">
                        <Input
                          ref={autocompleteRef}
                          name="shippingAddress"
                          type="text"
                          required
                          placeholder="Start typing an address…"
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          onFocus={() => setShowSuggestions(suggestions.length > 0)}
                        />
                        {showSuggestions && suggestions.length > 0 && (
                          <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto bg-background border border-input rounded-lg shadow-lg">
                            {suggestions.map((s, i) => (
                              <div
                                key={i}
                                onClick={() => selectSuggestion(s.display_name)}
                                className={`p-2 text-sm cursor-pointer border-b border-input last:border-0 ${
                                  i % 2 === 0 ? "bg-background" : "bg-muted/50"
                                }`}
                              >
                                {s.display_name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Start typing your address — suggestions from OpenStreetMap.
                      </p>
                    </div>
                  </div>
                )}

                {couponMessage.text && (
                  <p className={`text-xs ${couponMessage.type === "error" ? "text-destructive" : "text-emerald-600"}`}>
                    {couponMessage.text}
                  </p>
                )}
                <div className="flex gap-2">
                  <Input
                    name="couponCode"
                    type="text"
                    placeholder="Coupon code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={applyCoupon} disabled={applyingCoupon} size="sm">
                    {applyingCoupon ? "Applying…" : "Apply"}
                  </Button>
                  {couponDiscount > 0 && (
                    <Button variant="outline" size="sm" onClick={removeCoupon}>
                      Remove
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Telebirr Phone Number</Label>
                  <Input
                    name="phoneNumber"
                    type="tel"
                    required
                    placeholder="e.g. 0912345678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  Pay via Telebirr mobile money. We ship to the selected address above.
                </p>
                <Button type="submit" className="w-full">
                  Place Order
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Table>
              <TableBody>
                {cart.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell className="text-center">{item.quantity}</TableCell>
                    <TableCell className="text-right">
                      {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(
                        item.product.price * item.quantity,
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {couponDiscount > 0 && (
                  <TableRow>
                    <TableCell className="text-muted-foreground">Coupon discount</TableCell>
                    <TableCell className="text-center">-1</TableCell>
                    <TableCell className="text-right text-destructive font-medium">
                      -{new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(couponDiscount)}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="mt-4 flex justify-between text-sm font-medium">
              <span>Subtotal</span>
              <span>
                {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(subtotal)}
              </span>
            </div>
            {couponDiscount > 0 && (
              <div className="mt-2 flex justify-between text-sm text-destructive font-medium">
                <span>Discount</span>
                <span>
                  -{new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(couponDiscount)}
                </span>
              </div>
            )}
            <div className="mt-3 flex justify-between text-lg font-bold border-t pt-2">
              <span>Total</span>
              <span>
                {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(discountedTotal)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
