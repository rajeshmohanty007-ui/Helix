import React from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import TodayRoundedIcon from "@mui/icons-material/TodayRounded";
import AddIcon from "@mui/icons-material/Add";
import Link from "next/link";
import { formatDateString, getLocalTodayString, isUnfinishedTaskDeadlineOnDay } from "@/ScriptFunc/calendar";

const eventColors = {
  task: "#3b82f6",
  deadline: "#ef4444",
  meeting: "#8b5cf6",
  focus: "#f97316",
  default: "#10b981",
};

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export default function WeekView({
  selectedDate,
  events = [],
  tasks = [],
  onSelectDate,
  onAddEvent,
  onEventClick,
}) {
  const baseDate = selectedDate || getLocalTodayString();
  const [y, m, d] = baseDate.split("-").map(Number);
  const anchor = new Date(y, m - 1, d);
  const dayOfWeek = anchor.getDay(); // 0 = Sun
  const weekStartStr = addDays(baseDate, -dayOfWeek);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStartStr, i));
  const todayStr = getLocalTodayString();

  const startLabel = new Date(weekDays[0] + "T00:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endLabel = new Date(weekDays[6] + "T00:00:00").toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const getTasksForDay = (dayStr) =>
    tasks.filter((task) => isUnfinishedTaskDeadlineOnDay(task, dayStr));

  return (
    <div className="mx-auto flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-xl">
      {/* Week Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectDate(addDays(baseDate, -7))}
            aria-label="Previous week"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2 transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronLeftIcon fontSize="small" />
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(getLocalTodayString())}
            className="flex items-center gap-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <TodayRoundedIcon sx={{ fontSize: 15 }} />
            Today
          </button>
          <button
            type="button"
            onClick={() => onSelectDate(addDays(baseDate, 7))}
            aria-label="Next week"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2 transition hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRightIcon fontSize="small" />
          </button>
          <h2 className="ml-2 text-base sm:text-lg font-bold text-[var(--text-primary)]">
            {startLabel} – {endLabel}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onAddEvent && onAddEvent(baseDate)}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs sm:text-sm font-medium text-white transition hover:opacity-90 cursor-pointer"
        >
          <AddIcon sx={{ fontSize: 16 }} />
          Add Event
        </button>
      </div>

      {/* 7-Day Columns */}
      <div className="grid flex-1 min-h-0 grid-cols-1 divide-y sm:grid-cols-7 sm:divide-x sm:divide-y-0 divide-[var(--border-color)] overflow-y-auto helix-scroll">
        {weekDays.map((dayStr) => {
          const dayObj = new Date(dayStr + "T00:00:00");
          const isToday = dayStr === todayStr;
          const isSelected = dayStr === selectedDate;
          const dayEvents = events
            .filter((e) => formatDateString(e.date) === dayStr)
            .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
          const dayTasks = getTasksForDay(dayStr);

          return (
            <div
              key={dayStr}
              onClick={() => onSelectDate(dayStr)}
              className={`flex flex-col min-h-[160px] p-2.5 transition cursor-pointer ${
                isSelected ? "bg-[var(--accent)]/5" : "hover:bg-[var(--bg-hover)]/40"
              }`}
            >
              {/* Day Column Header */}
              <div className="mb-2 flex items-center justify-between border-b border-[var(--border-color)] pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase text-[var(--text-secondary)]">
                    {dayObj.toLocaleDateString(undefined, { weekday: "short" })}
                  </span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isToday
                        ? "bg-[var(--accent)] text-white"
                        : isSelected
                          ? "ring-2 ring-[var(--accent)] text-[var(--accent)]"
                          : "text-[var(--text-primary)]"
                    }`}
                  >
                    {dayObj.getDate()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectDate(dayStr);
                    onAddEvent && onAddEvent(dayStr);
                  }}
                  aria-label={`Add event on ${dayStr}`}
                  className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <AddIcon sx={{ fontSize: 15 }} />
                </button>
              </div>

              {/* Tasks Due */}
              {dayTasks.length > 0 && (
                <div className="mb-2 space-y-1">
                  {dayTasks.map((t) => (
                    <Link
                      key={t.id}
                      href="/tasks"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-500 hover:bg-red-500/15"
                      title={`Task due: ${t.title}`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </Link>
                  ))}
                </div>
              )}

              {/* Events */}
              <div className="flex-1 space-y-1.5 overflow-y-auto helix-scroll">
                {dayEvents.length === 0 && dayTasks.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[var(--text-secondary)]/70">
                    Free
                  </p>
                ) : (
                  dayEvents.map((evt) => {
                    const color = eventColors[evt.type] || eventColors.default;
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEventClick && onEventClick(evt);
                        }}
                        style={{ backgroundColor: color }}
                        className="w-full rounded-lg p-2 text-left text-white shadow-xs transition hover:opacity-95 cursor-pointer"
                      >
                        <div className="truncate text-xs font-semibold">{evt.title}</div>
                        <div className="text-[10px] text-white/80">
                          {evt.startTime} - {evt.endTime}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
