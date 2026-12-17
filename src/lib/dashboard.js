import { prisma } from "@/lib/prisma"

export async function recalculateProductivityScore(userId) {
  try {
    if (!userId) return

    // Fetch minimal fields & counts instead of full Task / ProjectUpdate payloads
    const [user, completedTasks, updatesCount] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { streak: true },
      }),
      prisma.task.findMany({
        where: { userId, completed: true },
        select: { duration: true },
      }),
      prisma.projectUpdate.count({
        where: { userId },
      }),
    ])

    if (!user) return

    let totalSpentHours = 0
    for (const task of completedTasks) {
      if (!task.duration) continue
      const match = task.duration.match(/([\d.]+)\s*hrs?/i)
      if (match) {
        totalSpentHours += parseFloat(match[1])
      }
    }

    const completedTasksCount = completedTasks.length
    const streak = user.streak || 0
    const score =
      completedTasksCount * 15 +
      updatesCount * 10 +
      streak * 25 +
      Math.round(totalSpentHours * 5)

    await prisma.user.update({
      where: { id: userId },
      data: {
        productivityScore: score,
        spentTime: Math.round(totalSpentHours * 60),
      },
    })
  } catch (error) {
    console.error("Error recalculating productivity score:", error)
  }
}

export async function addRecentActivity({ userId, username, projectId, projectName, action, description }) {
  try {
    if (!projectId || !userId) return

    // 1. Create the new activity log
    await prisma.recentActivity.create({
      data: {
        userId,
        username,
        projectId,
        projectName,
        action,
        description: description || null,
      },
    })

    // 2. Fetch only IDs beyond the 10 newest activities and prune them
    const olderActivities = await prisma.recentActivity.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      skip: 10,
      select: { id: true },
    })

    if (olderActivities.length > 0) {
      await prisma.recentActivity.deleteMany({
        where: { id: { in: olderActivities.map((act) => act.id) } },
      })
    }
  } catch (error) {
    console.error("Error adding recent activity:", error)
  }
}
