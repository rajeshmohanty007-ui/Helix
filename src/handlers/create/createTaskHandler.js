import { getAuthSession } from "@/lib/requestAuth"
import { createTask } from "@/services/create/createTask"
import { getAiCooldownRemainingSeconds, setAiCooldown } from "@/lib/aiCooldown"
import { callGeminiJson } from "@/lib/gemini"

export async function createTaskHandler(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const userId = session.user.id
    const body = await req.json()

    let subtasks = body.subtasks || []
    let tags = body.tags || []

    const hasPreGenerated = subtasks.length > 0 || tags.length > 0
    const remainingCooldown = hasPreGenerated ? 1 : await getAiCooldownRemainingSeconds(userId)

    if (!hasPreGenerated && remainingCooldown === 0 && body.title && body.title.trim()) {
      try {
        if (process.env.GEMINI_API_KEY) {
          const promptText = `
You are a task organizer. Generate 3 to 5 clear, actionable subtask titles and 2 to 3 relevant single-word tags for this task.

Task Title: "${body.title}"
Task Description: "${body.description || ""}"

Output MUST be a JSON object with this exact schema:
{
  "subtasks": ["subtask title 1", "subtask title 2", ...],
  "tags": ["tag1", "tag2", ...]
}

Respond ONLY with the raw JSON string. Do not add markdown code blocks or styling.
`
          const { data: parsed } = await callGeminiJson(promptText, { timeoutMs: 8000 })
          if (Array.isArray(parsed?.subtasks)) subtasks = parsed.subtasks
          if (Array.isArray(parsed?.tags)) tags = parsed.tags
          await setAiCooldown(userId)
        }
      } catch (err) {
        console.warn("Failed to generate subtasks/tags via Gemini:", err.message)
      }
    }

    const task = await createTask({
      title: body.title,
      description: body.description,
      priority: body.priority,
      deadline: body.deadline,
      duration: body.duration,
      taskList: body.taskList,
      projectId: body.projectId,
      objectiveId: body.objectiveId,
      userId,
      subtasks,
      tags,
    })

    return Response.json({
      success: true,
      task,
    })
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    )
  }
}
