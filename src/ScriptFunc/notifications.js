async function persistDismissal(ids) {
  try {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, dismissed: true }),
    })
  } catch (err) {
    console.warn("Failed to persist notification dismissal:", err)
  }
}

export const dismissNotification = (id, dismissedIds, setDismissedIds) => {
  const updatedDismissed = [...dismissedIds, id]
  setDismissedIds(updatedDismissed)
  if (typeof window !== "undefined") {
    localStorage.setItem("dismissed-notifications", JSON.stringify(updatedDismissed))
  }
  persistDismissal([id])
}

export const clearAllNotifications = (filteredNotifications, dismissedIds, setDismissedIds) => {
  const allVisibleIds = filteredNotifications.map((n) => n.id)
  const updatedDismissed = [...dismissedIds, ...allVisibleIds]
  setDismissedIds(updatedDismissed)
  if (typeof window !== "undefined") {
    localStorage.setItem("dismissed-notifications", JSON.stringify(updatedDismissed))
  }
  if (allVisibleIds.length > 0) {
    persistDismissal(allVisibleIds)
  }
}
