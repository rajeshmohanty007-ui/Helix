/**
 * Parse a flexible deadline string (e.g. "2026-12-20", ISO string, or "No deadline")
 * into a Date object for indexed DB sorting/filtering, or null if not a valid date.
 */
export function parseDeadlineDate(deadline) {
  if (!deadline || typeof deadline !== "string") return null
  const trimmed = deadline.trim()
  if (!trimmed || trimmed.toLowerCase() === "no deadline") return null

  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59.000Z`
    : trimmed

  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}
