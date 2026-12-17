import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/requestAuth"

export async function GET(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const query = searchParams.get("q")?.trim() || ""

    const users = await prisma.user.findMany({
      where: query
        ? {
            OR: [
              { username: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      select: {
        id: true,
        username: true,
        email: true,
      },
      orderBy: {
        username: "asc",
      },
      ...(query ? { take: 10 } : {}),
    })
    return Response.json(users)
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }
}
