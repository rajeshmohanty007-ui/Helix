import { useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import { useDialog } from "@/components/providers/DialogProvider";
import { useToast } from "@/components/providers/ToastProvider";
import {
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import EditIcon from "@mui/icons-material/Edit";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ShareIcon from "@mui/icons-material/Share";

const TaskCard = ({
  task,
  selected,
  isPending = false,
  onSelectTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const { dark } = useTheme();
  const { showConfirm } = useDialog();
  const { showToast } = useToast();
  const open = Boolean(anchorEl);

  const handleMenuOpen = (event) => {
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEdit = () => {
    handleMenuClose();
    if (onEditTask) onEditTask(task);
  };

  const handleShare = async () => {
    handleMenuClose();
    const summaryLines = [
      `Task: ${task.title}`,
      `Priority: ${task.priority || "Medium"} | Deadline: ${task.deadline || "No deadline"}`,
    ];
    if (task.description) summaryLines.push(task.description);
    const shareText = summaryLines.join("\n");

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: task.title, text: shareText });
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showToast("Task details copied to clipboard", "success");
        return;
      }
      showToast("Sharing is not supported in this browser", "error");
    } catch (err) {
      if (err?.name !== "AbortError") {
        showToast("Failed to share task details", "error");
      }
    }
  };

  const handleDelete = async () => {
    handleMenuClose();
    const confirmed = await showConfirm(
      "Are you sure you want to delete this task?",
      "Delete Task",
      "danger",
      "Delete"
    );
    if (confirmed && onDeleteTask) {
      onDeleteTask(task.id);
    }
  };
  return (
    <div
      className={`group/task-card w-full rounded-xl border p-3 text-left transition-all ${
        selected
          ? "border-[var(--border-color)] bg-[var(--bg-card)] md:border-[var(--accent)] md:bg-[var(--bg-hover)]"
          : "border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]"
      }`}
    >
      <div className="flex items-start gap-2 justify-between">
        <div className="flex items-start gap-2 flex-1 min-w-0">
          <input
            type="checkbox"
            checked={task.completed}
            disabled={isPending}
            aria-label={`Mark ${task.title} as ${task.completed ? "incomplete" : "complete"}`}
            onChange={(e) => {
              e.stopPropagation();
              onToggleTask && onToggleTask(task.id, !task.completed);
            }}
            className="mt-1 accent-[var(--accent)] cursor-pointer disabled:opacity-50"
          />

          <button
            type="button"
            onClick={() => onSelectTask && onSelectTask(task)}
            className="flex-1 min-w-0 text-left cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <h3
              className={`line-clamp-3 text-sm ${
                task.completed
                  ? "text-[var(--text-secondary)] line-through"
                  : "text-[var(--text-primary)]"
              }`}
            >
              {task.title}
            </h3>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {/* Hover/Focus Delete Button for Completed Tasks */}
          {task.completed && (
            <button
              type="button"
              disabled={isPending}
              onClick={(e) => {
                e.stopPropagation();
                handleDelete();
              }}
              aria-label={`Delete completed task ${task.title}`}
              className="opacity-0 group-hover/task-card:opacity-100 group-focus-within/task-card:opacity-100 focus:opacity-100 transition-opacity p-1 rounded-lg hover:bg-red-500/10 text-red-500 hover:text-red-600 cursor-pointer self-start disabled:opacity-40"
              title="Delete completed task"
            >
              <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
            </button>
          )}

          <span className="md:hidden">
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              aria-label={`More actions for ${task.title}`}
              sx={{
                color: "var(--text-primary)",
              }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </span>
        </div>
      </div>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        slotProps={{
          paper: {
            sx: {
              backgroundColor: dark ? "rgb(17,24,39)" : "rgb(255,255,255)",
              color: dark ? "rgb(249,250,251)" : "rgb(17,24,39)",
              border: dark
                ? "1px solid rgb(55,65,81)"
                : "1px solid rgb(229,231,235)",
            },
          },
        }}
      >
        <MenuItem onClick={handleEdit}>
          <ListItemIcon>
            <EditIcon
              fontSize="small"
              sx={{
                color: dark ? "rgb(249,250,251)" : "rgb(17,24,39)",
              }}
            />
          </ListItemIcon>
          Edit
        </MenuItem>

        <MenuItem onClick={handleShare}>
          <ListItemIcon>
            <ShareIcon
              fontSize="small"
              sx={{
                color: dark ? "rgb(249,250,251)" : "rgb(17,24,39)",
              }}
            />
          </ListItemIcon>
          Share
        </MenuItem>

        <MenuItem onClick={handleDelete} sx={{ color: "#ef4444" }}>
          <ListItemIcon>
            <DeleteOutlineRoundedIcon
              fontSize="small"
              sx={{ color: "#ef4444" }}
            />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>

    </div>
  );
};

export default TaskCard