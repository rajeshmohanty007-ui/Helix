const DEFAULT_LISTS = ["Quick Tasks", "Daily", "College", "Freelance"];

export async function toggleTask(taskId, newCompleted, setTasks, activeTask, setActiveTask, onError) {
  try {
    const res = await fetch("/api/tasks", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: taskId, completed: newCompleted }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update task");

    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: newCompleted } : t))
    );

    if (activeTask && activeTask.id === taskId) {
      setActiveTask((prev) => ({ ...prev, completed: newCompleted }));
    }
  } catch (err) {
    console.error("Error toggling task:", err);
    if (onError) onError(err.message || "Failed to update task");
  }
}

export async function toggleSubtask(subtaskId, newCompleted, setTasks, activeTask, setActiveTask, onError) {
  try {
    const res = await fetch("/api/tasks", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ subtaskId, completed: newCompleted }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update subtask");

    setTasks((prev) =>
      prev.map((t) => {
        if (t.subtasks && t.subtasks.some((s) => s.id === subtaskId)) {
          return {
            ...t,
            subtasks: t.subtasks.map((s) =>
              s.id === subtaskId ? { ...s, completed: newCompleted } : s
            ),
          };
        }
        return t;
      })
    );

    if (activeTask && activeTask.subtasks) {
      setActiveTask((prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((s) =>
          s.id === subtaskId ? { ...s, completed: newCompleted } : s
        ),
      }));
    }
  } catch (err) {
    console.error("Error toggling subtask:", err);
    if (onError) onError(err.message || "Failed to update subtask");
  }
}

export async function deleteTask(taskId, setTasks, activeTask, setActiveTask, onError) {
  try {
    const res = await fetch(`/api/tasks?id=${taskId}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to delete task");

    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (activeTask && activeTask.id === taskId) {
      setActiveTask(null);
    }
  } catch (err) {
    console.error("Error deleting task:", err);
    if (onError) onError(err.message || "Failed to delete task");
  }
}

export async function clearList(listName, activeTaskList, setTasks, setActiveTask, onError) {
  try {
    const res = await fetch(`/api/tasks?list=${encodeURIComponent(listName)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to clear tasks");
    }

    if (activeTaskList === listName) {
      setTasks([]);
      setActiveTask(null);
    }
  } catch (err) {
    console.error("Error clearing list:", err);
    if (onError) onError(err.message || "Failed to clear tasks");
  }
}

export async function deleteList(listName, activeTaskList, setActiveTaskList, taskLists, setTaskLists, onError) {
  if (DEFAULT_LISTS.includes(listName)) {
    if (onError) onError(`Default list "${listName}" cannot be deleted.`);
    return;
  }

  try {
    const res = await fetch(`/api/tasks?list=${encodeURIComponent(listName)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to delete list");
    }

    // Filter list out
    const updated = taskLists.filter((list) => list !== listName);
    setTaskLists(updated);

    // Sync custom lists to localStorage
    const customOnly = updated.filter((list) => !DEFAULT_LISTS.includes(list));
    if (typeof window !== "undefined") {
      localStorage.setItem("custom_task_lists", JSON.stringify(customOnly));
    }

    // Redirect active tab if deleted
    if (activeTaskList === listName) {
      const nextList = updated.find((list) => list !== "Quick Tasks") || updated[0] || "Daily";
      setActiveTaskList(nextList);
    }
  } catch (err) {
    console.error("Error deleting list:", err);
    if (onError) onError(err.message || "Failed to delete list");
  }
}
