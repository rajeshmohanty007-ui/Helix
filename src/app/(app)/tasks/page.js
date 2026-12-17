"use client";
import { useState, useEffect, useCallback } from "react";
import TaskListBar from "@/components/tasks/TaskListBar";
import TaskBar from "@/components/tasks/TaskBar";
import TaskDesc from "@/components/tasks/TaskDesc";
import QuickTask from "@/components/tasks/QuickTask";
import AddTaskListModal from "@/components/tasks/AddTaskListModal";
import AddTaskModal from "@/components/tasks/AddTaskModal";
import { useToast } from "@/components/providers/ToastProvider";
import {
  toggleTask,
  toggleSubtask,
  deleteTask,
  clearList,
  deleteList,
} from "@/ScriptFunc/tasks";

export default function TasksPage() {
  const { showToast } = useToast();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [activeTaskList, setActiveTaskList] = useState("Daily");
  const [taskLists, setTaskLists] = useState(["Quick Tasks", "Daily", "College", "Freelance"]);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState("");
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set());
  const [pendingSubtaskIds, setPendingSubtaskIds] = useState(() => new Set());
  const [activeTask, setActiveTask] = useState(null);
  const [mobileShowDesc, setMobileShowDesc] = useState(false);

  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState(null);

  // Load custom task lists from localStorage on mount
  useEffect(() => {
    if (!mounted) return;
    let parsed = [];
    const savedLists = localStorage.getItem("custom_task_lists");
    if (savedLists) {
      try {
        const candidate = JSON.parse(savedLists);
        if (Array.isArray(candidate)) {
          parsed = candidate;
        }
      } catch (e) {
        console.warn("Failed to parse custom_task_lists from localStorage:", e);
      }
    }

    // Combine defaults and custom lists
    const defaults = ["Quick Tasks", "Daily", "College", "Freelance"];
    const combined = Array.from(new Set([...defaults, ...parsed]));
    setTaskLists(combined);

    const savedActive = localStorage.getItem("taskList");
    if (savedActive && combined.includes(savedActive)) {
      setActiveTaskList(savedActive);
    }
  }, [mounted]);

  // Sync active task list to localstorage
  useEffect(() => {
    if (mounted) {
      localStorage.setItem("taskList", activeTaskList);
    }
  }, [activeTaskList, mounted]);

  const loadTasksForList = useCallback(async (listName, signal) => {
    setTasksLoading(true);
    setTasksError("");
    try {
      const res = await fetch(`/api/tasks?list=${encodeURIComponent(listName)}`, { signal });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load tasks.");
      }
      if (Array.isArray(data)) {
        setTasks(data);
        setActiveTask(data.length > 0 ? data[0] : null);
        setMobileShowDesc(false);
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      console.error("Error loading tasks:", err);
      setTasksError(err.message || "Failed to load tasks.");
    } finally {
      if (!signal?.aborted) {
        setTasksLoading(false);
      }
    }
  }, []);

  // Fetch tasks when active tab changes
  useEffect(() => {
    if (!mounted) return;
    if (activeTaskList === "Quick Tasks") {
      setTasks([]);
      setActiveTask(null);
      setMobileShowDesc(false);
      setTasksLoading(false);
      setTasksError("");
      return;
    }

    const controller = new AbortController();
    loadTasksForList(activeTaskList, controller.signal);
    return () => controller.abort();
  }, [activeTaskList, mounted, loadTasksForList]);

  const handleAddTaskList = (newListName) => {
    if (!taskLists.includes(newListName)) {
      const updated = [...taskLists, newListName];
      setTaskLists(updated);
      
      // Save custom list to localStorage (excluding default ones)
      const defaults = ["Quick Tasks", "Daily", "College", "Freelance"];
      const customOnly = updated.filter(list => !defaults.includes(list));
      localStorage.setItem("custom_task_lists", JSON.stringify(customOnly));
    }
    setActiveTaskList(newListName);
  };

  const handleTaskSaved = (savedTask) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === savedTask.id);
      if (exists) {
        return prev.map((t) => (t.id === savedTask.id ? savedTask : t));
      } else {
        return [savedTask, ...prev];
      }
    });
    setActiveTask(savedTask);
  };

  const notifyTaskError = (msg) => showToast(msg, "error");

  const handleToggleTask = async (taskId, newCompleted) => {
    if (pendingTaskIds.has(taskId)) return;
    setPendingTaskIds((prev) => new Set(prev).add(taskId));
    try {
      await toggleTask(taskId, newCompleted, setTasks, activeTask, setActiveTask, notifyTaskError);
    } finally {
      setPendingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const handleToggleSubtask = async (subtaskId, newCompleted) => {
    if (pendingSubtaskIds.has(subtaskId)) return;
    setPendingSubtaskIds((prev) => new Set(prev).add(subtaskId));
    try {
      await toggleSubtask(subtaskId, newCompleted, setTasks, activeTask, setActiveTask, notifyTaskError);
    } finally {
      setPendingSubtaskIds((prev) => {
        const next = new Set(prev);
        next.delete(subtaskId);
        return next;
      });
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (pendingTaskIds.has(taskId)) return;
    setPendingTaskIds((prev) => new Set(prev).add(taskId));
    try {
      await deleteTask(taskId, setTasks, activeTask, setActiveTask, notifyTaskError);
      setMobileShowDesc(false);
    } finally {
      setPendingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const handleClearList = async (listName) => {
    await clearList(listName, activeTaskList, setTasks, setActiveTask, notifyTaskError);
  };

  const handleDeleteList = async (listName) => {
    await deleteList(listName, activeTaskList, setActiveTaskList, taskLists, setTaskLists, notifyTaskError);
  };

  useEffect(() => {
    if (activeTaskList) {
      document.title = `${activeTaskList} Tasks | Helix`;
    } else {
      document.title = "Tasks | Helix";
    }
  }, [activeTaskList]);

  return (
    <div className="h-full flex-1 overflow-y-auto p-4">
      <div className="flex h-full flex-col gap-2 overflow-hidden rounded-2xl border border-(--border-color) bg-(--bg-main) p-4 shadow-md">
        <div className={mobileShowDesc ? "hidden md:block" : "block"}>
          <TaskListBar
            tasklists={taskLists}
            active={activeTaskList}
            setActive={setActiveTaskList}
            onAddListClick={() => setIsListModalOpen(true)}
            onClearList={handleClearList}
            onDeleteList={handleDeleteList}
          />
        </div>
        <div className="flex min-h-0 w-full flex-1">
          {activeTaskList === "Quick Tasks" ? (
            <QuickTask />
          ) : (
            <>
              <TaskBar
                tasks={tasks}
                loading={tasksLoading}
                error={tasksError}
                onRetry={() => loadTasksForList(activeTaskList)}
                pendingTaskIds={pendingTaskIds}
                activeTask={activeTask}
                onSelectTask={(task) => {
                  setActiveTask(task);
                  setMobileShowDesc(true);
                }}
                onAddTaskClick={() => {
                  setTaskToEdit(null);
                  setIsTaskModalOpen(true);
                }}
                onToggleTask={handleToggleTask}
                onEditTask={(task) => {
                  setTaskToEdit(task);
                  setIsTaskModalOpen(true);
                }}
                onDeleteTask={handleDeleteTask}
                className={mobileShowDesc ? "hidden md:flex" : "flex"}
              />
              <TaskDesc 
                task={activeTask} 
                pendingSubtaskIds={pendingSubtaskIds}
                onToggleSubtask={handleToggleSubtask} 
                onBack={() => setMobileShowDesc(false)}
                onEdit={(task) => {
                  setTaskToEdit(task);
                  setIsTaskModalOpen(true);
                }}
                onDelete={handleDeleteTask}
                className={mobileShowDesc ? "flex" : "hidden md:flex"}
              />
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <AddTaskListModal
        isOpen={isListModalOpen}
        onClose={() => setIsListModalOpen(false)}
        onListAdded={handleAddTaskList}
        existingLists={taskLists}
      />
      <AddTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskToEdit(null);
        }}
        taskList={activeTaskList}
        onTaskAdded={handleTaskSaved}
        taskToEdit={taskToEdit}
      />
    </div>
  );
}