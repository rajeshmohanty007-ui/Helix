import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import ZoomOutRoundedIcon from "@mui/icons-material/ZoomOutRounded";
import GoogleIcon from "../ui/GoogleIcon";
import { getLocalTodayString } from "@/ScriptFunc/calendar";

const HOURS = Array.from({ length: 24 }, (_, i) => i);

const eventColors = {
  task: "#3b82f6", // Blue
  deadline: "#ef4444", // Red
  meeting: "#8b5cf6", // Purple
  focus: "#f97316", // Orange
  default: "#10b981", // Emerald
};

function addDaysToDateStr(dateStr, delta) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function layoutOverlappingEvents(events, parseTimeToDecimal) {
  const items = events.map((event) => {
    const startDec = parseTimeToDecimal(event.startTime);
    const rawEndDec = parseTimeToDecimal(event.endTime);
    // For overnight events (end <= start), span visibly to end of day (24:00) with min 0.5h height
    const effectiveEndDec =
      rawEndDec <= startDec ? Math.max(startDec + 0.5, 24) : Math.max(startDec + 0.5, rawEndDec);
    return {
      event,
      startDec,
      endDec: effectiveEndDec,
      col: 0,
      totalCols: 1,
    };
  });

  items.sort((a, b) => a.startDec - b.startDec || b.endDec - a.endDec);

  // Cluster overlapping events and assign non-colliding column indices
  let cluster = [];
  let clusterEnd = -1;

  const finalizeCluster = (group) => {
    if (group.length === 0) return;
    const colEnds = [];
    for (const item of group) {
      let placed = false;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= item.startDec) {
          item.col = c;
          colEnds[c] = item.endDec;
          placed = true;
          break;
        }
      }
      if (!placed) {
        item.col = colEnds.length;
        colEnds.push(item.endDec);
      }
    }
    const maxCols = Math.max(1, colEnds.length);
    for (const item of group) {
      item.totalCols = maxCols;
    }
  };

  for (const item of items) {
    if (cluster.length === 0 || item.startDec < clusterEnd) {
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endDec);
    } else {
      finalizeCluster(cluster);
      cluster = [item];
      clusterEnd = item.endDec;
    }
  }
  finalizeCluster(cluster);

  return items;
}

