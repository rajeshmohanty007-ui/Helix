"use client";

import { useState, useEffect, useCallback } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import MobMonth from "@/components/calender/MobMonth";
import MonthCalendar from "@/components/calender/Month";
import WeekView from "@/components/calender/WeekView";
import AgendaCard from "@/components/calender/AgendaCard";
import DayView from "@/components/calender/DayView";
import AddEventModal from "@/components/calender/AddEventModal";
import AiSchedulerModal from "@/components/calender/AiSchedulerModal";
import {
  getLocalTodayString,
  formatDateString,
  isUnfinishedTaskDeadlineOnDay,
} from "@/ScriptFunc/calendar";
import { useToast } from "@/components/providers/ToastProvider";
import GoogleIcon from "@/components/ui/GoogleIcon";
import CircularProgress from "@mui/material/CircularProgress";
import SyncRoundedIcon from "@mui/icons-material/SyncRounded";

export default function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState(getLocalTodayString());
  const [viewMode, setViewMode] = useState("month"); // "month" | "week" | "agenda"
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isAddEventModalOpen, setIsAddEventModalOpen] = useState(false);
  const [defaultStartTime, setDefaultStartTime] = useState("09:00");
  const [defaultEndTime, setDefaultEndTime] = useState("10:00");
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [eventToEdit, setEventToEdit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [isSchedulerAvailable, setIsSchedulerAvailable] = useState(true);

  // Google Calendar Sync State
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const [lastGoogleSync, setLastGoogleSync] = useState(null);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const { showToast } = useToast();

  const fetchData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setFetchError("");
    try {
      const [eventsRes, tasksRes] = await Promise.all([
        fetch("/api/events"),
        fetch("/api/tasks"),
      ]);
      const eventsData = await eventsRes.json();
      const tasksData = await tasksRes.json();

      if (!eventsRes.ok) {
        throw new Error(eventsData?.error || "Failed to load calendar events.");
      }
      if (!tasksRes.ok) {
        throw new Error(tasksData?.error || "Failed to load tasks.");
      }

      if (Array.isArray(eventsData)) {
        setEvents(eventsData);
      }
      if (Array.isArray(tasksData)) {
        setTasks(tasksData);
      }
    } catch (err) {
      console.error("Error fetching calendar data:", err);
      setFetchError(err.message || "Failed to load calendar data.");
    } finally {
      setLoading(false);
    }
  };

  const fetchGoogleStatus = async () => {
    try {
      const res = await fetch("/api/calendar/google/sync");
      const data = await res.json();
      if (res.ok) {
        setIsGoogleConnected(Boolean(data.connected));
        setLastGoogleSync(data.lastSync || null);
      }
    } catch (err) {
      console.warn("Failed to check Google Calendar status:", err);
    }
  };

  const handleSyncGoogleCalendar = useCallback(async () => {
    setSyncingGoogle(true);
    try {
      const res = await fetch("/api/calendar/google/sync", {
        method: "POST",
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.code === "NOT_CONNECTED") {
          setIsGoogleConnected(false);
          // Prompt user to reconnect
          signIn("google", { callbackUrl: "/calendar?sync=true" });
          return;
        }
        throw new Error(data.error || "Failed to sync with Google Calendar");
      }

      setIsGoogleConnected(true);
      setLastGoogleSync(data.lastSync || new Date().toISOString());
      showToast(
        `Google Calendar synced! (${data.pulledCount} imported, ${data.pushedCount} exported)`,
        "success"
      );
      await fetchData();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setSyncingGoogle(false);
    }
  }, [showToast]);

  const handleConnectGoogleCalendar = () => {
    signIn("google", { callbackUrl: "/calendar?sync=true" });
  };

  const checkSchedulerAvailability = () => {
    if (typeof window === "undefined") return;
    const lastRunString = localStorage.getItem("lastAiScheduleRun");
    if (!lastRunString) {
      setIsSchedulerAvailable(true);
      return;
    }
    const lastRun = new Date(lastRunString);
    const now = new Date();

    const targetToday = new Date(now);
    targetToday.setHours(4, 0, 0, 0);

    let mostRecent4AM;
    if (now >= targetToday) {
      mostRecent4AM = targetToday;
    } else {
      mostRecent4AM = new Date(targetToday);
      mostRecent4AM.setDate(mostRecent4AM.getDate() - 1);
    }

    setIsSchedulerAvailable(lastRun < mostRecent4AM);
  };

  useEffect(() => {
    let isMounted = true;
    const init = async () => {
      if (!isMounted) return;
      await fetchData();
      await fetchGoogleStatus();
      checkSchedulerAvailability();
    };
    init();

    // Check if redirected from Google OAuth with sync request
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("sync") === "true") {
        handleSyncGoogleCalendar();
        // Clean url
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    const interval = setInterval(checkSchedulerAvailability, 60000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [handleSyncGoogleCalendar]);

  const selectedDateEvents = events.filter(
    (event) => formatDateString(event.date) === selectedDate
  );

  const selectedDateTasks = tasks.filter((task) =>
    isUnfinishedTaskDeadlineOnDay(task, selectedDate)
  );

  const openAddEventModal = (startHourStr = null) => {
    setEventToEdit(null);
    if (typeof startHourStr === "string" && /^\d{2}:\d{2}$/.test(startHourStr)) {
      const startHour = parseInt(startHourStr.split(":")[0], 10);
      const endHourStr =
        startHour >= 23 ? "23:59" : `${String(startHour + 1).padStart(2, "0")}:00`;
      setDefaultStartTime(startHourStr);
      setDefaultEndTime(endHourStr);
    } else {
      setDefaultStartTime("09:00");
      setDefaultEndTime("10:00");
    }
    setIsAddEventModalOpen(true);
  };

  useEffect(() => {
    document.title = "Calendar | Helix";
  }, []);

  const handleScheduleCreated = () => {
    fetchData();
    checkSchedulerAvailability();
  };

  return (
    <div className="h-full min-h-0 flex-1 relative flex flex-col">
      {/* Calendar Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-[var(--border-color)] bg-[var(--bg-card)]">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Calendar Workspace
            </span>
            {isGoogleConnected && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Google Synced
              </span>
            )}
          </div>
          <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">
            Plan schedules, sync events, and organize your productivity
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Switcher */}
          <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-0.5 text-xs font-semibold">
            {[
              { id: "month", label: "Month" },
              { id: "week", label: "Week" },
              { id: "agenda", label: "Agenda" },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                  viewMode === mode.id
                    ? "bg-[var(--accent)] text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Google Calendar Sync Button */}
          {isGoogleConnected ? (
            <button
              onClick={handleSyncGoogleCalendar}
              disabled={syncingGoogle}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[var(--bg-main)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] hover:border-violet-500/40 text-[var(--text-primary)] rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer active:scale-95 shadow-xs disabled:opacity-50"
              title={
                lastGoogleSync
                  ? `Last synced: ${new Date(lastGoogleSync).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}`
                  : "Sync with Google Calendar"
              }
            >
              {syncingGoogle ? (
                <>
                  <CircularProgress size={16} color="inherit" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <GoogleIcon className="h-4 w-4" />
                  <span className="hidden sm:inline">Sync Google Calendar</span>
                  <span className="sm:hidden">Sync</span>
                  <SyncRoundedIcon sx={{ fontSize: 16 }} className="text-[var(--text-secondary)]" />
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleConnectGoogleCalendar}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[var(--bg-main)] hover:bg-[var(--bg-hover)] border border-[var(--border-color)] hover:border-violet-500/40 text-[var(--text-primary)] rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer active:scale-95 shadow-xs"
              title="Connect your Google Calendar to synchronize events"
            >
              <GoogleIcon className="h-4 w-4" />
              <span>Connect Google Calendar</span>
            </button>
          )}

          {/* AI Task Scheduler */}
          <div className="flex flex-col items-end">
            <button
              onClick={() => setIsAiModalOpen(true)}
              disabled={!isSchedulerAvailable}
              className="px-3 py-1.5 sm:px-4 sm:py-2 bg-[var(--accent)] hover:bg-[var(--accent)]/95 disabled:bg-[var(--border-color)] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 shadow-sm cursor-pointer"
              title={
                !isSchedulerAvailable
                  ? "You can run the scheduler once a day. Refreshes at 4:00 AM."
                  : "Optimize schedule with AI"
              }
            >
              <span>🧠 AI Scheduler</span>
            </button>
            {!isSchedulerAvailable && (
              <span className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                Daily limit reached · Resets at 4:00 AM
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden relative">
        {loading ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <CircularProgress size={32} className="text-[var(--accent)]" />
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Loading calendar...
            </p>
          </div>
        ) : fetchError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="max-w-md rounded-2xl border border-red-500/20 bg-red-500/5 p-6 space-y-3">
              <p className="text-sm font-medium text-red-500">{fetchError}</p>
              <button
                type="button"
                onClick={() => fetchData(true)}
                className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        ) : viewMode === "week" ? (
          <div className="h-full w-full p-4">
            <WeekView
              selectedDate={selectedDate}
              events={events}
              tasks={tasks}
              onSelectDate={setSelectedDate}
              onAddEvent={(dayStr) => {
                if (dayStr) setSelectedDate(dayStr);
                openAddEventModal();
              }}
              onEventClick={(event) => {
                setEventToEdit(event);
                setIsAddEventModalOpen(true);
              }}
            />
          </div>
        ) : viewMode === "agenda" ? (
          <div className="helix-scroll h-full w-full overflow-y-auto p-4">
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4">
                <div>
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Agenda for{" "}
                    {new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {selectedDateEvents.length} event{selectedDateEvents.length === 1 ? "" : "s"} • {selectedDateTasks.length} task deadline{selectedDateTasks.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDate(getLocalTodayString())}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddEventModal()}
                    className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                  >
                    + Add Event
                  </button>
                </div>
              </div>

              {selectedDateTasks.length > 0 && (
                <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-red-500">
                      Tasks Due ({selectedDateTasks.length})
                    </h3>
                    <Link href="/tasks" className="text-xs font-semibold text-[var(--accent)] hover:underline">
                      Go to Tasks
                    </Link>
                  </div>
                  <div className="space-y-1.5">
                    {selectedDateTasks.map((task) => (
                      <Link
                        key={task.id}
                        href="/tasks"
                        className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-xs hover:border-red-500/40"
                      >
                        <span className="font-semibold text-[var(--text-primary)] truncate">{task.title}</span>
                        <span className="text-[11px] text-[var(--text-secondary)] shrink-0 ml-2">{task.priority}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {selectedDateEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-8 text-center text-sm text-[var(--text-secondary)]">
                  No events scheduled for this day.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedDateEvents.map((event) => (
                    <AgendaCard
                      key={event.id}
                      title={event.title}
                      startTime={event.startTime}
                      endTime={event.endTime}
                      type={event.type}
                      priority={event.priority}
                      status={event.status}
                      googleEventId={event.googleEventId}
                      assignees={[]}
                      onClick={() => {
                        setEventToEdit(event);
                        setIsAddEventModalOpen(true);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop view */}
            <div className="hidden h-full w-full lg:flex">
              <div className="helix-scroll h-full w-[60%] overflow-y-auto p-4">
                <MonthCalendar
                  events={events}
                  tasks={tasks}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onAddEvent={() => openAddEventModal()}
                />
              </div>
              <div className="helix-scroll h-full flex-1 overflow-y-auto p-4">
                <DayView
                  selectedDate={selectedDate}
                  events={selectedDateEvents}
                  tasks={selectedDateTasks}
                  onSelectDate={setSelectedDate}
                  onAddEventClick={(hourStr) => openAddEventModal(hourStr)}
                  onEventClick={(event) => {
                    setEventToEdit(event);
                    setIsAddEventModalOpen(true);
                  }}
                />
              </div>
            </div>

            {/* Mobile view */}
            <div className="helix-scroll flex h-full w-full flex-col gap-2 overflow-y-auto p-4 lg:hidden">
              <MobMonth
                events={events}
                tasks={tasks}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onAddEvent={() => openAddEventModal()}
              />

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Agenda for {new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openAddEventModal()}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    + Add Event
                  </button>
                </div>

                {selectedDateTasks.length > 0 && (
                  <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-red-500">
                        Tasks Due ({selectedDateTasks.length})
                      </span>
                      <Link href="/tasks" className="text-[11px] font-semibold text-[var(--accent)] hover:underline">
                        Open Tasks
                      </Link>
                    </div>
                    {selectedDateTasks.map((task) => (
                      <Link
                        key={task.id}
                        href="/tasks"
                        className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium text-[var(--text-primary)] truncate">{task.title}</span>
                        <span className="text-[10px] text-[var(--text-secondary)] shrink-0 ml-2">{task.priority}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {selectedDateEvents.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-6 text-center text-xs text-[var(--text-secondary)]">
                    No events scheduled for this day.
                  </div>
                ) : (
                  selectedDateEvents.map((event) => (
                    <AgendaCard
                      key={event.id}
                      title={event.title}
                      startTime={event.startTime}
                      endTime={event.endTime}
                      type={event.type}
                      priority={event.priority}
                      status={event.status}
                      googleEventId={event.googleEventId}
                      assignees={[]}
                      onClick={() => {
                        setEventToEdit(event);
                        setIsAddEventModalOpen(true);
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Event creation / editing modal */}
      <AddEventModal
        isOpen={isAddEventModalOpen}
        onClose={() => {
          setIsAddEventModalOpen(false);
          setEventToEdit(null);
        }}
        defaultDate={selectedDate}
        defaultStartTime={defaultStartTime}
        defaultEndTime={defaultEndTime}
        onEventAdded={fetchData}
        eventToEdit={eventToEdit}
      />

      {/* AI Task Scheduler Wizard Modal */}
      <AiSchedulerModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onScheduleCreated={handleScheduleCreated}
      />
    </div>
  );
}