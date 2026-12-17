"use client";

import { useState } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { useDialogA11y } from "@/hooks/useDialogA11y";

export default function AddTaskListModal({ isOpen, onClose, onListAdded, existingLists = [] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const handleClose = () => {
    setName("");
    setError("");
    onClose();
  };

  const dialogRef = useDialogA11y({ isOpen, onClose: handleClose });

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("List name is required");
      return;
    }

    const isDuplicate = existingLists.some(
      (list) => typeof list === "string" && list.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      setError(`A list named "${trimmedName}" already exists`);
      return;
    }

    setError("");

    if (onListAdded) {
      onListAdded(trimmedName);
    }
    setName("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={handleClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-tasklist-dialog-title"
        tabIndex={-1}
        className="relative w-[90%] max-w-md rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 outline-none"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
          <h2 id="add-tasklist-dialog-title" className="text-xl font-bold text-[var(--text-primary)]">New Task List</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseRoundedIcon fontSize="small" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div>
            <label htmlFor="new-tasklist-name" className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
              List Name
            </label>
            <input
              id="new-tasklist-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              placeholder="e.g. Personal, Work, Shopping"
              required
              autoFocus
              className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
            />
          </div>
          <div className="flex gap-3 border-t border-[var(--border-color)] pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 rounded-2xl border border-[var(--border-color)] py-3 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-2xl bg-[var(--accent)] py-3 text-sm font-semibold text-white transition hover:opacity-90 active:scale-95"
            >
              Create List
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
