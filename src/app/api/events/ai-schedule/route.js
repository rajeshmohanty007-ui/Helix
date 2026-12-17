import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/requestAuth"
import { expandEvents } from "@/lib/recurrence"
import { callGeminiJson } from "@/lib/gemini"
import { scheduleTasksDeterministically } from "@/lib/scheduler"

export async function POST(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = session.user.id
    const body = await req.json()
    const { sleepingHours, unavailableHours, workHoursPerDay, mode } = body

    // 1. Get the list of dates for the next 7 days (including today)
    const dates = []
    const now = new Date()
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000)
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, "0")
      const day = String(d.getDate()).padStart(2, "0")
      dates.push(`${y}-${m}-${day}`)
    }

    // 2. Fetch all uncompleted tasks for the user
    const tasks = await prisma.task.findMany({
      where: {
        userId,
        completed: false,
      },
    })

    // 3. Filter tasks: identify next 7 days vs beyond 7 days
    let hasMoreThan7Days = false
    const tasksWithin7Days = []

    for (const task of tasks) {
      if (task.deadline && task.deadline !== "No deadline") {
        const deadlineDateStr = task.deadline.split("T")[0]
        const deadlineDate = new Date(deadlineDateStr + "T00:00:00")
        const todayDate = new Date(dates[0] + "T00:00:00")
        const diffTime = deadlineDate.getTime() - todayDate.getTime()
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

        if (diffDays > 6) {
          hasMoreThan7Days = true
        } else {
          tasksWithin7Days.push(task)
        }
      } else {
        // No deadline tasks are included in next 7 days optimization
        tasksWithin7Days.push(task)
      }
    }

    // 4. Fetch existing calendar events for the next 7 days (including recurring instances)
    const startDate = new Date(dates[0] + "T00:00:00Z")
    const endDate = new Date(dates[6] + "T23:59:59Z")

    const allEvents = await prisma.calendarEvent.findMany({
      where: {
        creatorId: userId,
        OR: [
          { repeat: { not: "none" } },
          { date: { gte: startDate, lte: endDate } },
        ],
      },
    })

    const calendarEvents = expandEvents(allEvents, {
      start: startDate,
      end: endDate,
    })

    // Exclude previously AI-scheduled events from busy slots calculation
    const existingBusyEvents = calendarEvents
      .filter(evt => !evt.description || !evt.description.includes("[AI Scheduled]"))
      .map(evt => {
        // Extract YYYY-MM-DD from DateTime object
        const dObj = new Date(evt.date)
        const y = dObj.getUTCFullYear()
        const m = String(dObj.getUTCMonth() + 1).padStart(2, "0")
        const d = String(dObj.getUTCDate()).padStart(2, "0")
        return {
          id: evt.id,
          title: evt.title,
          date: `${y}-${m}-${d}`,
          startTime: evt.startTime,
          endTime: evt.endTime,
        }
      })

    // 5. Schedule tasks: use Gemini when available, otherwise fall back cleanly to deterministic interval-packing
    const taskMap = new Map(tasksWithin7Days.map((t) => [t.id, t]))
    let scheduledEvents = []
    let unscheduledTaskIds = []
    let schedulerEngine = "deterministic"

    const apiKey = process.env.GEMINI_API_KEY
    if (mode !== "deterministic" && apiKey && tasksWithin7Days.length > 0) {
      const currentLocalTime = new Date().toISOString()

      const promptText = `
You are an expert AI productivity assistant. Optimize the user's task schedule for the next 7 days.
You must schedule as many tasks as possible into the free time slots of the next 7 days, respecting the user's daily work limits, sleeping hours, unavailable hours, and existing calendar events.

Context:
- Current Local Time is: ${currentLocalTime}
- Next 7 Days Dates: ${JSON.stringify(dates)}
- User Constraints:
  * Sleeping Hours: "${sleepingHours || "22:00 - 06:00"}" (No tasks should be scheduled during this interval of any day. Note: e.g. 22:00-06:00 means 22:00 of Day X to 06:00 of Day X+1)
  * Unavailable Hours: "${unavailableHours || "None"}" (No tasks should be scheduled during these intervals)
  * Maximum Work Hours Per Day: ${workHoursPerDay || 8} hours
- Existing Calendar Events (Fixed commitments - DO NOT overlap tasks here):
${JSON.stringify(existingBusyEvents, null, 2)}
- Tasks to Schedule:
${JSON.stringify(
  tasksWithin7Days.map(t => ({
    id: t.id,
    title: t.title,
    description: t.description || "",
    priority: t.priority,
    duration: t.duration, // E.g., "2 hrs", "30 mins", "1.5 hrs"
    deadline: t.deadline, // Target deadline date/time or "No deadline"
  })),
  null,
  2
)}

Scheduling Constraints & Rules:
1. Do not schedule tasks during sleeping hours, unavailable hours, or existing busy calendar events.
2. The total scheduled duration on any day MUST NOT exceed the maximum work hours per day limit.
3. Tasks MUST NOT overlap.
4. Schedule tasks chronologically within the 7-day dates array. If a task has a deadline, it MUST be scheduled on or before its deadline date.
5. Prioritize High priority tasks to be scheduled earlier in the week or day.
6. **Task Splitting**: If a task has a long duration (e.g. 3 hours or more) or if a contiguous block is unavailable, you CAN split it into smaller slots (e.g., "Create Presentation (Part 1)" for 2 hrs, "Create Presentation (Part 2)" for 1 hr) on the same day or across different days. The sum of durations of all split slots must equal the task's original duration.
7. Return a list of events to insert.
8. If a task cannot be scheduled at all due to constraints, add its ID to the "unscheduledTaskIds" array.

Output format MUST be a JSON object with this schema:
{
  "scheduledEvents": [
    {
      "taskId": string,
      "title": string,
      "description": string, // Include "[AI Scheduled]" prefix or suffix here, e.g. "Description detail [AI Scheduled]"
      "date": "YYYY-MM-DD",
      "startTime": "HH:MM", // 24hr format
      "endTime": "HH:MM", // 24hr format
      "priority": "low" | "medium" | "high",
      "type": "task"
    }
  ],
  "unscheduledTaskIds": [string]
}

Respond ONLY with raw JSON. Do not wrap it in markdown code blocks or add any comments.
`
      try {
        const { data } = await callGeminiJson(promptText, { timeoutMs: 15000 })
        if (Array.isArray(data?.scheduledEvents)) {
          scheduledEvents = data.scheduledEvents
          unscheduledTaskIds = Array.isArray(data.unscheduledTaskIds) ? data.unscheduledTaskIds : []
          schedulerEngine = "ai"
        }
      } catch (aiErr) {
        console.warn("Gemini scheduler unavailable, using deterministic fallback:", aiErr.message)
      }
    }

    if (schedulerEngine !== "ai") {
      const result = scheduleTasksDeterministically({
        dates,
        tasks: tasksWithin7Days,
        existingBusyEvents,
        sleepingHours: sleepingHours || "22:00 - 06:00",
        unavailableHours: unavailableHours || "None",
        workHoursPerDay: workHoursPerDay || 8,
        now,
      })
      scheduledEvents = result.scheduledEvents
      unscheduledTaskIds = result.unscheduledTaskIds
    }

    // 6. Delete all previously AI-scheduled calendar events in the 7-day range
    // AI scheduled events contain [AI Scheduled] in their description.
    await prisma.calendarEvent.deleteMany({
      where: {
        creatorId: userId,
        description: {
          contains: "[AI Scheduled]",
        },
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
    })

    // 7. Write the newly generated events to the DB
    if (scheduledEvents.length > 0) {
      const dbEventsData = scheduledEvents.map(evt => {
        // Ensure description contains the AI marker
        let desc = evt.description || ""
        if (!desc.includes("[AI Scheduled]")) {
          desc = desc ? `${desc} [AI Scheduled]` : "[AI Scheduled]"
        }
        const linkedTask = evt.taskId ? taskMap.get(evt.taskId) : null

        return {
          title: evt.title,
          description: desc,
          date: new Date(evt.date + "T00:00:00Z"),
          startTime: evt.startTime,
          endTime: evt.endTime,
          type: "task",
          priority: evt.priority || "medium",
          status: "pending",
          repeat: "none",
          creatorId: userId,
          taskId: linkedTask ? linkedTask.id : null,
          projectId: evt.projectId || linkedTask?.projectId || null,
        }
      })

      await prisma.calendarEvent.createMany({
        data: dbEventsData,
      })
    }

    // Determine the alert message to send to the client
    const hasUnscheduled = unscheduledTaskIds.length > 0 || hasMoreThan7Days
    const fallbackNote = schedulerEngine === "deterministic"
      ? " (Generated using fast deterministic scheduler.)"
      : ""
    const alertMessage = hasUnscheduled
      ? `You have too many tasks. Only next seven days tasks are shown. Prioritise deadlines first. You can edit any tasks as you like.${fallbackNote}`
      : `Your optimized schedule has been created, you can view it in the calendar section. You are free to edit any tasks as you like.${fallbackNote}`

    return Response.json({
      success: true,
      schedulerEngine,
      alertMessage,
      scheduledCount: scheduledEvents.length,
      unscheduledCount: unscheduledTaskIds.length,
    })

  } catch (error) {
    console.error("AI scheduler error:", error)
    return Response.json({ error: error.message }, { status: 500 })
  }
}
