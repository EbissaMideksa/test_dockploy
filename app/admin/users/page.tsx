"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEventSubscription } from "@/components/EventsProvider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table } from "@/components/ui/table"
import { TableBody } from "@/components/ui/table"
import { TableCell } from "@/components/ui/table"
import { TableHead } from "@/components/ui/table"
import { TableHeader } from "@/components/ui/table"
import { TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

interface AdminUser {
  id: string
  email: string
  name: string | null
  role: string
  mustChangePassword: boolean
  createdAt: string
  _count: { orders: number }
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [message, setMessage] = useState({ text: "", type: "" as "error" | "success" })
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const router = useRouter()

  useEventSubscription({
    auth_login: () => {
      void load()
    },
    auth_logout: () => {
      router.replace("/login")
      router.refresh()
    },
  })

  useEffect(() => {
    queueMicrotask(() => {
      void load()
    })
  }, [])

  async function load() {
    const res = await fetch("/api/admin/users", { cache: "no-store" })
    if (res.ok) {
      const data = await res.json()
      setUsers(data.users || [])
    } else {
      setMessage({ text: "Failed to load users", type: "error" })
    }
    setLoading(false)
  }

  async function updateUser(id: string, field: "role" | "mustChangePassword", value: string | boolean) {
    const fd = new FormData()
    fd.append(field, String(value))
    const res = await fetch(`/api/admin/users/${id}`, { method: "POST", body: fd })
    if (res.ok) {
      setMessage({ text: "User updated", type: "success" })
      await load()
    } else {
      setMessage({ text: "Failed to update user", type: "error" })
    }
  }

  async function resetPassword(id: string) {
    if (!newPassword) {
      setMessage({ text: "Enter a new password", type: "error" })
      return
    }
    const fd = new FormData()
    fd.append("password", newPassword)
    const res = await fetch(`/api/admin/users/${id}`, { method: "POST", body: fd })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      setMessage({ text: "Password reset. User must change it on next login.", type: "success" })
      setNewPassword("")
      setEditingId(null)
      await load()
    } else {
      setMessage({ text: data.error || "Failed to reset password", type: "error" })
    }
  }

  if (loading) return <p>Loading...</p>

  return (
    <div className="mx-auto max-w-[1100px] py-8">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold text-foreground">Users</h1>
        <Button variant="outline" asChild>
          <Link href="/admin"><ArrowLeft className="h-4 w-4" />Dashboard</Link>
        </Button>
      </div>
      {message.text && (
        <p className={`mb-4 text-sm ${message.type === "error" ? "text-destructive" : "text-emerald-600"}`}>{message.text}</p>
      )}
      {users.length === 0 ? (
        <p className="text-center py-12 text-muted-foreground">No users.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="text-center">Role</TableHead>
              <TableHead className="text-center">Password change required</TableHead>
              <TableHead className="text-center">Orders</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.email}</TableCell>
                <TableCell>{u.name ?? "—"}</TableCell>
                <TableCell className="text-center">
                  <select
                    defaultValue={u.role}
                    onChange={(e) => updateUser(u.id, "role", e.target.value)}
                    className="border border-input rounded-md p-1 text-xs focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={u.mustChangePassword ? "destructive" : "secondary"}>
                    {u.mustChangePassword ? "Yes" : "No"}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">{u._count.orders}</TableCell>
                <TableCell className="text-right">
                  {editingId === u.id ? (
                    <div className="flex gap-2">
                      <Input
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password"
                        className="w-32 text-xs p-1"
                      />
                      <Button size="sm" onClick={() => void resetPassword(u.id)}>
                        Reset
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" onClick={() => setEditingId(u.id)}>
                      Reset password
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}

function ArrowLeft({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  )
}
