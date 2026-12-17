
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"

export async function loginUser({ username, password }) {
  const identifier = typeof username === "string" ? username.trim() : ""
  if (!identifier || !password) {
    throw new Error("Username and password are required")
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ username: identifier }, { email: identifier }],
    },
  })

  if (!user || !user.passwordHash) {
    throw new Error("Invalid username or password")
  }

  const validPassword = await bcrypt.compare(
    password,
    user.passwordHash
  )

  if (!validPassword) {
    throw new Error("Invalid password")
  }

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
  }
}