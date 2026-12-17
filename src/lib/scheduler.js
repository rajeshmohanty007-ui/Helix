const PRIORITY_RANK = { high: 3, medium: 2, low: 1 }

/**
 * Convert "HH:MM" into minutes from midnight [0..1440].
 */
export function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return null
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h < 0 || h > 24 || m < 0 || m > 59) return null
  return Math.min(1440, h * 60 + m)
}

/**
 * Convert minutes from midnight [0..1440] into "HH:MM".
 */
export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(1440, Math.round(totalMinutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

/**
 * Parse task duration strings like "2 hrs", "30 mins", "1.5 hours", "1 day" into minutes.
 */
export function parseDurationMinutes(durationStr, defaultMinutes = 60) {
  if (!durationStr || typeof durationStr !== "string") return defaultMinutes
  const lower = durationStr.toLowerCase()

  const dayMatch = lower.match(/([\d.]+)\s*days?/)
  if (dayMatch) {
    const days = parseFloat(dayMatch[1])
    if (days > 0) return Math.round(days * 4 * 60)
  }

  let total = 0
  const hrMatch = lower.match(/([\d.]+)\s*(?:hrs?|hours?)/)
  if (hrMatch) total += parseFloat(hrMatch[1]) * 60

  const minMatch = lower.match(/([\d.]+)\s*(?:mins?|minutes?)/)
  if (minMatch) total += parseFloat(minMatch[1])

  if (total <= 0) return defaultMinutes
  return Math.max(15, Math.round(total))
}

/**
 * Parse interval strings such as "22:00 - 06:00" or "13:00-14:00, 17:00-18:00"
 * into daily blocked [startMin, endMin] ranges. Handles overnight wraparound.
 */
function parseBlockedRanges(spec) {
  if (!spec || typeof spec !== "string" || spec.trim().toLowerCase() === "none") {
    return []
  }

  const ranges = []
  const parts = spec.split(/[,;\n]+/)

  for (const part of parts) {
    const match = part.trim().match(/(\d{1,2}:\d{2})\s*[-–to]+\s*(\d{1,2}:\d{2})/i)
    if (!match) continue
    const start = timeToMinutes(match[1])
    const end = timeToMinutes(match[2])
    if (start === null || end === null) continue

    if (end > start) {
      ranges.push([start, end])
    } else if (end < start) {
      // Overnight interval (e.g. 22:00 - 06:00) blocks [start, 1440] and [0, end]
      ranges.push([start, 1440])
      ranges.push([0, end])
    }
  }

  return ranges
}

/**
 * Merge overlapping [start, end] intervals and return free gaps within [0, 1440].
 */
function computeFreeSlots(blockedIntervals) {
  const sorted = blockedIntervals
    .filter(([s, e]) => e > s)
    .map(([s, e]) => [Math.max(0, s), Math.min(1440, e)])
    .sort((a, b) => a[0] - b[0])

  const merged = []
  for (const interval of sorted) {
    if (merged.length === 0 || interval[0] > merged[merged.length - 1][1]) {
      merged.push([...interval])
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], interval[1])
    }
  }

  const free = []
  let cursor = 0
  for (const [bStart, bEnd] of merged) {
    if (bStart > cursor) {
      free.push([cursor, bStart])
    }
    cursor = Math.max(cursor, bEnd)
  }
  if (cursor < 1440) {
    free.push([cursor, 1440])
  }
  return free
}

