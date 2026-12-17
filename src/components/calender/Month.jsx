import React, { useState } from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import AddIcon from "@mui/icons-material/Add";
import { formatDateString, getLocalTodayString, isUnfinishedTaskDeadlineOnDay } from "@/ScriptFunc/calendar";

export default function MonthCalendar({
  events = [],
  tasks = [],
  selectedDate,
  onSelectDate,
  onAddEvent,
}) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [prevSelectedDate, setPrevSelectedDate] = useState(selectedDate);

  if (selectedDate !== prevSelectedDate) {
    setPrevSelectedDate(selectedDate);
    if (selectedDate) {
      const [y, m] = selectedDate.split("-").map(Number);
      if (y && m && (currentDate.getFullYear() !== y || currentDate.getMonth() !== m - 1)) {
        setCurrentDate(new Date(y, m - 1, 1));
      }
    }
  }

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Calendar Math
  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // First day of the current month (0 = Sunday, 1 = Monday, etc.)
  const firstDayIndex = new Date(year, month, 1).getDay();
  // Total days in the current month
  const totalDays = new Date(year, month + 1, 0).getDate();

  // Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  // Helper to check if a specific date tile is "Today"
  const todayStr = getLocalTodayString();
  const isToday = (dayString) => dayString === todayStr;

  const hasTaskDeadlineOnDay = (dayString) =>
    tasks.some((task) => isUnfinishedTaskDeadlineOnDay(task, dayString));

  return (
    <div className="mx-auto w-full max-w-5xl rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 text-[var(--text-primary)] shadow-xl">
      {/* Header Section */}
      <div className="mb-8 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronLeftIcon className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
          </button>
          <button
            type="button"
            onClick={() => {
              const today = getLocalTodayString();
              setCurrentDate(new Date());
              onSelectDate && onSelectDate(today);
            }}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Today
          </button>
        </div>
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {monthNames[month]}{" "}
            <span className="font-normal text-[var(--text-secondary)]">
              {year}
            </span>
          </h2>
        </div>
        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Next month"
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <ChevronRightIcon className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
        </button>
      </div>

      {/* Days of Week Row */}
      <div className="mb-4 grid grid-cols-7 gap-1 text-center text-xs font-medium tracking-wider text-[var(--text-secondary)] uppercase">
        {daysOfWeek.map((day) => (
          <div key={day} className="py-2">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid of Tiles */}
      <div className="grid grid-cols-7 gap-1 xl:gap-2">
        {/* Empty padding tiles for the days before the 1st of the month */}
        {Array.from({ length: firstDayIndex }).map((_, index) => (
          <div
            key={`empty-${index}`}
            className="pointer-events-none aspect-square opacity-0"
          />
        ))}

        {/* Actual Date Tiles */}
        {Array.from({ length: totalDays }).map((_, index) => {
          const day = index + 1;
          const dayString = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

          const dayEvents = events.filter(
            (e) => formatDateString(e.date) === dayString
          );
          const eventCount = dayEvents.length;

          // Heatmap intensity based on event count
          const intensityClass =
            eventCount === 0
              ? "bg-[var(--bg-main)] hover:bg-[var(--bg-hover)]"
              : eventCount <= 2
                ? "bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20"
                : eventCount <= 4
                  ? "bg-[var(--accent)]/25 hover:bg-[var(--accent)]/35"
                  : eventCount <= 6
                    ? "bg-[var(--accent)]/45 hover:bg-[var(--accent)]/55"
                    : "bg-[var(--accent)]/70 hover:bg-[var(--accent)]/80 text-white";

          const hasUnfinishedDeadline = hasTaskDeadlineOnDay(dayString);
          const isSelected = selectedDate === dayString;
          const tileIsToday = isToday(dayString);

          return (
            <div
              key={day}
              className={`group relative flex aspect-square flex-col rounded-2xl transition-all duration-200 ${intensityClass} ${
                isSelected
                  ? "ring-2 ring-[var(--accent)] border border-[var(--accent)] scale-[1.03]"
                  : tileIsToday
                    ? "border-2 border-dashed border-[var(--accent)]/70 hover:scale-[1.03]"
                    : "border border-[var(--border-color)] hover:scale-[1.03]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDate(dayString)}
                aria-label={`${monthNames[month]} ${day}, ${year}${tileIsToday ? " (Today)" : ""}${eventCount ? `, ${eventCount} event${eventCount > 1 ? "s" : ""}` : ""}`}
                className="flex h-full w-full flex-col rounded-2xl p-2 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {/* Date & Unfinished Dot */}
                <div className="flex items-start justify-between w-full">
                  <span
                    className={`text-sm font-semibold 2xl:text-lg ${
                      tileIsToday
                        ? "inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-xs text-white"
                        : eventCount > 6
                          ? "text-white"
                          : "text-[var(--text-primary)]"
                    }`}
                  >
                    {day}
                  </span>

                  {hasUnfinishedDeadline && (
                    <span
                      className="h-2.5 w-2.5 rounded-full bg-red-500 shadow-md border border-[var(--bg-card)] mr-5"
                      title="Unfinished task deadline"
                    />
                  )}
                </div>

                {/* Workload Progress Bar */}
                <div className="mt-auto w-full">
                  <div className="h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                    <div
                      className={`h-full rounded-full transition-all ${
                        eventCount > 6 ? "bg-white" : "bg-[var(--accent)]"
                      }`}
                      style={{
                        width: `${Math.min(eventCount * 25, 100)}%`,
                      }}
                    />
                  </div>

                  <div
                    className={`mt-1 text-left text-[10px] font-medium ${
                      eventCount > 6 ? "text-white/80" : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {eventCount === 0
                      ? "Free"
                      : `${eventCount} event${eventCount > 1 ? "s" : ""}`}
                  </div>
                </div>
              </button>

              {/* Sibling Add event mini-button (no nested interactive elements) */}
              {onAddEvent && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectDate(dayString);
                    onAddEvent();
                  }}
                  aria-label={`Add event on ${monthNames[month]} ${day}, ${year}`}
                  className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100 transition-opacity p-0.5 rounded-md hover:bg-black/10 dark:hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  title="Add event"
                >
                  <AddIcon sx={{ fontSize: 16 }} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
