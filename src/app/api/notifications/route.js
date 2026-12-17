import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/requestAuth"

export async function GET(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = session.user.id
    const now = new Date()
    const oneDayAhead = new Date(now.getTime() + 24 * 60 * 60 * 1000)

    // 1. Fetch candidate tasks, events, and projects in parallel with tight limits
    const [tasks, events, projects] = await Promise.all([
      prisma.task.findMany({
        where: {
          userId,
          completed: false,
          OR: [
            { deadlineAt: { lte: oneDayAhead } },
            { deadline: { not: "No deadline" } },
          ],
        },
        select: { id: true, title: true, deadline: true, deadlineAt: true, priority: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.calendarEvent.findMany({
        where: {
          creatorId: userId,
          date: { gte: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1), lte: oneDayAhead },
        },
        select: { id: true, title: true, date: true, startTime: true, endTime: true },
        orderBy: { date: "asc" },
        take: 15,
      }),
      prisma.project.findMany({
        where: {
          OR: [{ creatorId: userId }, { members: { some: { id: userId } } }],
        },
        select: { id: true },
      }),
    ])

    const projectIds = projects.map((p) => p.id)
    const activities = projectIds.length > 0
      ? await prisma.recentActivity.findMany({
          where: { projectId: { in: projectIds } },
          orderBy: { createdAt: "desc" },
          take: 15,
        })
      : []

    const candidates = []

    for (const t of tasks) {
      const deadlineDate = t.deadlineAt || (t.deadline && t.deadline !== "No deadline" ? new Date(t.deadline) : null)
      if (deadlineDate && !Number.isNaN(deadlineDate.getTime())) {
        const oneDayBefore = deadlineDate.getTime() - 24 * 60 * 60 * 1000
        if (now.getTime() >= oneDayBefore) {
          candidates.push({
            userId,
            sourceKey: `task-${t.id}`,
            type: "task",
            title: "Task Deadline Alert",
            message: `Task: "${t.title}" is due on ${t.deadline}. Priority: ${t.priority}`,
            actionUrl: "/tasks",
            createdAt: t.createdAt,
          })
        }
      }
    }

    for (const e of events) {
      if (!e.date || !e.startTime) continue
      const eventDate = new Date(e.date)
      const [hours, minutes] = e.startTime.split(":").map(Number)
      const eventStart = new Date(
        eventDate.getUTCFullYear(),
        eventDate.getUTCMonth(),
        eventDate.getUTCDate(),
        hours || 0,
        minutes || 0,
        0
      )
      if (now.getTime() >= eventStart.getTime() - 10 * 60 * 1000) {
        candidates.push({
          userId,
          sourceKey: `event-${e.id}`,
          type: "event",
          title: "Calendar Event Reminders",
          message: `Event: "${e.title}" is scheduled on ${eventDate.toLocaleDateString()} at ${e.startTime} - ${e.endTime}.`,
          actionUrl: "/calendar",
          createdAt: e.date,
        })
      }
    }

    for (const act of activities) {
      candidates.push({
        userId,
        sourceKey: `activity-${act.id}`,
        type: "project",
        title: `Project Activity in "${act.projectName}"`,
        message: `@${act.username} performed: ${act.action}${act.description ? ` (${act.description})` : ""}`,
        actionUrl: "/projects",
        createdAt: act.createdAt,
      })
    }

    candidates.push({
      userId,
      sourceKey: "system-welcome",
      type: "system",
      title: "Welcome to Helix!",
      message: "Start organizing your objectives, logging tasks, chatting in project channels, and customization settings.",
      actionUrl: "/dashboard",
      createdAt: new Date(now.getTime() - 3600000 * 2),
    })

    if (candidates.length > 0) {
      await prisma.notification.createMany({
        data: candidates,
        skipDuplicates: true,
      })
    }

    const notifications = await prisma.notification.findMany({
      where: { userId, dismissed: false },
      orderBy: { createdAt: "desc" },
      take: 50,
    })

    return Response.json(notifications)
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const { id, ids, read, dismissed } = body

    const targetIds = Array.isArray(ids) ? ids : id ? [id] : null
    const data = {}
    if (read !== undefined) data.read = Boolean(read)
    if (dismissed !== undefined) data.dismissed = Boolean(dismissed)

    if (Object.keys(data).length === 0) {
      return Response.json({ error: "No update fields provided" }, { status: 400 })
    }

    const where = targetIds
      ? { userId: session.user.id, OR: [{ id: { in: targetIds } }, { sourceKey: { in: targetIds } }] }
      : { userId: session.user.id }

    const result = await prisma.notification.updateMany({ where, data })
    return Response.json({ success: true, count: result.count })
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")

    const where = id
      ? { userId: session.user.id, OR: [{ id }, { sourceKey: id }] }
      : { userId: session.user.id, dismissed: false }

    const result = await prisma.notification.updateMany({
      where,
      data: { dismissed: true },
    })

    return Response.json({ success: true, count: result.count })
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }
}
