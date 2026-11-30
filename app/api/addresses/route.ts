import { getApiUser, readBody, apiError, apiJson } from "@/lib/api"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  })
  return apiJson(addresses)
}

export async function POST(req: Request) {
  const user = await getApiUser()
  if (!user) {
    return apiError("Unauthenticated", 401)
  }
  const { label, name, phone, street, city, region, postalCode, country, isDefault } = await readBody(req)
  if (!street || !city) {
    return apiError("Street and city are required")
  }

  if (isDefault) {
    await prisma.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } })
  }

  const address = await prisma.address.create({
    data: {
      userId: user.id,
      label: label || "Home",
      name,
      phone,
      street,
      city,
      region,
      postalCode,
      country: country || "ET",
      isDefault: isDefault === true,
    },
  })
  return apiJson(address, 201)
}