function normalizeDeadlineDate(deadline) {
  if (!deadline || deadline === "No deadline") return null
  const datePart = String(deadline).split("T")[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : null
}

/**
 * Deterministic 7-day interval-packing scheduler.
 * Respects sleeping hours, unavailable hours, existing events, deadlines,
 * daily work limits, and splits long tasks into >= 30-min blocks when needed.
 */
export function scheduleTasksDeterministically({
  dates,
  tasks,
  existingBusyEvents = [],
  sleepingHours = "22:00 - 06:00",
  unavailableHours = "None",
  workHoursPerDay = 8,
  now = new Date(),
}) {
  const maxDailyMinutes = Math.max(60, Math.round((Number(workHoursPerDay) || 8) * 60))
  const baseBlocked = [
    ...parseBlockedRanges(sleepingHours),
    ...parseBlockedRanges(unavailableHours),
  ]

  // Round current time up to next 15-min mark for today so we don't schedule in the past
  const todayStr = dates[0]
  const currentMinutesToday = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15

  const dayState = new Map()
  for (const dateStr of dates) {
    const blocked = [...baseBlocked]
    if (dateStr === todayStr && currentMinutesToday > 0) {
      blocked.push([0, Math.min(1440, currentMinutesToday)])
    }

    for (const evt of existingBusyEvents) {
      if (evt.date !== dateStr) continue
      const s = timeToMinutes(evt.startTime)
      const e = timeToMinutes(evt.endTime)
      if (s !== null && e !== null && e > s) {
        blocked.push([s, e])
      }
    }

    dayState.set(dateStr, {
      freeSlots: computeFreeSlots(blocked),
      usedMinutes: 0,
    })
  }

  // Sort tasks: earliest deadline first, then High > Medium > Low priority
  const sortedTasks = [...tasks].sort((a, b) => {
    const da = normalizeDeadlineDate(a.deadline)
    const db = normalizeDeadlineDate(b.deadline)
    if (da && db && da !== db) return da.localeCompare(db)
    if (da && !db) return -1
    if (!da && db) return 1

    const pa = PRIORITY_RANK[String(a.priority || "medium").toLowerCase()] || 2
    const pb = PRIORITY_RANK[String(b.priority || "medium").toLowerCase()] || 2
    return pb - pa
  })

  const scheduledEvents = []
  const unscheduledTaskIds = []
  const MIN_SPLIT_MINUTES = 30

  for (const task of sortedTasks) {
    const totalNeeded = parseDurationMinutes(task.duration, 60)
    const deadlineDate = normalizeDeadlineDate(task.deadline)
    const priorityLower = String(task.priority || "medium").toLowerCase()
    const validPriority = PRIORITY_RANK[priorityLower] ? priorityLower : "medium"

    // Eligible days on or before deadline (if specified)
    const eligibleDates = deadlineDate
      ? dates.filter((d) => d <= deadlineDate)
      : dates

    if (eligibleDates.length === 0) {
      unscheduledTaskIds.push(task.id)
      continue
    }

    let remaining = totalNeeded
    const chunks = []

    for (const dateStr of eligibleDates) {
      if (remaining <= 0) break
      const state = dayState.get(dateStr)
      const dailyBudget = maxDailyMinutes - state.usedMinutes
      if (dailyBudget < MIN_SPLIT_MINUTES && remaining >= MIN_SPLIT_MINUTES) continue

      for (let i = 0; i < state.freeSlots.length && remaining > 0; i++) {
        const slot = state.freeSlots[i]
        const slotLen = slot[1] - slot[0]
        const budgetLeft = maxDailyMinutes - state.usedMinutes
        const alloc = Math.min(remaining, slotLen, budgetLeft)

        if (alloc < MIN_SPLIT_MINUTES && remaining >= MIN_SPLIT_MINUTES) continue
        if (alloc <= 0) continue

        chunks.push({
          date: dateStr,
          startMin: slot[0],
          endMin: slot[0] + alloc,
        })

        slot[0] += alloc
        state.usedMinutes += alloc
        remaining -= alloc
      }
    }

    if (chunks.length === 0 || remaining > 0) {
      // Roll back partial allocation if task couldn't fit completely
      for (const chunk of chunks) {
        const state = dayState.get(chunk.date)
        state.usedMinutes -= chunk.endMin - chunk.startMin
        state.freeSlots.push([chunk.startMin, chunk.endMin])
        state.freeSlots.sort((a, b) => a[0] - b[0])
      }
      unscheduledTaskIds.push(task.id)
      continue
    }

    const totalParts = chunks.length
    chunks.forEach((chunk, idx) => {
      const title = totalParts > 1 ? `${task.title} (Part ${idx + 1})` : task.title
      const baseDesc = task.description ? `${task.description} ` : ""
      scheduledEvents.push({
        taskId: task.id,
        projectId: task.projectId || null,
        title,
        description: `${baseDesc}[AI Scheduled]`.trim(),
        date: chunk.date,
        startTime: minutesToTime(chunk.startMin),
        endTime: minutesToTime(chunk.endMin),
        priority: validPriority,
        type: "task",
      })
    })
  }

  return { scheduledEvents, unscheduledTaskIds }
}
