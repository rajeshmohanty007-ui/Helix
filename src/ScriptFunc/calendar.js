export const HARDCODED_OFFSET_MINUTES = 330; // +05:30 (IST)
export const HARDCODED_OFFSET_STRING = "+05:30";
export const HARDCODED_TIMEZONE_NAME = "Asia/Kolkata";

export const getTodayString = (offsetMinutes = HARDCODED_OFFSET_MINUTES) => {
  const now = new Date();
  const target = new Date(now.getTime() + offsetMinutes * 60 * 1000);
  const year = target.getUTCFullYear();
  const month = String(target.getUTCMonth() + 1).padStart(2, "0");
  const day = String(target.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getLocalTodayString = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const formatDateString = (dateInput) => {
  if (!dateInput) return "";
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const isUnfinishedTaskDeadlineOnDay = (task, dayString) => {
  if (!task || task.completed || !task.deadline || task.deadline === "No deadline") {
    return false;
  }

  const trimmed = String(task.deadline).trim();
  if (trimmed === dayString) return true;

  // Date-only or naive datetime-local strings (e.g. "2026-12-17T14:30") preserve their wall-clock YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}(?:$|[T ]\d{2}:\d{2}(?::\d{2})?$)/.test(trimmed)) {
    return trimmed.slice(0, 10) === dayString;
  }

  // UTC midnight timestamps (e.g. "2026-12-17T00:00:00.000Z") match their UTC date cleanly
  if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(trimmed)) {
    return trimmed.slice(0, 10) === dayString;
  }

  try {
    const deadlineDate = new Date(trimmed);
    if (isNaN(deadlineDate.getTime())) return false;
    const targetDate = new Date(dayString + "T00:00:00");
    return (
      deadlineDate.getFullYear() === targetDate.getFullYear() &&
      deadlineDate.getMonth() === targetDate.getMonth() &&
      deadlineDate.getDate() === targetDate.getDate()
    );
  } catch {
    return false;
  }
};

export const getEventStatus = (eventDateVal, startTime, endTime, offsetMinutes = HARDCODED_OFFSET_MINUTES) => {
  const now = new Date();
  const targetNow = new Date(now.getTime() + offsetMinutes * 60 * 1000);

  const todayY = targetNow.getUTCFullYear();
  const todayM = String(targetNow.getUTCMonth() + 1).padStart(2, "0");
  const todayD = String(targetNow.getUTCDate()).padStart(2, "0");
  const todayStr = `${todayY}-${todayM}-${todayD}`;

  const eventDate = new Date(eventDateVal);
  const y = eventDate.getUTCFullYear();
  const m = String(eventDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(eventDate.getUTCDate()).padStart(2, "0");
  const eventDateStr = `${y}-${m}-${d}`;

  if (eventDateStr < todayStr) {
    return "completed";
  } else if (eventDateStr > todayStr) {
    return "pending";
  } else {
    const currentMinutes = targetNow.getUTCHours() * 60 + targetNow.getUTCMinutes();

    const parseTimeToMinutes = (timeStr) => {
      if (!timeStr) return 0;
      const [h, min] = timeStr.split(":").map(Number);
      return (h || 0) * 60 + (min || 0);
    };

    const startMinutes = parseTimeToMinutes(startTime);
    const endMinutes = parseTimeToMinutes(endTime);

    if (currentMinutes < startMinutes) {
      return "pending";
    } else if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
      return "in-progress";
    } else {
      return "completed";
    }
  }
};
