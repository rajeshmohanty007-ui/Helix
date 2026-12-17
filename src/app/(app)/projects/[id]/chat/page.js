"use client";
import { useState, useEffect, use, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import TopicsSidebar from "@/components/chatRoom/TopicsSidebar";
import ChatArea from "@/components/chatRoom/ChatArea";
import WorkspaceContextSidebar from "@/components/chatRoom/WorkspaceContextSidebar";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { useToast } from "@/components/providers/ToastProvider";

const formatRelativeTime = (isoString) => {
  try {
    const elapsed = Date.now() - new Date(isoString).getTime();
    const mins = Math.floor(elapsed / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return new Date(isoString).toLocaleDateString();
  } catch {
    return "";
  }
};

export default function ChatPage({ params }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.id;

  const { data: session, status } = useSession();
  const router = useRouter();
  const { showToast } = useToast();

  // Redirect if unauthenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const currentUser = session?.user;

  // State Management
  const [project, setProject] = useState(null);
  const [topics, setTopics] = useState([]);
  const [activeTopic, setActiveTopic] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadedTopicId, setLoadedTopicId] = useState(null);
  const [messagesError, setMessagesError] = useState("");
  const [messagesRefreshKey, setMessagesRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);

  // Drawer states
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(false);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false);

  // Live Presence, Typing & Socket Connection states
  const [onlineMembers, setOnlineMembers] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting"); // "connecting" | "connected" | "reconnecting" | "disconnected"
  const [connectionError, setConnectionError] = useState("");

  const socketRef = useRef(null);
  const typingTimersRef = useRef(new Map());
  const pendingSendsRef = useRef([]);

  const messagesLoading = Boolean(
    activeTopic?.id && loadedTopicId !== activeTopic.id && !messagesError
  );

  // 1. Fetch Project Details & Channels (Topics)
  useEffect(() => {
    if (status !== "authenticated" || !projectId) return;

    const fetchInitialData = async () => {
      try {
        // Get project info
        const projRes = await fetch(`/api/projects/${projectId}`);
        const projData = await projRes.json();
        if (projData.error) throw new Error(projData.error);
        setProject(projData);

        // Get channels
        const chanRes = await fetch(`/api/projects/${projectId}/channels`);
        const chanData = await chanRes.json();
        if (chanData.error) throw new Error(chanData.error);

        // Fetch message counts for each channel/topic to display inside cards
        const topicsWithCounts = await Promise.all(
          chanData.map(async (topic) => {
            try {
              const msgRes = await fetch(`/api/channels/${topic.id}/messages`);
              const msgData = await msgRes.json();
              const list = Array.isArray(msgData) ? msgData : [];
              return {
                ...topic,
                messageCount: list.length,
                lastActive:
                  list.length > 0
                    ? formatRelativeTime(list[list.length - 1].createdAt)
                    : "No messages",
                unreadCount: 0,
              };
            } catch {
              return { ...topic, messageCount: 0, lastActive: "No messages", unreadCount: 0 };
            }
          })
        );

        setTopics(topicsWithCounts);

        if (topicsWithCounts.length > 0) {
          setActiveTopic(topicsWithCounts[0]);
        }
      } catch (err) {
        console.error("Error fetching chat initialization details:", err);
        showToast(err.message || "Failed to load chat workspace", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [status, projectId, showToast]);

  // 2. Fetch channel messages when active topic changes
  useEffect(() => {
    if (!activeTopic?.id) return;

    const topicId = activeTopic.id;
    let ignore = false;
    const fetchMessages = async () => {
      try {
        const res = await fetch(`/api/channels/${topicId}/messages`);
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || "Failed to load topic messages");
        }
        if (!ignore) {
          setMessages(Array.isArray(data) ? data : []);
          setMessagesError("");
          setLoadedTopicId(topicId);
        }
      } catch (err) {
        console.error("Error loading topic messages:", err);
        if (!ignore) {
          setMessagesError(err.message || "Failed to load messages");
        }
      }
    };

    fetchMessages();

    return () => {
      ignore = true;
    };
  }, [activeTopic?.id, messagesRefreshKey]);

  // 3. Socket.io setup & room triggers
  const activeTopicRef = useRef(activeTopic?.id);
  const joinedRoomRef = useRef(null);
  const topicsRef = useRef(topics);

  useEffect(() => {
    activeTopicRef.current = activeTopic?.id;
  }, [activeTopic?.id]);

  useEffect(() => {
    topicsRef.current = topics;
  }, [topics]);

  // Handle single socket connection lifecycle
  useEffect(() => {
    if (!currentUser?.id || !projectId) return;

    let isDisposed = false;
    let socket;
    const timersMap = typingTimersRef.current;

    const socketInitializer = async () => {
      const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "";
      const isCustomUrl = !!process.env.NEXT_PUBLIC_SOCKET_URL;

      if (isCustomUrl) {
        const wakeUrl = socketUrl.replace("ws://", "http://").replace("wss://", "https://");
        fetch(wakeUrl).catch((err) =>
          console.warn("Socket server wake-up request error:", err)
        );
      } else {
        // Ensure Next.js local socket server endpoint is initialized before handshake
        await fetch("/api/socket").catch(() => {});
      }

      if (isDisposed) return;

      socket = io(socketUrl, {
        path: isCustomUrl ? undefined : "/api/socket",
        transports: ["polling", "websocket"],
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        setConnectionStatus("connected");
        setConnectionError("");

        const selfUser = {
          id: currentUser.id,
          username: currentUser.username || currentUser.name || "You",
        };
        setOnlineMembers((prev) =>
          prev.some((m) => m.id === selfUser.id) ? prev : [...prev, selfUser]
        );

        socket.emit("join-project", { projectId, user: selfUser });

        if (activeTopicRef.current) {
          const roomName = `channel_${activeTopicRef.current}`;
          socket.emit("join-room", roomName);
          joinedRoomRef.current = roomName;
        }
      });

      socket.on("presence-update", (payload) => {
        if (payload?.projectId === projectId && Array.isArray(payload.onlineUsers)) {
          setOnlineMembers(payload.onlineUsers);
        }
      });

      socket.on("connect_error", (err) => {
        console.error("Socket client connection error details:", err.message, err);
        setConnectionStatus("disconnected");
        setConnectionError(err?.message || "Connection to chat server failed");
      });

      socket.io.on("reconnect_attempt", () => {
        setConnectionStatus("reconnecting");
      });

      // Receive new message
      socket.on("receive-message", (message) => {
        // Resolve any waiting send-message fallback promise
        const matchIdx = pendingSendsRef.current.findIndex(
          (entry) =>
            entry.channelId === message.channelId &&
            entry.senderId === message.senderId &&
            entry.text === message.text
        );
        if (matchIdx !== -1) {
          const [matched] = pendingSendsRef.current.splice(matchIdx, 1);
          matched.resolve(true);
        }

        if (message.channelId === activeTopicRef.current) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === message.id)) return prev;
            return [...prev, message];
          });
        }

        // Browser push notification if allowed in user preferences & from another user
        const notifyChatEnabled =
          typeof window !== "undefined" && localStorage.getItem("notify-chat") !== "false";
        const isBackgroundOrOtherTopic =
          typeof document !== "undefined" &&
          (document.hidden || message.channelId !== activeTopicRef.current);

        if (
          notifyChatEnabled &&
          isBackgroundOrOtherTopic &&
          message.senderId !== currentUser?.id &&
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          const matchedTopic = topicsRef.current.find((t) => t.id === message.channelId);
          const topicName = matchedTopic ? matchedTopic.name || matchedTopic.title : "chat";
          new Notification(`#${topicName}`, {
            body: `${message.sender?.username || "Someone"}: ${message.text}`,
            icon: "/helix_logo.svg",
          });
        }

        // Increment message count (and unread count for inactive topics) in sidebar
        setTopics((prev) =>
          prev.map((t) => {
            if (t.id !== message.channelId) return t;
            const isActiveTopic = t.id === activeTopicRef.current;
            return {
              ...t,
              messageCount: (t.messageCount || 0) + 1,
              lastActive: "Just now",
              unreadCount: isActiveTopic ? 0 : (t.unreadCount || 0) + 1,
            };
          })
        );
      });

      // Update message flags/reactions
      socket.on("update-message", (message) => {
        if (message.channelId === activeTopicRef.current) {
          setMessages((prev) =>
            prev.map((m) => (m.id === message.id ? message : m))
          );
        }
      });

      // Receive typing statuses with auto-expiry cleanup
      socket.on("typing", ({ channelId, userId, username, typing }) => {
        if (!username) return;
        if (userId && userId === currentUser?.id) return;
        if (!userId && username === currentUser?.username) return;

        const targetChannelId = channelId || activeTopicRef.current;
        const timerKey = `${targetChannelId || "all"}:${username}`;
        if (timersMap.has(timerKey)) {
          clearTimeout(timersMap.get(timerKey));
          timersMap.delete(timerKey);
        }

        if (typing) {
          setTypingUsers((prev) => {
            const exists = prev.some(
              (item) => item.username === username && item.channelId === targetChannelId
            );
            return exists ? prev : [...prev, { channelId: targetChannelId, username }];
          });

          const expiryTimer = setTimeout(() => {
            timersMap.delete(timerKey);
            setTypingUsers((prev) =>
              prev.filter(
                (item) => !(item.username === username && item.channelId === targetChannelId)
              )
            );
          }, 4000);
          timersMap.set(timerKey, expiryTimer);
        } else {
          setTypingUsers((prev) =>
            prev.filter(
              (item) => !(item.username === username && item.channelId === targetChannelId)
            )
          );
        }
      });

      socket.on("disconnect", (reason) => {
        console.log("Socket client disconnected. Reason:", reason);
        setConnectionStatus("disconnected");
        setOnlineMembers([]);
        setTypingUsers([]);
      });
    };

    socketInitializer();

    return () => {
      isDisposed = true;
      timersMap.forEach((timerId) => clearTimeout(timerId));
      timersMap.clear();
      pendingSendsRef.current.forEach((entry) => entry.resolve(false));
      pendingSendsRef.current = [];
      if (socket) {
        socket.emit("leave-project", projectId);
        socket.disconnect();
      }
      socketRef.current = null;
    };
  }, [currentUser?.id, currentUser?.name, currentUser?.username, projectId, showToast]);

  // Handle room switching on existing socket
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    if (joinedRoomRef.current) {
      socket.emit("leave-room", joinedRoomRef.current);
    }

    if (activeTopic?.id) {
      const roomName = `channel_${activeTopic.id}`;
      socket.emit("join-room", roomName);
      joinedRoomRef.current = roomName;
    } else {
      joinedRoomRef.current = null;
    }
  }, [activeTopic?.id]);

  // 4. Action triggers forwarded to Socket server
  const handleSendMessage = ({ text, replyTo }) => {
    if (!socketRef.current?.connected) {
      showToast("You are offline. Reconnecting to chat server...", "error");
      return Promise.resolve(false);
    }
    if (!activeTopic?.id || !currentUser?.id) {
      return Promise.resolve(false);
    }

    const payload = {
      channelId: activeTopic.id,
      senderId: currentUser.id,
      text,
      replyTo,
    };

    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok, errMsg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        const idx = pendingSendsRef.current.findIndex((p) => p.entry === pendingEntry);
        if (idx !== -1) pendingSendsRef.current.splice(idx, 1);
        if (!ok && errMsg) {
          showToast(errMsg, "error");
        }
        resolve(ok);
      };

      const pendingEntry = {
        channelId: payload.channelId,
        senderId: payload.senderId,
        text: payload.text,
        resolve: (ok) => finish(ok),
      };
      pendingEntry.entry = pendingEntry;
      pendingSendsRef.current.push(pendingEntry);

      const timeoutId = setTimeout(() => {
        finish(false, "Message timed out. Please try sending again.");
      }, 6000);

      socketRef.current.emit("send-message", payload, (ack) => {
        if (ack && ack.ok === false) {
          finish(false, ack.error || "Failed to send message");
          return;
        }
        if (ack?.message && ack.message.channelId === activeTopicRef.current) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === ack.message.id)) return prev;
            return [...prev, ack.message];
          });
        }
        finish(true);
      });
    });
  };

  const activeTopicId = activeTopic?.id;
  const currentUserId = currentUser?.id;
  const currentUsername = currentUser?.username;

  const handleTypingChange = useCallback(
    (isTyping) => {
      if (!socketRef.current?.connected || !activeTopicId || !currentUsername) return;
      socketRef.current.emit("typing", {
        channelId: activeTopicId,
        userId: currentUserId,
        username: currentUsername,
        typing: isTyping,
      });
    },
    [activeTopicId, currentUserId, currentUsername]
  );

  const handleReconnect = () => {
    if (!socketRef.current) return;
    setConnectionStatus("connecting");
    setConnectionError("");
    socketRef.current.connect();
  };

  const handleSelectTopic = (topic) => {
    setLeftSidebarOpen(false);
    setRightSidebarOpen(false);
    setTopics((prev) =>
      prev.map((item) => (item.id === topic.id ? { ...item, unreadCount: 0 } : item))
    );
    if (topic.id !== activeTopic?.id) {
      setMessages([]);
      setMessagesError("");
      setLoadedTopicId(null);
      setActiveTopic(topic);
    }
  };

  const handlePinMessage = (messageId) => {
    if (!socketRef.current) return;
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    socketRef.current.emit("update-message-flags", {
      messageId,
      field: "pinned",
      value: !msg.pinned,
    });
  };

  const handleMarkImportant = (messageId) => {
    if (!socketRef.current) return;
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    socketRef.current.emit("update-message-flags", {
      messageId,
      field: "important",
      value: !msg.important,
    });
  };

  const handleMarkDecision = (messageId) => {
    if (!socketRef.current) return;
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    socketRef.current.emit("update-message-flags", {
      messageId,
      field: "decision",
      value: !msg.decision,
    });
  };

  const handleAddReaction = (messageId, emoji) => {
    if (!socketRef.current || !currentUser?.id) return;

    socketRef.current.emit("add-reaction", {
      messageId,
      emoji,
      userId: currentUser.id,
    });
  };

  // 5. Topic CRUD in DB
  const handleCreateTopic = async ({ title, type, status }) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/channels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: title, type, status }),
      });
      const newTopic = await res.json();
      if (!res.ok || newTopic.error) {
        throw new Error(newTopic.error || "Failed to create topic");
      }

      const topicWithMetadata = {
        ...newTopic,
        messageCount: 0,
        lastActive: "No messages",
        unreadCount: 0,
      };

      setTopics((prev) => [...prev, topicWithMetadata]);
      handleSelectTopic(topicWithMetadata);
      showToast(`Topic #${topicWithMetadata.name} created`, "success");
      return { ok: true };
    } catch (err) {
      console.error("Error creating channel topic:", err);
      const errorMessage = err.message || "Failed to create topic";
      showToast(errorMessage, "error");
      return { ok: false, error: errorMessage };
    }
  };

  const handleUpdateTopic = async (topicId, { title, type, status }) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/channels/${topicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: title, type, status }),
      });
      const updated = await res.json();
      if (!res.ok || updated.error) {
        throw new Error(updated.error || "Failed to update topic");
      }

      setTopics((prev) =>
        prev.map((t) => (t.id === topicId ? { ...t, ...updated } : t))
      );
      if (activeTopic?.id === topicId) {
        setActiveTopic((prev) => (prev ? { ...prev, ...updated } : prev));
      }
      showToast(`Topic #${updated.name} updated`, "success");
      return { ok: true };
    } catch (err) {
      console.error("Error updating channel topic:", err);
      const errorMessage = err.message || "Failed to update topic";
      showToast(errorMessage, "error");
      return { ok: false, error: errorMessage };
    }
  };

  const handleDeleteTopic = async (topicId) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/channels/${topicId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Failed to delete topic");
      }

      const remaining = topics.filter((t) => t.id !== topicId);
      setTopics(remaining);
      if (activeTopic?.id === topicId) {
        if (remaining.length > 0) {
          handleSelectTopic(remaining[0]);
        } else {
          setActiveTopic(null);
          setMessages([]);
          setLoadedTopicId(null);
        }
      }
      showToast("Topic deleted", "success");
      return { ok: true };
    } catch (err) {
      console.error("Error deleting channel topic:", err);
      const errorMessage = err.message || "Failed to delete topic";
      showToast(errorMessage, "error");
      return { ok: false, error: errorMessage };
    }
  };

  // Parse items for right sidebar context dashboard
  const pinnedMessages = messages.filter((m) => m.pinned);
  const importantMessages = messages.filter((m) => m.important);
  const decisions = messages.filter((m) => m.decision);

  const parseSharedLinks = () => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const links = [];

    messages.forEach((m) => {
      if (m.system || !m.text) return;
      const matches = m.text.match(urlRegex);
      if (matches) {
        matches.forEach((url) => {
          let title = "Shared Link";
          if (url.includes("github.com")) title = "GitHub Repository";
          else if (url.includes("figma.com")) title = "Figma Design Mockups";
          else if (url.includes("neon")) title = "Neon SQL database";
          else if (url.includes("docs") || url.includes("wiki")) title = "API Documentation";

          if (!links.some((l) => l.url === url)) {
            links.push({ url, title });
          }
        });
      }
    });

    return links;
  };
  const sharedLinks = parseSharedLinks();

  const handleMessageClick = (messageId) => {
    setRightSidebarOpen(false);
    const el = document.getElementById(messageId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("bg-(--accent)/10", "border-(--accent)/30");
      setTimeout(() => {
        el.classList.remove("bg-(--accent)/10", "border-(--accent)/30");
      }, 2000);
    }
  };

  useEffect(() => {
    if (project?.name) {
      if (activeTopic) {
        document.title = `#${activeTopic.name || activeTopic.title} - ${project.name} | Helix`;
      } else {
        document.title = `${project.name} Chat | Helix`;
      }
    } else {
      document.title = "Discussion & Chat | Helix";
    }
  }, [project?.name, activeTopic]);

  if (loading || status === "loading") {
    return <LoadingScreen fullScreen={true} />;
  }

  return (
    <div className="flex h-full flex-1 min-h-0 overflow-hidden bg-(--bg-main) animate-in fade-in duration-300">
      {/* 1. Left Sidebar: Topics */}
      <TopicsSidebar
        projectId={projectId}
        projectName={project?.name}
        topics={topics}
        activeTopic={activeTopic}
        setActiveTopic={handleSelectTopic}
        onCreateTopic={handleCreateTopic}
        onUpdateTopic={handleUpdateTopic}
        onDeleteTopic={handleDeleteTopic}
        isOpen={leftSidebarOpen}
        onClose={() => setLeftSidebarOpen(false)}
      />

      {/* 2. Middle Panel: Discussion */}
      <ChatArea
        activeTopic={activeTopic}
        messages={messages}
        messagesLoading={messagesLoading}
        messagesError={messagesError}
        onRetryMessages={() => {
          setMessagesError("");
          setMessagesRefreshKey((k) => k + 1);
        }}
        currentUser={currentUser}
        onSendMessage={handleSendMessage}
        onTypingChange={handleTypingChange}
        onPinMessage={handlePinMessage}
        onMarkImportant={handleMarkImportant}
        onMarkDecision={handleMarkDecision}
        onAddReaction={handleAddReaction}
        onlineMembers={onlineMembers}
        typingUsers={typingUsers}
        connectionStatus={connectionStatus}
        connectionError={connectionError}
        onReconnect={handleReconnect}
        onToggleLeftSidebar={() => setLeftSidebarOpen(!leftSidebarOpen)}
        onToggleRightSidebar={() => setRightSidebarOpen(!rightSidebarOpen)}
      />

      {/* 3. Right Sidebar: Workspace Context */}
      <WorkspaceContextSidebar
        pinnedMessages={pinnedMessages}
        importantMessages={importantMessages}
        decisions={decisions}
        sharedLinks={sharedLinks}
        onMessageClick={handleMessageClick}
        isOpen={rightSidebarOpen}
        onClose={() => setRightSidebarOpen(false)}
      />
    </div>
  );
}