export default function DayView({
  selectedDate,
  events = [],
  tasks = [],
  onSelectDate,
  onAddEventClick,
  onEventClick,
}) {
  const [hourHeight, setHourHeight] = useState(80);
  const [now, setNow] = useState(new Date());

  const scrollRef = useRef(null);
  const hourHeightRef = useRef(hourHeight);
  const eventsRef = useRef(events);

  useEffect(() => {
    hourHeightRef.current = hourHeight;
  }, [hourHeight]);

  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  // Update current time every minute
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  const parseTimeToDecimal = (timeStr) => {
    if (!timeStr) return 0;
    const parts = timeStr.split(":");
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours + minutes / 60;
  };

  // Auto scroll when selectedDate changes (to current time if today, first event if scheduled, or 08:00)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!scrollRef.current) return;

      const todayStr = getLocalTodayString();
      let targetHour = 8;

      if (!selectedDate || selectedDate === todayStr) {
        const current = new Date();
        targetHour = Math.max(0, current.getHours() + current.getMinutes() / 60 - 2);
      } else if (eventsRef.current.length > 0) {
        const earliest = Math.min(
          ...eventsRef.current.map((e) => parseTimeToDecimal(e.startTime))
        );
        targetHour = Math.max(0, earliest - 1);
      }

      scrollRef.current.scrollTo({
        top: targetHour * hourHeightRef.current,
        behavior: "smooth",
      });
    }, 30);

    return () => clearTimeout(timer);
  }, [selectedDate]);

  // Ctrl + scroll zoom
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    const wheelHandler = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();

      const container = scrollRef.current;
      const mouseY = e.clientY;
      const rect = container.getBoundingClientRect();
      const relativeY = mouseY - rect.top + container.scrollTop;
      const ratio = relativeY / hourHeight;

      setHourHeight((prev) => {
        const next = Math.min(200, Math.max(40, prev - e.deltaY * 0.1));
        requestAnimationFrame(() => {
          container.scrollTop = ratio * next - (mouseY - rect.top);
        });
        return next;
      });
    };

    element.addEventListener("wheel", wheelHandler, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheelHandler);
    };
  }, [hourHeight]);

  // Ctrl + +/- key zoom support
  useEffect(() => {
    const keyHandler = (e) => {
      if (!e.ctrlKey) return;

      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        setHourHeight((h) => Math.min(200, h + 10));
      }

      if (e.key === "-") {
        e.preventDefault();
        setHourHeight((h) => Math.max(40, h - 10));
      }
    };

    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, []);

  const getTop = (hour) => hour * hourHeight;
  const getHeight = (start, end) => Math.max(0.5, end - start) * hourHeight;

  const parsedDate = selectedDate
    ? new Date(selectedDate + "T00:00:00")
    : new Date();

  const isSelectedDateToday = () => {
    return (selectedDate || getLocalTodayString()) === getLocalTodayString();
  };

  const currentHour = now.getHours() + now.getMinutes() / 60;
  const nowTop = currentHour * hourHeight;
  const positionedEvents = layoutOverlappingEvents(events, parseTimeToDecimal);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] p-4">
        <div className="flex items-center gap-2">
          {onSelectDate && (
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateStr(selectedDate, -1))}
              aria-label="Previous day"
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronLeftIcon fontSize="small" />
            </button>
          )}
          <div>
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              {parsedDate.toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </h2>

            <p className="text-sm text-[var(--text-secondary)]">
              {parsedDate.toLocaleDateString(undefined, {
                weekday: "long",
              })}
            </p>
          </div>
          {onSelectDate && (
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToDateStr(selectedDate, 1))}
              aria-label="Next day"
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRightIcon fontSize="small" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-0.5">
            <button
              type="button"
              onClick={() => setHourHeight((h) => Math.max(40, h - 20))}
              aria-label="Zoom out timeline"
              title="Zoom out"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ZoomOutRoundedIcon sx={{ fontSize: 16 }} />
            </button>
            <button
              type="button"
              onClick={() => setHourHeight(80)}
              title="Reset zoom"
              className="px-2 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {Math.round((hourHeight / 80) * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setHourHeight((h) => Math.min(200, h + 20))}
              aria-label="Zoom in timeline"
              title="Zoom in"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ZoomInRoundedIcon sx={{ fontSize: 16 }} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAddEventClick && onAddEventClick()}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm text-white transition hover:opacity-90 font-medium cursor-pointer"
          >
            Add Event
          </button>
        </div>
      </div>

      {/* Unfinished Task Deadlines Due Today */}
      {tasks.length > 0 && (
        <div className="border-b border-[var(--border-color)] bg-red-500/5 px-4 py-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-500">
              Tasks Due ({tasks.length})
            </span>
            <Link href="/tasks" className="text-[11px] font-semibold text-[var(--accent)] hover:underline">
              Open Tasks
            </Link>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tasks.map((task) => (
              <Link
                key={task.id}
                href="/tasks"
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/25 bg-[var(--bg-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:border-red-500/60"
              >
                <span className="h-2 w-2 rounded-full bg-red-500 shrink-0" />
                <span className="max-w-[180px] truncate">{task.title}</span>
                {task.priority && (
                  <span className="text-[10px] text-[var(--text-secondary)]">({task.priority})</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Timeline */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto helix-scroll">
        <div
          className="relative"
          style={{
            height: `${24 * hourHeight}px`,
          }}
        >
          {/* Current Time Line (Only displays if selected date is today) */}
          {isSelectedDateToday() && (
            <div
              className="pointer-events-none absolute right-0 left-20 z-20"
              style={{
                top: `${nowTop}px`,
              }}
            >
              <div className="relative">
                {/* Dot */}
                <div className="absolute top-1/2 -left-[6px] h-3 w-3 -translate-y-1/2 rounded-full bg-red-500" />

                {/* Line */}
                <div className="h-[2px] w-full bg-red-500" />

                {/* Time Label */}
                <div className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-red-500 px-2 py-1 text-xs text-white shadow">
                  {now.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Hour Rows */}
          {HOURS.map((hour) => {
            const hourStr = `${String(hour).padStart(2, "0")}:00`;
            return (
              <div
                key={hour}
                className="flex border-b border-[var(--border-color)]"
                style={{
                  height: `${hourHeight}px`,
                }}
              >
                {/* Time Column */}
                <div className="w-20 border-r border-[var(--border-color)] px-3 py-2 text-sm text-[var(--text-secondary)]">
                  {hourStr}
                </div>

                {/* Clickable Schedule Area */}
                <button
                  type="button"
                  onClick={() => onAddEventClick && onAddEventClick(hourStr)}
                  aria-label={`Add event at ${hourStr}`}
                  title={`Click to add event at ${hourStr}`}
                  className="flex-1 text-left transition hover:bg-[var(--bg-hover)]/40 cursor-pointer"
                />
              </div>
            );
          })}

          {/* Events list */}
          {positionedEvents.map(({ event, startDec, endDec, col, totalCols }) => {
            const topPos = getTop(startDec);
            const heightPos = getHeight(startDec, endDec);
            const color = eventColors[event.type] || eventColors.default;
            const widthExpr = `calc((100% - 6.5rem) / ${totalCols} - 4px)`;
            const leftExpr = `calc(5.5rem + (${col} / ${totalCols}) * (100% - 6.5rem))`;

            const isCompact = heightPos < 46;

            return (
              <button
                key={event.id}
                type="button"
                onClick={() => onEventClick && onEventClick(event)}
                className={`absolute z-10 overflow-hidden rounded-xl text-left shadow-md border border-white/15 transition hover:scale-[1.01] hover:shadow-lg flex cursor-pointer ${
                  isCompact
                    ? "flex-row items-center justify-between gap-2 px-2.5 py-0.5"
                    : "flex-col justify-between p-2.5"
                }`}
                style={{
                  top: `${topPos + 2}px`,
                  height: `${Math.max(28, heightPos - 4)}px`,
                  left: leftExpr,
                  width: widthExpr,
                  backgroundColor: color,
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {event.googleEventId && (
                      <span title="Synced with Google Calendar" className="shrink-0 flex items-center">
                        <GoogleIcon className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <h3 className={`font-semibold text-white truncate ${isCompact ? "text-xs leading-tight" : "text-sm"}`}>
                      {event.title}
                    </h3>
                  </div>
                  {event.description && !isCompact && heightPos >= 64 && (
                    <p className="text-[11px] text-white/95 line-clamp-2 mt-0.5">
                      {event.description}
                    </p>
                  )}
                </div>

                <div className="text-[10px] text-white/95 font-medium shrink-0">
                  {isCompact ? event.startTime : `${event.startTime} - ${event.endTime}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
