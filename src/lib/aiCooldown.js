import { redisClient } from "@/lib/redis"

const globalForAi = globalThis

if (!globalForAi.aiCooldowns) {
  globalForAi.aiCooldowns = new Map()
}

export const aiCooldowns = globalForAi.aiCooldowns
export const COOLDOWN_DURATION_MS = 2 * 60 * 1000 // 2 minutes
const COOLDOWN_TTL_SECONDS = Math.ceil(COOLDOWN_DURATION_MS / 1000)

function cooldownKey(userId) {
  return `ai:cooldown:${userId}`
}

/**
 * Check whether the user is currently in an AI cooldown window.
 * Uses Redis when available and falls back to the in-memory Map.
 */
export async function getAiCooldownRemainingSeconds(userId) {
  if (!userId) return 0
  const now = Date.now()

  try {
    const raw = await redisClient.get(cooldownKey(userId))
    if (raw) {
      const lastRequestTime = Number(raw)
      if (!Number.isNaN(lastRequestTime)) {
        const elapsed = now - lastRequestTime
        if (elapsed < COOLDOWN_DURATION_MS) {
          return Math.ceil((COOLDOWN_DURATION_MS - elapsed) / 1000)
        }
      }
    }
  } catch {
    // Fall back to in-memory map below
  }

  if (aiCooldowns.has(userId)) {
    const elapsed = now - aiCooldowns.get(userId)
    if (elapsed < COOLDOWN_DURATION_MS) {
      return Math.ceil((COOLDOWN_DURATION_MS - elapsed) / 1000)
    }
  }

  return 0
}

/**
 * Record an AI request timestamp in both Redis (with TTL) and memory.
 */
export async function setAiCooldown(userId) {
  if (!userId) return
  const now = Date.now()
  aiCooldowns.set(userId, now)

  try {
    await redisClient.set(cooldownKey(userId), String(now), { EX: COOLDOWN_TTL_SECONDS })
  } catch {
    // In-memory map already recorded
  }
}
