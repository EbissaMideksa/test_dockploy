"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table } from "@/components/ui/table"
import { TableBody } from "@/components/ui/table"
import { TableCell } from "@/components/ui/table"
import { TableHead } from "@/components/ui/table"
import { TableHeader } from "@/components/ui/table"
import { TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { CardContent } from "@/components/ui/card"
import { CardHeader } from "@/components/ui/card"
import { CardTitle } from "@/components/ui/card"

interface User {
  id: string
  email: string
  name: string | null
  role: string
  createdAt: string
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

interface Order {
  id: string
  orderNumber: string
  status: string
  total: number
  createdAt: string
}

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState({ text: "", type: "" as "error" | "success" })
  const [adding, setAdding] = useState(false)
  const [addrForm, setAddrForm] = useState({
    label: "Home",
    name: "",
    phone: "",
    street: "",
    city: "",
    region: "",
    postalCode: "",
    country: "ET",
    isDefault: false,
  })
  const [editingId, setEditingId] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    queueMicrotask(() => {
      void loadUser()
      void loadAddresses()
      void loadOrders()
    })
  }, [])

  async function loadUser() {
    const res = await fetch("/api/auth/me", { cache: "no-store" })
    if (res.ok) {
      const data = await res.json()
      setUser(data.user ?? null)
      if (!data.user) router.push("/login")
    }
  }

  async function loadAddresses() {
    const res = await fetch("/api/addresses", { cache: "no-store" })
    if (res.ok) setAddresses(await res.json())
  }

  async function loadOrders() {
    const res = await fetch("/api/orders", { cache: "no-store" })
    if (res.ok) {
      const data = await res.json()
      setOrders((data.orders || []).slice(0, 10))
    }
  }

  async function addAddress() {
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(addrForm),
    })
    if (res.ok) {
      setAdding(false)
      setAddrForm({ label: "Home", name: "", phone: "", street: "", city: "", region: "", postalCode: "", country: "ET", isDefault: false })
      setMessage({ text: "Address saved", type: "success" })
      await loadAddresses()
    } else {
      setMessage({ text: "Failed to save address", type: "error" })
    }
  }

  async function setDefault(id: string) {
    const addr = addresses.find((a) => a.id === id)
    if (!addr) return
    const res = await fetch(`/api/addresses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...addr, isDefault: true }),
    })
    if (res.ok) await loadAddresses()
  }

  async function deleteAddress(id: string) {
    if (!confirm("Delete this address?")) return
    const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" })
    if (res.ok) {
      setMessage({ text: "Address deleted", type: "success" })
      await loadAddresses()
    }
  }

  if (loading) return <p className="text-center py-10">Loading profile…</p>
  if (!user) return <p className="text-center py-10">Not authenticated</p>

  return (
    <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-foreground">Profile</h1>
        <Link href="/orders" className="text-sm text-muted-foreground hover:text-primary">View all orders</Link>
      </div>

      {message.text && (
        <p className={`mb-4 text-sm ${message.type === "error" ? "text-destructive" : "text-emerald-600"}`}>{message.text}</p>
      )}

      <div className="grid gap-6 lg:gap-8 lg:grid-cols-[340px_1fr]">
        <Card className="col-span-lg-1">
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                {(user.name ?? user.email).charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-medium text-foreground">{user.name ?? "No name"}</p>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                <Badge variant={user.role === "ADMIN" ? "destructive" : "secondary"}>
                  {user.role}
                </Badge>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Member since {new Date(user.createdAt).toLocaleDateString()}
            </p>
            <Button variant="outline" asChild>
              <Link href="/change-password" className="block w-full text-center">
                Change password
              </Link>
            </Button>
          </CardContent>
        </Card>

        <div className="col-span-lg-2 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground mb-3">Addresses</h2>
            {addresses.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No saved addresses.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Label</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-left">Address</TableHead>
                    <TableHead className="text-center">Default</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {addresses.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.label}</TableCell>
                      <TableCell>{a.name ?? "—"}</TableCell>
                      <TableCell>{a.phone ?? "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground truncate" style={{ maxWidth: 220 }}>
                        {[a.street, a.city, a.region, a.postalCode, a.country].filter(Boolean).join(", ")}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={a.isDefault ? "default" : "outline"}>
                          {a.isDefault ? "Default" : <button onClick={() => setDefault(a.id)} className="text-xs underline">Set default</button>}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {editingId === a.id ? (
                          <div className="flex gap-1">
                            <Button size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            <Button size="sm" onClick={() => setEditingId(a.id)}>Edit</Button>
                            <Button variant="destructive" size="sm" onClick={() => deleteAddress(a.id)}>
                              Delete
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {editingId && (
              <Card className="mt-4">
                <CardHeader><CardTitle>Edit address</CardTitle></CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground mb-3">Inline edit coming soon — use Delete + Add new.</p>
                </CardContent>
              </Card>
            )}
            {!adding && (
              <Button onClick={() => setAdding(true)} className="w-full">
                + Add new address
              </Button>
            )}
            {adding && (
              <Card className="mt-4">
                <CardHeader><CardTitle>New address</CardTitle></CardHeader>
                <CardContent>
                  <form onSubmit={(e) => { e.preventDefault(); void addAddress() }} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Label</label>
                        <Input value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Name</label>
                        <Input value={addrForm.name} onChange={(e) => setAddrForm({ ...addrForm, name: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Phone</label>
                        <Input value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Country</label>
                        <Input value={addrForm.country} onChange={(e) => setAddrForm({ ...addrForm, country: e.target.value })} />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground block">Street</label>
                      <Input value={addrForm.street} onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })} />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">City</label>
                        <Input value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Region</label>
                        <Input value={addrForm.region} onChange={(e) => setAddrForm({ ...addrForm, region: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-muted-foreground block">Postal</label>
                        <Input value={addrForm.postalCode} onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="addr-is-default"
                        type="checkbox"
                        checked={addrForm.isDefault}
                        onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                        className="h-4 w-4"
                      />
                      <label htmlFor="addr-is-default" className="text-xs text-muted-foreground">Set as default</label>
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit">Save address</Button>
                      <Button variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>

          <Card>
            <CardHeader><CardTitle>Recent orders</CardTitle></CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <p className="text-muted-foreground text-center py-6">No orders yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell>
                          <Link href={`/orders/${o.id}`} className="font-medium text-foreground hover:text-primary">
                            {o.orderNumber}
                          </Link>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary">{o.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB" }).format(Number(o.total))}
                        </TableCell>
                        <TableCell>{new Date(o.createdAt).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
