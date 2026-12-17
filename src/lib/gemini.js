const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504])

/**
 * Strip optional markdown code fences and parse JSON returned by Gemini.
 */
function parseModelJson(rawText) {
  let text = String(rawText || "").trim()
  if (text.startsWith("```")) {
    text = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/, "")
      .replace(/\s*```$/, "")
  }
  return JSON.parse(text)
}

/**
 * Call Gemini generateContent with model fallback and timeout protection.
 */
export async function callGeminiJson(promptText, { timeoutMs = 12000 } = {}) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error("Gemini API key is not configured on the server.")
  }

  const primaryModel = process.env.GEMINI_MODEL || "gemini-3.5-flash"
  const models = primaryModel === "gemini-2.5-flash"
    ? [primaryModel]
    : [primaryModel, "gemini-2.5-flash"]

  let lastError = null

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      )

      const result = await response.json()
      if (!response.ok) {
        const message = result?.error?.message || `Gemini HTTP ${response.status}`
        lastError = new Error(message)
        if (RETRYABLE_STATUSES.has(response.status)) {
          continue
        }
        throw lastError
      }

      const textResponse = result?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!textResponse) {
        lastError = new Error("Empty response received from AI model.")
        continue
      }

      return { data: parseModelJson(textResponse), model }
    } catch (err) {
      lastError = err
    }
  }

  throw lastError || new Error("AI generation is currently unavailable.")
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "into", "this", "that", "your",
  "task", "make", "create", "update", "work", "about", "need", "will",
])

/**
 * Deterministic fallback metadata generator when Gemini is unavailable due to demand spikes.
 */
export function buildFallbackTaskMetadata(title, description = "") {
  const cleanTitle = String(title || "").trim()
  const lower = `${cleanTitle} ${description}`.toLowerCase()

  let priority = "Medium"
  if (/(urgent|asap|critical|bug|fix|crash|deadline|exam|submit|deploy|prod)/.test(lower)) {
    priority = "High"
  } else if (/(optional|later|idea|explore|read|cleanup|refactor)/.test(lower)) {
    priority = "Low"
  }

  let duration = "1.5 hrs"
  if (/(quick|email|call|reply|check|review|standup)/.test(lower)) {
    duration = "30 mins"
  } else if (/(build|implement|design|study|project|presentation|report|migrate|write)/.test(lower)) {
    duration = "3 hrs"
  }

  const words = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))

  const tags = Array.from(new Set(words)).slice(0, 3)
  if (tags.length === 0) tags.push("general")

  const subtasks = [
    `Define requirements and scope for "${cleanTitle}"`,
    `Complete core implementation / execution for "${cleanTitle}"`,
    `Review, test, and finalize "${cleanTitle}"`,
  ]

  return {
    description: description?.trim()
      ? description.trim()
      : `Plan, execute, and verify deliverables for: ${cleanTitle}.`,
    priority,
    duration,
    subtasks,
    tags,
  }
}
