import bcrypt from "bcryptjs"
import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"
import { broadcastEvent } from "@/lib/events"

export async function POST(req: Request) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }

  const { currentPassword, newPassword } = await readBody(req)
  if (!currentPassword || !newPassword) {
    return apiError("Current and new password are required")
  }
  if (newPassword.length < 6) {
    return apiError("New password must be at least 6 characters")
  }

  const existing = await prisma.user.findUnique({ where: { id: user.id } })
  if (!existing) {
    return apiError("User not found", 404)
  }

  const valid = await bcrypt.compare(currentPassword, existing.password)
  if (!valid) {
    return apiError("Current password is incorrect", 401)
  }

  const hashed = await bcrypt.hash(newPassword, 12)
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed, mustChangePassword: false },
  })

  broadcastEvent({
    type: "auth_login",
    data: { userId: user.id, email: user.email, role: existing.role, redirectTo: "/" },
    timestamp: new Date().toISOString(),
  })

  return apiJson({ success: true })
}
