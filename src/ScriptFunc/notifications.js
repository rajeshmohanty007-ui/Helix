async function persistDismissal(ids) {
  try {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, dismissed: true }),
    })
    return res.ok
  } catch (err) {
    console.warn("Failed to persist notification dismissal:", err)
    return false
  }
}

export const dismissNotification = async (id, dismissedIds, setDismissedIds, onError) => {
  const prevDismissed = dismissedIds
  const updatedDismissed = Array.from(new Set([...dismissedIds, id]))
  setDismissedIds(updatedDismissed)
  if (typeof window !== "undefined") {
    localStorage.setItem("dismissed-notifications", JSON.stringify(updatedDismissed))
  }
  const ok = await persistDismissal([id])
  if (!ok) {
    setDismissedIds(prevDismissed)
    if (typeof window !== "undefined") {
      localStorage.setItem("dismissed-notifications", JSON.stringify(prevDismissed))
    }
    if (onError) onError("Failed to dismiss notification. Please try again.")
  }
}

export const clearAllNotifications = async (filteredNotifications, dismissedIds, setDismissedIds, onError) => {
  const prevDismissed = dismissedIds
  const allVisibleIds = filteredNotifications.map((n) => n.id)
  const updatedDismissed = Array.from(new Set([...dismissedIds, ...allVisibleIds]))
  setDismissedIds(updatedDismissed)
  if (typeof window !== "undefined") {
    localStorage.setItem("dismissed-notifications", JSON.stringify(updatedDismissed))
  }
  if (allVisibleIds.length > 0) {
    const ok = await persistDismissal(allVisibleIds)
    if (!ok) {
      setDismissedIds(prevDismissed)
      if (typeof window !== "undefined") {
        localStorage.setItem("dismissed-notifications", JSON.stringify(prevDismissed))
      }
      if (onError) onError("Failed to clear notifications. Please try again.")
    }
  }
}
