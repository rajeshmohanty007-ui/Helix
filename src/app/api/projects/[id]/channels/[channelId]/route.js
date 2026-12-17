import { prisma } from "@/lib/prisma";
import { redisClient } from "@/lib/redis";
import { getAuthSession } from "@/lib/requestAuth";

async function verifyProjectAccess(projectId, userId) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      creatorId: true,
      members: { select: { id: true } },
    },
  });

  if (!project) return { error: "Project not found", status: 404 };

  const isAllowed =
    project.creatorId === userId ||
    project.members.some((m) => m.id === userId);

  if (!isAllowed) return { error: "Access denied", status: 403 };
  return { project };
}

export async function PATCH(req, { params }) {
  try {
    const session = await getAuthSession(req);
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: projectId, channelId } = await params;
    const access = await verifyProjectAccess(projectId, session.user.id);
    if (access.error) {
      return Response.json({ error: access.error }, { status: access.status });
    }

    const existing = await prisma.channel.findUnique({
      where: { id: channelId },
    });
    if (!existing || existing.projectId !== projectId) {
      return Response.json({ error: "Topic not found" }, { status: 404 });
    }

    const body = await req.json();
    const cleanName = typeof body.name === "string" ? body.name.trim() : undefined;
    if (body.name !== undefined && !cleanName) {
      return Response.json({ error: "Topic title cannot be empty" }, { status: 400 });
    }

    const allowedTypes = ["general", "objective", "bug", "sprint", "ideas", "announcements"];
    const allowedStatuses = ["active", "waiting", "blocked", "completed"];

    const updated = await prisma.channel.update({
      where: { id: channelId },
      data: {
        ...(cleanName ? { name: cleanName } : {}),
        ...(body.type && allowedTypes.includes(body.type) ? { type: body.type } : {}),
        ...(body.status && allowedStatuses.includes(body.status) ? { status: body.status } : {}),
      },
    });

    try {
      await redisClient.del(`project:${projectId}:channels`);
    } catch (cacheErr) {
      console.warn("Redis DEL error inside channel PATCH:", cacheErr.message);
    }

    return Response.json(updated);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const session = await getAuthSession(req);
    if (!session || !session.user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: projectId, channelId } = await params;
    const access = await verifyProjectAccess(projectId, session.user.id);
    if (access.error) {
      return Response.json({ error: access.error }, { status: access.status });
    }

    const existing = await prisma.channel.findUnique({
      where: { id: channelId },
    });
    if (!existing || existing.projectId !== projectId) {
      return Response.json({ error: "Topic not found" }, { status: 404 });
    }

    const count = await prisma.channel.count({ where: { projectId } });
    if (count <= 1) {
      return Response.json(
        { error: "Cannot delete the last topic in a project" },
        { status: 400 }
      );
    }

    await prisma.channel.delete({
      where: { id: channelId },
    });

    try {
      await redisClient.del(`project:${projectId}:channels`);
      await redisClient.del(`channel:${channelId}:messages`);
    } catch (cacheErr) {
      console.warn("Redis DEL error inside channel DELETE:", cacheErr.message);
    }

    return Response.json({ success: true, id: channelId });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
