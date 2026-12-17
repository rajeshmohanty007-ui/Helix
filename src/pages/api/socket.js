import { Server } from "socket.io";
import { prisma } from "@/lib/prisma";
import { redisClient } from "@/lib/redis";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function SocketHandler(req, res) {
  if (res.socket.server.io) {
    console.log("Socket is already running");
    res.end();
    return;
  }

  console.log("Socket is initializing");
  const io = new Server(res.socket.server, {
    path: "/api/socket",
    addTrailingSlash: false,
    cors: {
      origin: "*",
    },
  });

  // Setup Redis Adapter for multi-instance sync (e.g. Vercel)
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    try {
      const { createAdapter } = await import("@socket.io/redis-adapter");
      const { createClient } = await import("redis");

      const pubClient = createClient({
        url: redisUrl,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries >= 3) return false;
            return 1000; // Retry after 1 second
          }
        }
      });
      const subClient = pubClient.duplicate();

      pubClient.on("error", (err) => console.warn("Socket.io Redis PubClient error:", err.message));
      subClient.on("error", (err) => console.warn("Socket.io Redis SubClient error:", err.message));

      await Promise.all([pubClient.connect(), subClient.connect()]);
      io.adapter(createAdapter(pubClient, subClient));
      console.log("Socket.io Redis adapter connected successfully");
    } catch (adapterErr) {
      console.warn("Failed to initialize Socket.io Redis adapter. Falling back to local adapter:", adapterErr.message);
    }
  }

  res.socket.server.io = io;

  const broadcastProjectPresence = async (projectId) => {
    if (!projectId) return;
    try {
      const sockets = await io.in(`project_${projectId}`).fetchSockets();
      const usersMap = new Map();
      for (const s of sockets) {
        const u = s.data?.user;
        if (u?.id) {
          usersMap.set(u.id, { id: u.id, username: u.username || "Member" });
        }
      }
      io.to(`project_${projectId}`).emit("presence-update", {
        projectId,
        onlineUsers: Array.from(usersMap.values()),
      });
    } catch (err) {
      console.warn("Error broadcasting presence:", err.message);
    }
  };

  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("join-project", async (data) => {
      const projectId = typeof data === "string" ? data : data?.projectId;
      const user = typeof data === "object" ? data?.user : null;
      if (!projectId) return;

      if (socket.data.projectId && socket.data.projectId !== projectId) {
        const prevProjectId = socket.data.projectId;
        await socket.leave(`project_${prevProjectId}`);
        await broadcastProjectPresence(prevProjectId);
      }

      socket.data.projectId = projectId;
      if (user?.id) {
        socket.data.user = { id: user.id, username: user.username || "Member" };
      }

      await socket.join(`project_${projectId}`);
      await broadcastProjectPresence(projectId);
    });

    socket.on("leave-project", async (projectId) => {
      if (!projectId) return;
      await socket.leave(`project_${projectId}`);
      if (socket.data.projectId === projectId) {
        socket.data.projectId = null;
      }
      await broadcastProjectPresence(projectId);
    });

    socket.on("join-room", (roomId) => {
      socket.join(roomId);
      console.log(`Socket ${socket.id} joined room ${roomId}`);
    });

    socket.on("leave-room", (roomId) => {
      socket.leave(roomId);
      console.log(`Socket ${socket.id} left room ${roomId}`);
    });

    // 1. Sending messages
    socket.on("send-message", async (data, ack) => {
      const { channelId, senderId, text, replyTo, system = false, progress = null } = data || {};
      try {
        if (!channelId || !senderId || !text?.trim()) {
          if (typeof ack === "function") {
            ack({ ok: false, error: "Invalid message payload" });
          }
          return;
        }

        const newMessage = await prisma.message.create({
          data: {
            text: text.trim(),
            senderId,
            channelId,
            system,
            progress,
            replyTo: replyTo ? JSON.stringify(replyTo) : null,
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
              },
            },
            channel: {
              select: {
                projectId: true,
              },
            },
          },
        });

        // Parse JSON strings back to objects for emissions
        const { channel, ...messageFields } = newMessage;
        const formatted = {
          ...messageFields,
          reactions: {},
          replyTo: replyTo || null,
        };

        // Invalidate Redis cache
        try {
          await redisClient.del(`channel:${channelId}:messages`);
        } catch (cacheErr) {
          console.warn("Redis error on send-message del:", cacheErr.message);
        }

        // Emit to both the active channel room and its parent project room (deduped per socket by Socket.IO)
        const target = channel?.projectId
          ? io.to(`channel_${channelId}`).to(`project_${channel.projectId}`)
          : io.to(`channel_${channelId}`);
        target.emit("receive-message", formatted);

        if (typeof ack === "function") {
          ack({ ok: true, message: formatted });
        }
      } catch (err) {
        console.error("Error saving message:", err);
        if (typeof ack === "function") {
          ack({ ok: false, error: err.message || "Failed to send message" });
        }
      }
    });

    // 2. Typing indicator
    socket.on("typing", (data) => {
      const { channelId, userId, username, typing } = data || {};
      if (!channelId || !username) return;
      socket.to(`channel_${channelId}`).emit("typing", {
        channelId,
        userId,
        username,
        typing: Boolean(typing),
      });
    });

    // 3. Toggle emoji reactions
    socket.on("add-reaction", async (data) => {
      const { messageId, emoji, userId } = data;
      try {
        const message = await prisma.message.findUnique({
          where: { id: messageId },
        });

        if (!message) return;

        let reactions = {};
        if (message.reactions) {
          try {
            reactions = JSON.parse(message.reactions);
          } catch (e) {
            reactions = {};
          }
        }

        const users = reactions[emoji] || [];
        if (users.includes(userId)) {
          // Remove user reaction
          const idx = users.indexOf(userId);
          users.splice(idx, 1);
          if (users.length === 0) {
            delete reactions[emoji];
          } else {
            reactions[emoji] = users;
          }
        } else {
          // Add user reaction
          users.push(userId);
          reactions[emoji] = users;
        }

        // Save updated reactions back to DB
        const updatedMessage = await prisma.message.update({
          where: { id: messageId },
          data: {
            reactions: JSON.stringify(reactions),
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
              },
            },
          },
        });

        const formatted = {
          ...updatedMessage,
          reactions,
          replyTo: updatedMessage.replyTo ? JSON.parse(updatedMessage.replyTo) : null,
        };

        // Invalidate Redis cache
        try {
          await redisClient.del(`channel:${message.channelId}:messages`);
        } catch (cacheErr) {
          console.warn("Redis error on add-reaction del:", cacheErr.message);
        }

        // Broadcast updated message to room
        io.to(`channel_${message.channelId}`).emit("update-message", formatted);
      } catch (err) {
        console.error("Error adding reaction:", err);
      }
    });

    // 4. Update Pin, Important, or Decision flags
    socket.on("update-message-flags", async (data) => {
      const { messageId, field, value } = data; // field is 'pinned', 'important', or 'decision'
      try {
        if (!["pinned", "important", "decision"].includes(field)) return;

        const updatedMessage = await prisma.message.update({
          where: { id: messageId },
          data: {
            [field]: value,
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
              },
            },
          },
        });

        const formatted = {
          ...updatedMessage,
          reactions: updatedMessage.reactions ? JSON.parse(updatedMessage.reactions) : {},
          replyTo: updatedMessage.replyTo ? JSON.parse(updatedMessage.replyTo) : null,
        };

        // Invalidate Redis cache
        try {
          await redisClient.del(`channel:${updatedMessage.channelId}:messages`);
        } catch (cacheErr) {
          console.warn("Redis error on update-message-flags del:", cacheErr.message);
        }

        // Broadcast updated message to room
        io.to(`channel_${updatedMessage.channelId}`).emit("update-message", formatted);
      } catch (err) {
        console.error("Error updating message flags:", err);
      }
    });

    socket.on("disconnect", async () => {
      console.log("Client disconnected:", socket.id);
      if (socket.data?.projectId) {
        await broadcastProjectPresence(socket.data.projectId);
      }
    });
  });

  res.end();
}
