"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { io } from "socket.io-client";
import OpenInFullIcon from "@mui/icons-material/OpenInFull";
import TagIcon from "@mui/icons-material/Tag";
import SendIcon from "@mui/icons-material/Send";
import Link from "next/link";
import CircularProgress from "@mui/material/CircularProgress";

const Chats = ({ activeProj }) => {
  const { data: session } = useSession();
  const currentUserId = session?.user?.id;

  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const [messages, setMessages] = useState([]);

  const [loadedProjectId, setLoadedProjectId] = useState(null);
  const [loadedChannelId, setLoadedChannelId] = useState(null);
  const [channelsError, setChannelsError] = useState("");
  const [messagesError, setMessagesError] = useState("");
  const [retryChannelsTick, setRetryChannelsTick] = useState(0);
  const [retryMessagesTick, setRetryMessagesTick] = useState(0);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  const socketRef = useRef(null);
  const joinedRoomRef = useRef(null);
  const activeChannelRef = useRef(activeChannel?.id);
  const messagesEndRef = useRef(null);
  const pendingSendsRef = useRef([]);

  useEffect(() => {
    activeChannelRef.current = activeChannel?.id;
  }, [activeChannel?.id]);

  const channelsLoading = Boolean(
    activeProj?.id && loadedProjectId !== activeProj.id && !channelsError
  );
  const messagesLoading = Boolean(
    activeChannel?.id && loadedChannelId !== activeChannel.id && !messagesError
  );

  // 1. Fetch channels when activeProj changes
  useEffect(() => {
    const projectId = activeProj?.id;
    if (!projectId) return;

    let ignore = false;
    fetch(`/api/projects/${projectId}/channels`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load channels.");
        if (!ignore && Array.isArray(data)) {
          setChannels(data);
          setActiveChannel(data.length > 0 ? data[0] : null);
          setMessages([]);
          setLoadedChannelId(null);
          setChannelsError("");
          setLoadedProjectId(projectId);
        }
      })
      .catch((err) => {
        if (!ignore) {
          console.error("Error loading chat channels:", err);
          setChannels([]);
          setActiveChannel(null);
          setChannelsError(err.message || "Failed to load channels.");
        }
      });

    return () => {
      ignore = true;
    };
  }, [activeProj?.id, retryChannelsTick]);

  // 2. Fetch messages when activeChannel changes
  useEffect(() => {
    const channelId = activeChannel?.id;
    if (!channelId) return;

    let ignore = false;
    fetch(`/api/channels/${channelId}/messages`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load messages.");
        if (!ignore && Array.isArray(data)) {
          setMessages(data);
          setMessagesError("");
          setLoadedChannelId(channelId);
        }
      })
      .catch((err) => {
        if (!ignore) {
          console.error("Error loading channel messages:", err);
          setMessagesError(err.message || "Failed to load messages.");
        }
      });

    return () => {
      ignore = true;
    };
  }, [activeChannel?.id, retryMessagesTick]);

  // 3. Auto-scroll to latest message on load & new messages
  useEffect(() => {
    if (!messagesLoading && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, messagesLoading, activeChannel?.id]);

  // 4. Socket subscription for live preview & quick composer
  useEffect(() => {
    if (!currentUserId || !activeProj?.id) return;

    let disposed = false;
    let socket;

    const initSocket = async () => {
      const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "";
      const isCustomUrl = !!process.env.NEXT_PUBLIC_SOCKET_URL;

      if (!isCustomUrl) {
        await fetch("/api/socket").catch(() => {});
      }
      if (disposed) return;

      socket = io(socketUrl, {
        path: isCustomUrl ? undefined : "/api/socket",
        transports: ["polling", "websocket"],
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        setSocketConnected(true);
        if (activeChannelRef.current) {
          const roomName = `channel_${activeChannelRef.current}`;
          socket.emit("join-room", roomName);
          joinedRoomRef.current = roomName;
        }
      });

      socket.on("disconnect", () => {
        setSocketConnected(false);
      });

      socket.on("connect_error", () => {
        setSocketConnected(false);
      });

      socket.on("receive-message", (message) => {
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

        if (message.channelId === activeChannelRef.current) {
          setMessages((prev) =>
            prev.some((m) => m.id === message.id) ? prev : [...prev, message]
          );
        }
      });

      socket.on("update-message", (message) => {
        if (message.channelId === activeChannelRef.current) {
          setMessages((prev) =>
            prev.map((m) => (m.id === message.id ? message : m))
          );
        }
      });
    };

    initSocket();

    return () => {
      disposed = true;
      pendingSendsRef.current.forEach((entry) => entry.resolve(false));
      pendingSendsRef.current = [];
      if (socket) {
        socket.disconnect();
      }
      socketRef.current = null;
      joinedRoomRef.current = null;
      setSocketConnected(false);
    };
  }, [currentUserId, activeProj?.id]);

  // Switch joined room when activeChannel changes
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;

    if (joinedRoomRef.current) {
      socket.emit("leave-room", joinedRoomRef.current);
    }
    if (activeChannel?.id) {
      const roomName = `channel_${activeChannel.id}`;
      socket.emit("join-room", roomName);
      joinedRoomRef.current = roomName;
    } else {
      joinedRoomRef.current = null;
    }
  }, [activeChannel?.id]);

  const handleSelectChannel = (channel) => {
    if (channel.id === activeChannel?.id) return;
    setMessages([]);
    setMessagesError("");
    setLoadedChannelId(null);
    setActiveChannel(channel);
    setSendError("");
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !activeChannel?.id || !currentUserId || sending) return;

    if (!socketRef.current?.connected) {
      setSendError("Chat connection is offline. Wait a moment or open the full chat room.");
      return;
    }

    setSending(true);
    setSendError("");

    const payload = {
      channelId: activeChannel.id,
      senderId: currentUserId,
      text: trimmed,
      replyTo: null,
    };

    const ok = await new Promise((resolve) => {
      let settled = false;
      const finish = (result, errMsg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const idx = pendingSendsRef.current.findIndex((p) => p.entry === entry);
        if (idx !== -1) pendingSendsRef.current.splice(idx, 1);
        if (!result && errMsg) setSendError(errMsg);
        resolve(result);
      };

      const entry = {
        channelId: payload.channelId,
        senderId: payload.senderId,
        text: payload.text,
        resolve: (r) => finish(r),
      };
      entry.entry = entry;
      pendingSendsRef.current.push(entry);

      const timer = setTimeout(() => {
        finish(false, "Message timed out. Please try again.");
      }, 6000);

      socketRef.current.emit("send-message", payload, (ack) => {
        if (ack && ack.ok === false) {
          finish(false, ack.error || "Failed to send message.");
          return;
        }
        if (ack?.message && ack.message.channelId === activeChannelRef.current) {
          setMessages((prev) =>
            prev.some((m) => m.id === ack.message.id) ? prev : [...prev, ack.message]
          );
        }
        finish(true);
      });
    });

    if (ok) {
      setText("");
    }
    setSending(false);
  };

  if (!activeProj) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-(--bg-card) p-6 rounded-2xl border border-(--border-color)">
        <p className="text-sm text-[var(--text-secondary)] italic">Select a project to preview chat room</p>
      </div>
    );
  }

  const headerTitle = channelsLoading
    ? "Loading..."
    : channelsError
      ? "Channels unavailable"
      : activeChannel?.name || "No channels yet";

  return (
    <div className="flex h-full w-full overflow-hidden border border-(--border-color) rounded-2xl bg-[var(--bg-card)]">
      {/* Sidebar - Channels only */}
      <aside className="flex w-14 flex-col items-center min-h-0 border-r border-(--border-color) overflow-y-auto helix-scroll py-2 bg-[var(--bg-sidebar)]">
        {channelsLoading ? (
          <CircularProgress size={20} className="text-(--accent) mt-4" />
        ) : (
          <div className="flex flex-col gap-2">
            {channels.map((channel) => (
              <button
                key={channel.id}
                onClick={() => handleSelectChannel(channel)}
                title={`# ${channel.name}`}
                className={`group relative flex h-10 w-10 items-center justify-center rounded-xl transition cursor-pointer ${
                  activeChannel?.id === channel.id
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "bg-(--bg-card) hover:bg-[var(--accent)]/15 text-(--text-primary) hover:text-[var(--accent)]"
                }`}
              >
                <TagIcon fontSize="small" />
              </button>
            ))}
          </div>
        )}
      </aside>

      {/* Chat Messages */}
      <section className="flex min-w-0 flex-1 flex-col bg-[var(--bg-card)]">
        <header className="flex items-center justify-between border-b border-(--border-color) px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              # {headerTitle}
            </h2>
            {activeChannel && (
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  socketConnected ? "bg-green-500" : "bg-amber-500"
                }`}
                title={socketConnected ? "Live connected" : "Connecting live updates"}
              />
            )}
          </div>

          <Link
            href={`/projects/${activeProj.id}/chat`}
            className="rounded-md p-1 transition hover:bg-(--bg-hover) text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            title="Open Full Workspace Chat"
          >
            <OpenInFullIcon fontSize="small" />
          </Link>
        </header>

        {/* Message Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3 helix-scroll">
          {channelsError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-xs text-red-500">{channelsError}</p>
              <button
                type="button"
                onClick={() => {
                  setChannelsError("");
                  setLoadedProjectId(null);
                  setRetryChannelsTick((t) => t + 1);
                }}
                className="rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : channelsLoading ? (
            <div className="flex h-full w-full items-center justify-center">
              <CircularProgress size={24} className="text-(--accent)" />
            </div>
          ) : !activeChannel ? (
            <div className="flex h-full w-full items-center justify-center text-center px-4">
              <p className="text-xs text-[var(--text-secondary)] italic">
                No channels exist in this project yet. Open the chat room to create a topic.
              </p>
            </div>
          ) : messagesLoading ? (
            <div className="flex h-full w-full items-center justify-center">
              <CircularProgress size={24} className="text-(--accent)" />
            </div>
          ) : messagesError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-xs text-red-500">{messagesError}</p>
              <button
                type="button"
                onClick={() => {
                  setMessagesError("");
                  setLoadedChannelId(null);
                  setRetryMessagesTick((t) => t + 1);
                }}
                className="rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center">
              <p className="text-xs text-[var(--text-secondary)] italic">No messages in this channel yet.</p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div key={msg.id} className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {msg.sender?.username || "System"}
                    </span>

                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <p className="text-[13px] text-[var(--text-secondary)] break-words">
                    {msg.text}
                  </p>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Inline Quick Composer & Expand Chat Room */}
        <div className="border-t border-(--border-color) p-2 space-y-2">
          {sendError && (
            <p className="text-[11px] text-red-500 px-1">{sendError}</p>
          )}
          {activeChannel && currentUserId && (
            <form onSubmit={handleSendMessage} className="flex items-center gap-1.5">
              <input
                type="text"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (sendError) setSendError("");
                }}
                placeholder={
                  socketConnected
                    ? `Message #${activeChannel.name}...`
                    : "Connecting to chat..."
                }
                disabled={sending}
                className="flex-1 min-w-0 rounded-xl border border-(--border-color) bg-(--bg-main) px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending || !socketConnected}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white transition hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                {sending ? <CircularProgress size={14} color="inherit" /> : <SendIcon sx={{ fontSize: 14 }} />}
              </button>
            </form>
          )}
          <Link
            href={`/projects/${activeProj.id}/chat`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2 text-xs font-semibold text-white transition hover:opacity-90 active:scale-98 cursor-pointer shadow-sm"
          >
            <OpenInFullIcon sx={{ fontSize: 14 }} />
            Expand Chat Room
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Chats;