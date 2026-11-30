import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { apiError, apiJson } from "@/lib/api"
import { broadcastEvent } from "@/lib/events"
import { mergeGuestCartOnLogin } from "@/lib/cart"

const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me"

async function readBody(req: Request) {
  const ct = req.headers.get("content-type") ?? ""
  if (ct.includes("application/json")) {
    return req.json().catch(() => ({}))
  }
  const fd = await req.formData()
  const obj: Record<string, string> = {}
  for (const [k, v] of fd.entries()) {
    obj[k] = String(v)
  }
  return obj
}

async function getSessionTimeoutMinutes(): Promise<number> {
  try {
    const setting = await prisma.appSetting.findUnique({ where: { key: "sessionTimeoutMinutes" } })
    if (setting) {
      return parseInt(setting.value, 10) || 60 * 24 * 7
    }
  } catch {
    // ignore
  }
  return 60 * 24 * 7
}

function formatExpiry(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours > 0 && mins > 0) return `${hours}h${mins}m`
  if (hours > 0) return `${hours}h`
  return `${mins}m`
}

interface CaughtError {
  code?: string
  message?: string
}

function errMessage(e: unknown): string {
  const err = e as CaughtError | undefined
  return err?.message ?? String(e ?? "")
}

function errCode(e: unknown): string | undefined {
  return (e as CaughtError | undefined)?.code
}

export async function POST(req: Request) {
  const body = await readBody(req)
  const { email, password } = body
  if (!email || !password) {
    return apiError("Email and password are required")
  }

  let user: { id: string; email: string; role: string; password: string; mustChangePassword: boolean } | null
    = null
  try {
    user = await prisma.user.findUnique({ where: { email } })
  } catch (e) {
    const code = errCode(e) ?? ""
    const message =
      code === "P2021"
        ? "Database is missing a required column. Did you run prisma migrate deploy? (missing mustChangePassword column on User)"
        : `Database error: ${errMessage(e)}`
    return apiError(message, 500)
  }

  if (!user) {
    return apiError("Invalid email or password", 401)
  }

  let valid = false
  try {
    valid = await bcrypt.compare(password, user.password)
  } catch (e) {
    return apiError(`Password check failed: ${errMessage(e)}`, 500)
  }
  if (!valid) {
    return apiError("Invalid email or password", 401)
  }

  let sessionMinutes
  try {
    sessionMinutes = await getSessionTimeoutMinutes()
  } catch (e) {
    return apiError(`Session settings failed: ${errMessage(e)}`, 500)
  }
  const expiresIn = formatExpiry(sessionMinutes)
  const maxAge = sessionMinutes * 60

  let token: string
  try {
    token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn } as jwt.SignOptions
    )
  } catch (e) {
    return apiError(`Token signing failed: ${errMessage(e)}`, 500)
  }

  try {
    ;(await cookies()).set("token", token, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === "true",
      sameSite: "lax",
      path: "/",
      maxAge,
    })
  } catch (e) {
    return apiError(`Cookie failed: ${errMessage(e)}`, 500)
  }

  try {
    await mergeGuestCartOnLogin(user.id)
  } catch (e) {
    return apiError(`Cart merge failed: ${errMessage(e)}`, 500)
  }

  try {
    broadcastEvent({
      type: "auth_login",
      data: {
        userId: user.id,
        email: user.email,
        role: user.role,
        redirectTo: "/",
      },
      timestamp: new Date().toISOString(),
    }, { toAdmins: true, toUserIds: [user.id] })
  } catch (e) {
    return apiError(`Event broadcast failed: ${errMessage(e)}`, 500)
  }

  return apiJson({
    success: true,
    user: { id: user.id, email: user.email, role: user.role },
    mustChangePassword: user.mustChangePassword,
  })
}
