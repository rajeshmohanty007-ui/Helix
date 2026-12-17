import crypto from "crypto"
import { headers } from "next/headers"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"

export const DEFAULT_TOKEN_TTL_SECONDS = 180 * 24 * 60 * 60 // 6 months

function getJwtSecret() {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is not configured")
  }
  return secret
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8")
  return buf.toString("base64url")
}

function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8")
}

/**
 * Sign a short/medium-lived HS256 JWT for mobile (React Native) clients.
 */
export function signMobileToken(user, expiresInSeconds = DEFAULT_TOKEN_TTL_SECONDS) {
  const secret = getJwtSecret()
  const now = Math.floor(Date.now() / 1000)

  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      id: user.id,
      username: user.username,
      email: user.email || null,
      role: user.role || "member",
      iat: now,
      exp: now + expiresInSeconds,
    })
  )

  const signingInput = `${header}.${payload}`
  const signature = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest("base64url")

  return `${signingInput}.${signature}`
}

/**
 * Verify an HS256 Bearer token and return a session-compatible object, or null.
 */
export function verifyMobileToken(token) {
  if (!token || typeof token !== "string") return null
  const parts = token.split(".")
  if (parts.length !== 3) return null

  try {
    const [headerB64, payloadB64, sigB64] = parts
    const secret = getJwtSecret()
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url")

    const sigBuf = Buffer.from(sigB64)
    const expectedBuf = Buffer.from(expectedSig)
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null
    }

    const payload = JSON.parse(base64UrlDecode(payloadB64))
    const now = Math.floor(Date.now() / 1000)
    if (!payload.id || (payload.exp && payload.exp < now)) {
      return null
    }

    return {
      user: {
        id: payload.id,
        username: payload.username,
        email: payload.email || null,
        role: payload.role || "member",
      },
      authType: "bearer",
    }
  } catch {
    return null
  }
}

/**
 * Resolve authenticated session from either Authorization: Bearer <jwt>
 * (for React Native / mobile clients) or NextAuth cookies (for web).
 */
export async function getAuthSession(req) {
  try {
    let authHeader = req?.headers?.get?.("authorization") || req?.headers?.authorization
    if (!authHeader) {
      const hdrs = await headers()
      authHeader = hdrs.get("authorization")
    }

    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim()
      const bearerSession = verifyMobileToken(token)
      if (bearerSession) {
        return bearerSession
      }
      return null
    }
  } catch {
    // Fall back to NextAuth session if headers() is unavailable
  }

  return await getServerSession(authOptions)
}
