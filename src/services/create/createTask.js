import { prisma } from "@/lib/prisma"
import { parseDeadlineDate } from "@/lib/dates"

export async function createTask({
  title,
  description,
  priority,
  deadline,
  duration,
  taskList,
  projectId,
  objectiveId,
  userId,
  subtasks = [],
  tags = [],
}) {
  if (!title) {
    throw new Error("Task title is required")
  }
  if (!userId) {
    throw new Error("userId is required")
  }

  let resolvedProjectId = projectId || null
  let resolvedObjectiveId = objectiveId || null

  if (resolvedObjectiveId && !resolvedProjectId) {
    const obj = await prisma.projectObjective.findUnique({
      where: { id: resolvedObjectiveId },
      select: { projectId: true },
    })
    if (!obj) {
      throw new Error("Linked project objective not found")
    }
    resolvedProjectId = obj.projectId
  }

  if (resolvedProjectId) {
    const hasProjectAccess = await prisma.project.findFirst({
      where: {
        id: resolvedProjectId,
        OR: [{ creatorId: userId }, { members: { some: { id: userId } } }],
      },
      select: { id: true },
    })
    if (!hasProjectAccess) {
      throw new Error("Forbidden: No access to linked project")
    }
  }

  const cleanDeadline = deadline || "No deadline"
  const deadlineAt = parseDeadlineDate(cleanDeadline)

  const tagsData = tags && tags.length > 0 ? {
    connectOrCreate: tags.map(name => ({
      where: { name },
      create: { name },
    })),
  } : undefined

  const subtasksData = subtasks && subtasks.length > 0 ? {
    create: subtasks.map(t => ({
      title: t,
      completed: false,
    })),
  } : undefined

  return await prisma.task.create({
    data: {
      title,
      description: description || "",
      priority: priority || "Medium",
      deadline: cleanDeadline,
      deadlineAt,
      duration: duration || "0 hrs",
      taskList: taskList || "Daily",
      projectId: resolvedProjectId,
      objectiveId: resolvedObjectiveId,
      userId,
      completed: false,
      tags: tagsData,
      subtasks: subtasksData,
    },
    include: {
      tags: true,
      subtasks: true,
      project: { select: { id: true, name: true } },
      objective: { select: { id: true, title: true, status: true } },
    },
  })
}
