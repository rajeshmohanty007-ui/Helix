import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/requestAuth"
import { recalculateProductivityScore } from "@/lib/dashboard"
import { expandEvents } from "@/lib/recurrence"

export async function GET(req) {
  try {
    const session = await getAuthSession(req)
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = session.user.id

    let user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        streak: true,
        lastActive: true,
        productivityScore: true,
      },
    })

    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 })
    }

    const now = new Date()
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    let streakUpdated = false

    if (!user.lastActive) {
      user = await prisma.user.update({
        where: { id: userId },
        data: { streak: 1, lastActive: now },
        select: { id: true, username: true, streak: true, lastActive: true, productivityScore: true },
      })
      streakUpdated = true
    } else {
      const lastActiveDate = new Date(user.lastActive)
      const lastActiveMidnight = new Date(
        lastActiveDate.getFullYear(),
        lastActiveDate.getMonth(),
        lastActiveDate.getDate()
      )
      const diffDays = Math.round((todayMidnight.getTime() - lastActiveMidnight.getTime()) / (1000 * 60 * 60 * 24))

      if (diffDays === 1) {
        user = await prisma.user.update({
          where: { id: userId },
          data: { streak: user.streak + 1, lastActive: now },
          select: { id: true, username: true, streak: true, lastActive: true, productivityScore: true },
        })
        streakUpdated = true
      } else if (diffDays > 1) {
        user = await prisma.user.update({
          where: { id: userId },
          data: { streak: 1, lastActive: now },
          select: { id: true, username: true, streak: true, lastActive: true, productivityScore: true },
        })
        streakUpdated = true
      } else if (diffDays === 0) {
        // Avoid redundant DB write on every refresh if updated within last 5 minutes
        if (now.getTime() - lastActiveDate.getTime() > 5 * 60 * 1000) {
          await prisma.user.update({
            where: { id: userId },
            data: { lastActive: now },
          })
        }
      }
    }

    if (streakUpdated) {
      await recalculateProductivityScore(userId)
      const refreshed = await prisma.user.findUnique({
        where: { id: userId },
        select: { productivityScore: true },
      })
      if (refreshed) user.productivityScore = refreshed.productivityScore
    }

    const futureWindow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

    // Run independent queries in parallel using SQL counts & narrow window filters
    const [projects, totalTasks, completedTasks, nearestByDate, fallbackNearest, rawEvents] = await Promise.all([
      prisma.project.findMany({
        where: {
          OR: [{ creatorId: userId }, { members: { some: { id: userId } } }],
        },
        select: { id: true, status: true },
      }),
      prisma.task.count({ where: { userId } }),
      prisma.task.count({ where: { userId, completed: true } }),
      prisma.task.findFirst({
        where: { userId, completed: false, deadlineAt: { gte: todayMidnight } },
        orderBy: { deadlineAt: "asc" },
        select: { title: true, deadline: true },
      }),
      prisma.task.findFirst({
        where: { userId, completed: false, deadline: { not: "" } },
        orderBy: { deadline: "asc" },
        select: { title: true, deadline: true },
      }),
      prisma.calendarEvent.findMany({
        where: {
          AND: [
            {
              OR: [{ creatorId: userId }, { assignees: { some: { id: userId } } }],
            },
            {
              OR: [
                { repeat: { not: "none" } },
                { date: { gte: todayMidnight, lte: futureWindow } },
              ],
            },
          ],
        },
        orderBy: { date: "asc" },
      }),
    ])

    const activeProjectsCount = projects.filter((p) => p.status !== "completed").length
    const completedProjectsCount = projects.filter((p) => p.status === "completed").length
    const remainingTasks = totalTasks - completedTasks
    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
    const nearestTask = nearestByDate || fallbackNearest

    const expandedUpcoming = expandEvents(rawEvents, {
      start: now,
      end: futureWindow,
    }).slice(0, 3)

    const formattedEvents = expandedUpcoming.map((evt) => ({
      title: evt.title,
      time: `${evt.startTime} - ${evt.endTime} (${new Date(evt.date).toLocaleDateString()})`,
    }))

    const projectIds = projects.map((p) => p.id)
    const recentActivities = projectIds.length > 0
      ? await prisma.recentActivity.findMany({
          where: { projectId: { in: projectIds } },
          orderBy: { createdAt: "desc" },
          take: 10,
        })
      : []

    return Response.json({
      user: {
        username: user.username,
        streak: user.streak,
        productivityScore: user.productivityScore,
      },
      stats: {
        activeProjects: activeProjectsCount,
        completedProjects: completedProjectsCount,
        remainingTasks,
      },
      activity: {
        progress,
        completedTasks,
        totalTasks,
        deadlineTask: nearestTask ? nearestTask.title : "No upcoming deadlines",
        deadlineTime: nearestTask ? nearestTask.deadline : "-",
        upcomingEvents: formattedEvents,
      },
      recentActivities,
    })
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }
}
