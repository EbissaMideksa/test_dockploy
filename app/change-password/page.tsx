"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/use-toast"
import { Card } from "@/components/ui/card"
import { CardHeader } from "@/components/ui/card"
import { CardTitle } from "@/components/ui/card"
import { CardContent } from "@/components/ui/card"
import { broadcastAuthChange } from "@/components/ClientNavbar"
import type { AuthUser } from "@/lib/auth-types"

export default function ChangePasswordPage() {
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [authed, setAuthed] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  useEffect(() => {
    ;(async () => {
      const res = await fetch("/api/auth/me", { cache: "no-store" })
      const data = await res.json().catch(() => ({}))
      if (!data.user) {
        router.push("/login")
        return
      }
      setAuthed(true)
    })()
  }, [router])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget as HTMLFormElement)
    const currentPassword = fd.get("currentPassword")
    const newPassword = fd.get("newPassword")
    const confirm = fd.get("confirmPassword")
    if (newPassword !== confirm) {
      setError("New passwords do not match")
      return
    }
    setLoading(true)
    setError("")
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || "Password change failed")
        toast({ title: data.error || "Password change failed", variant: "destructive" })
        return
      }
      toast("Password changed successfully")
      const me = await fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).catch(() => ({}))
      broadcastAuthChange((me.user as AuthUser | undefined) ?? null)
      router.push("/")
      router.refresh()
    } catch {
      setError("Password change failed")
      toast({ title: "Password change failed", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-[420px] py-8 flex items-center justify-center min-h-[400px]">
        <div className="animate-pulse bg-secondary rounded h-8 w-[40%] mx-auto mb-2"></div>
        <div className="animate-pulse bg-secondary rounded h-6 w-[30%] mx-auto"></div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-[420px] py-8">
      <h1 className="text-xl font-bold text-foreground mb-6">Change Password</h1>
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      <Card>
        <CardHeader>
          <CardTitle>Set a new password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Current password</Label>
              <Input name="currentPassword" type="password" required placeholder="••••••••" />
            </div>
            <div className="space-y-2">
              <Label>New password</Label>
              <Input name="newPassword" type="password" required placeholder="••••••••" />
            </div>
            <div className="space-y-2">
              <Label>Confirm new password</Label>
              <Input name="confirmPassword" type="password" required placeholder="••••••••" />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Changing…" : "Change password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-sm font-medium text-muted-foreground mb-1">{children}</label>
}
