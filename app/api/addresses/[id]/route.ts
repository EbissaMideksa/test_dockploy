import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }
  const { id } = await params
  const address = await prisma.address.findUnique({ where: { id } })
  if (!address || address.userId !== user.id) {
    return apiError("Address not found", 404)
  }
  const { label, name, phone, street, city, region, postalCode, country, isDefault } = await readBody(req)

  if (isDefault) {
    await prisma.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } })
  }

  const updated = await prisma.address.update({
    where: { id },
    data: { label, name, phone, street, city, region, postalCode, country, isDefault: isDefault === true },
  })
  return apiJson(updated)
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }
  const { id } = await params
  const address = await prisma.address.findUnique({ where: { id } })
  if (!address || address.userId !== user.id) {
    return apiError("Address not found", 404)
  }
  await prisma.address.delete({ where: { id } })
  return apiJson({ success: true })
}
