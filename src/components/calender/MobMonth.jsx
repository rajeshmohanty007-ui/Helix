import React, { useState } from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import AddIcon from "@mui/icons-material/Add";
import { formatDateString, getLocalTodayString, isUnfinishedTaskDeadlineOnDay } from "@/ScriptFunc/calendar";

export default function MobMonth({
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
      <div className="mb-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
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
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Today
          </button>
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {monthNames[month]}{" "}
            <span className="font-normal text-[var(--text-secondary)]">
              {year}
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {onAddEvent && (
            <button
              type="button"
              onClick={onAddEvent}
              aria-label="Add event for selected date"
              title="Add event"
              className="rounded-xl bg-[var(--accent)] p-2 text-white transition hover:opacity-90 cursor-pointer"
            >
              <AddIcon fontSize="small" />
            </button>
          )}
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2 transition-colors hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRightIcon className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
          </button>
        </div>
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
            className="pointer-events-none min-h-[44px] max-h-16 sm:min-h-[52px] opacity-0"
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

          // Heatmap intensity for mobile background
          const intensityClass =
            eventCount === 0
              ? "bg-[var(--bg-main)]"
              : eventCount <= 2
                ? "bg-[var(--accent)]/10"
                : eventCount <= 4
                  ? "bg-[var(--accent)]/25"
                  : "bg-[var(--accent)]/45" ;

          const hasUnfinishedDeadline = hasTaskDeadlineOnDay(dayString);
          const isSelected = selectedDate === dayString;
          const tileIsToday = isToday(dayString);

          return (
            <button
              key={day}
              onClick={() => onSelectDate(dayString)}
              aria-label={`${monthNames[month]} ${day}, ${year}${tileIsToday ? " (Today)" : ""}`}
              className={`relative min-h-[44px] max-h-16 sm:min-h-[52px] rounded-xl flex flex-col justify-between p-1.5 transition-all duration-200 cursor-pointer ${intensityClass} ${
                isSelected
                  ? "ring-2 ring-[var(--accent)] scale-[1.03]"
                  : tileIsToday
                    ? "border-2 border-dashed border-[var(--accent)]/70"
                    : "border border-[var(--border-color)]"
              }`}
            >
              {/* Date Number and red dot */}
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs font-semibold ${
                    tileIsToday
                      ? "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[11px] text-white"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {day}
                </span>

                {hasUnfinishedDeadline && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-red-500 shadow-sm border border-[var(--bg-card)]"
                    title="Unfinished task deadline"
                  />
                )}
              </div>

              {/* Mobile Workload Progress Bar */}
              <div className="w-full mt-auto">
                <div className="h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/20">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{
                      width: `${Math.min(eventCount * 25, 100)}%`,
                    }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
