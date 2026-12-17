"use client";

import { useState, useEffect } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CircularProgress from "@mui/material/CircularProgress";
import { useDialogA11y } from "@/hooks/useDialogA11y";

export default function AddTaskModal({ isOpen, onClose, taskList, onTaskAdded, taskToEdit }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [deadline, setDeadline] = useState("");
  const [duration, setDuration] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [cooldownTime, setCooldownTime] = useState(0);
  const [aiTags, setAiTags] = useState([]);
  const [aiSubtasks, setAiSubtasks] = useState([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [newSubtaskInput, setNewSubtaskInput] = useState("");
  const [error, setError] = useState("");

  const dialogRef = useDialogA11y({
    isOpen,
    onClose: () => {
      if (!loading && !aiLoading) onClose();
    },
  });

  // Sync client-side AI request cooldown
  useEffect(() => {
    if (isOpen) {
      const lastRequest = localStorage.getItem("helix_task_ai_cooldown");
      if (lastRequest) {
        const elapsed = Date.now() - parseInt(lastRequest, 10);
        const remaining = Math.ceil((2 * 60 * 1000 - elapsed) / 1000);
        if (remaining > 0) {
          setCooldownTime(remaining);
        }
      }
    }
  }, [isOpen]);

  // Cooldown timer count down
  useEffect(() => {
    if (cooldownTime <= 0) return;
    const timer = setInterval(() => {
      setCooldownTime((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownTime]);

  // Sync state with edit mode or defaults
  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title || "");
      setDescription(taskToEdit.description || "");
      setPriority(taskToEdit.priority || "Medium");
      setDuration(taskToEdit.duration || "");

      if (taskToEdit.deadline && taskToEdit.deadline !== "No deadline") {
        try {
          const d = new Date(taskToEdit.deadline);
          if (!isNaN(d.getTime())) {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            const hours = String(d.getHours()).padStart(2, "0");
            const minutes = String(d.getMinutes()).padStart(2, "0");
            setDeadline(`${year}-${month}-${day}T${hours}:${minutes}`);
          } else {
            setDeadline("");
          }
        } catch {
          setDeadline("");
        }
      } else {
        setDeadline("");
      }

      setAiTags((taskToEdit.tags || []).map((t) => (typeof t === "string" ? t : t.name)).filter(Boolean));
      setAiSubtasks((taskToEdit.subtasks || []).map((s) => (typeof s === "string" ? s : s.title)).filter(Boolean));
    } else {
      setTitle("");
      setDescription("");
      setPriority("Medium");
      setDeadline("");
      setDuration("");
      setAiTags([]);
      setAiSubtasks([]);
    }
    setNewTagInput("");
    setNewSubtaskInput("");
    setError("");
  }, [taskToEdit, isOpen]);

  if (!isOpen) return null;

  const handleCreateWithAI = async () => {
    if (!title.trim()) return;
    setError("");
    setAiLoading(true);

    try {
      const res = await fetch("/api/tasks/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate AI metadata");
      }

      const { metadata } = data;
      if (metadata) {
        if (metadata.description) setDescription(metadata.description);
        if (metadata.priority) setPriority(metadata.priority);
        if (metadata.duration) setDuration(metadata.duration);
        if (metadata.tags) setAiTags(metadata.tags);
        if (metadata.subtasks) setAiSubtasks(metadata.subtasks);
      }

      localStorage.setItem("helix_task_ai_cooldown", Date.now().toString());
      setCooldownTime(120);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Task title is required");
      return;
    }
    setError("");
    setLoading(true);

    try {
      const url = "/api/tasks";
      const method = taskToEdit ? "PATCH" : "POST";
      const body = {
        title: title.trim(),
        description: description.trim(),
        priority,
        deadline: deadline || "No deadline",
        duration: duration.trim() || "0 hrs",
      };

      if (taskToEdit) {
        body.id = taskToEdit.id;
      } else {
        body.taskList = taskList;
        body.tags = aiTags;
        body.subtasks = aiSubtasks;
      }

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to ${taskToEdit ? "save" : "create"} task`);
      }

      if (!taskToEdit) {
        setTitle("");
        setDescription("");
        setPriority("Medium");
        setDeadline("");
        setDuration("");
        setAiTags([]);
        setAiSubtasks([]);
      }

      if (onTaskAdded) {
        onTaskAdded(data.task);
      }
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    if (!aiTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setAiTags((prev) => [...prev, clean]);
    }
    setNewTagInput("");
  };

  const handleAddSubtask = () => {
    const clean = newSubtaskInput.trim();
    if (!clean) return;
    setAiSubtasks((prev) => [...prev, clean]);
    setNewSubtaskInput("");
  };

  const handleSafeClose = () => {
    if (loading || aiLoading) return;
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={handleSafeClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-task-dialog-title"
        tabIndex={-1}
        className="relative w-[90%] max-w-lg rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
          <h2 id="add-task-dialog-title" className="text-xl font-bold text-[var(--text-primary)]">
            {taskToEdit ? "Edit Task" : `New Task (${taskList})`}
          </h2>
          <button
            type="button"
            onClick={handleSafeClose}
            disabled={loading || aiLoading}
            aria-label="Close modal"
            className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <CloseRoundedIcon fontSize="small" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 max-h-[70vh] overflow-y-auto pr-1 helix-scroll">
          {error && <p className="text-sm text-red-500 bg-red-500/10 p-3 rounded-xl border border-red-500/20">{error}</p>}
          
          {/* Title - MANDATORY */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="task-modal-title" className="text-sm font-semibold text-[var(--text-primary)]">
                Task Title <span className="text-red-500">*</span>
              </label>
              
              {!taskToEdit && (
                <button
                  type="button"
                  onClick={handleCreateWithAI}
                  disabled={aiLoading || cooldownTime > 0 || !title.trim()}
                  className="rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 hover:bg-[var(--accent)]/25 px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                >
                  {aiLoading ? (
                    <>
                      <CircularProgress size={12} color="inherit" />
                      <span>AI Analyzing...</span>
                    </>
                  ) : cooldownTime > 0 ? (
                    <span>AI Cooldown ({cooldownTime}s)</span>
                  ) : (
                    <span>✨ Auto-fill with AI</span>
                  )}
                </button>
              )}
            </div>
            
            <input
              id="task-modal-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Build API integration"
              required
              disabled={aiLoading}
              className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] disabled:opacity-50"
            />
          </div>

          {/* Description - OPTIONAL */}
          <div>
            <label htmlFor="task-modal-desc" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              Description <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional)</span>
            </label>
            <textarea
              id="task-modal-desc"
              value={aiLoading ? "AI is generating description..." : description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the task details..."
              rows={3}
              disabled={aiLoading}
              className={`w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] resize-none ${
                aiLoading ? "animate-pulse opacity-50 select-none" : ""
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Priority - OPTIONAL */}
            <div>
              <label htmlFor="task-modal-priority" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                Priority <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional)</span>
              </label>
              <select
                id="task-modal-priority"
                value={aiLoading ? "" : priority}
                onChange={(e) => setPriority(e.target.value)}
                disabled={aiLoading}
                className={`w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] cursor-pointer ${
                  aiLoading ? "animate-pulse opacity-50 select-none" : ""
                }`}
              >
                {aiLoading ? (
                  <option value="">Analyzing priority...</option>
                ) : (
                  <>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </>
                )}
              </select>
            </div>

            {/* Duration - OPTIONAL */}
            <div>
              <label htmlFor="task-modal-duration" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                Estimated Duration <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional)</span>
              </label>
              <input
                id="task-modal-duration"
                type="text"
                value={aiLoading ? "Estimating duration..." : duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 2 hrs"
                disabled={aiLoading}
                className={`w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] ${
                  aiLoading ? "animate-pulse opacity-50 select-none" : ""
                }`}
              />
            </div>
          </div>

          {/* Deadline - OPTIONAL */}
          <div>
            <label htmlFor="task-modal-deadline" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              Deadline <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional)</span>
            </label>
            <input
              id="task-modal-deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={aiLoading}
              className={`w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] ${
                aiLoading ? "opacity-50 select-none" : ""
              }`}
            />
          </div>

          {/* Tags & Subtasks Preview / Editor (on task creation) */}
          {!taskToEdit && (
            <>
              <div>
                <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                  Tags <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional, AI-generated or manual)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Add a tag..."
                    disabled={aiLoading}
                    className="flex-1 rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    disabled={aiLoading || !newTagInput.trim()}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {aiTags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {aiTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)]/15 px-2.5 py-1 text-xs font-medium text-[var(--accent)]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setAiTags((prev) => prev.filter((t) => t !== tag))}
                          aria-label={`Remove tag ${tag}`}
                          className="hover:text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                  Subtasks <span className="text-xs font-normal text-[var(--text-secondary)]">(Optional, AI-generated or manual)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubtaskInput}
                    onChange={(e) => setNewSubtaskInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                    placeholder="Add a subtask..."
                    disabled={aiLoading}
                    className="flex-1 rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)] text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    disabled={aiLoading || !newSubtaskInput.trim()}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {aiSubtasks.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {aiSubtasks.map((sub, idx) => (
                      <li
                        key={`${sub}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      >
                        <span className="truncate">{sub}</span>
                        <button
                          type="button"
                          onClick={() => setAiSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove subtask ${sub}`}
                          className="text-[var(--text-secondary)] hover:text-red-500 cursor-pointer shrink-0"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          <div className="flex gap-3 border-t border-[var(--border-color)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading || aiLoading}
              className="flex-1 rounded-2xl border border-[var(--border-color)] py-3 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || aiLoading}
              className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <CircularProgress size={18} color="inherit" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{taskToEdit ? "Save Changes" : "Save Task"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
