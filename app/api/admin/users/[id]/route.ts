import { cookies } from "next/headers"
import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { NextResponse } from "next/server"
import { readBody } from "@/lib/api"
import { broadcastEvent } from "@/lib/events"
import type { Role } from "@prisma/client"

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me"

async function requireAdmin() {
  try {
    const token = (await cookies()).get("token")?.value
    if (!token) return null
    const payload = jwt.verify(token, JWT_SECRET) as { role: string }
    return payload.role === "ADMIN" ? payload : null
  } catch {
    return null
  }
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin()
  if (!admin) {
    return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 })
  }

  const { id } = await params
  const body = await readBody(_req)
  const { password, role, mustChangePassword } = body

  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) {
    return new Response(JSON.stringify({ error: "User not found" }), { status: 404 })
  }

  const data: { password?: string; role?: Role; mustChangePassword?: boolean } = {}

  if (password) {
    if (password.length < 6) {
      return new Response(JSON.stringify({ error: "Password must be at least 6 characters" }), { status: 400 })
    }
    data.password = await bcrypt.hash(password, 12)
    data.mustChangePassword = true
  }

  if (role) {
    if (!["USER", "ADMIN"].includes(role)) {
      return new Response(JSON.stringify({ error: "Invalid role" }), { status: 400 })
    }
    data.role = role as Role
  }

  if (typeof mustChangePassword === "boolean") {
    data.mustChangePassword = mustChangePassword
  }

  await prisma.user.update({ where: { id }, data })

  broadcastEvent({
    type: "auth_login",
    data: { userId: id, email: user.email, role: user.role, redirectTo: "/admin/users" },
    timestamp: new Date().toISOString(),
  }, { toAdmins: true, toUserIds: [id] })

  return NextResponse.json({ success: true })
}
