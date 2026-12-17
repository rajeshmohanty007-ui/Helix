"use client";

import { useState } from "react";
import PlaylistAddRoundedIcon from "@mui/icons-material/PlaylistAddRounded";
import { Menu, MenuItem, ListItemIcon } from "@mui/material";
import { useTheme } from "@/context/ThemeContext";
import { useDialog } from "@/components/providers/DialogProvider";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ClearAllRoundedIcon from "@mui/icons-material/ClearAllRounded";
import MoreVertRoundedIcon from "@mui/icons-material/MoreVertRounded";

const DEFAULT_LISTS = ["Quick Tasks", "Daily", "College", "Freelance"];

const TaskListBar = ({
  tasklists,
  active,
  setActive,
  onAddListClick,
  onClearList,
  onDeleteList,
}) => {
  const { dark } = useTheme();
  const { showConfirm } = useDialog();
  const [menuState, setMenuState] = useState(null);

  const handleContextMenu = (event, listName) => {
    if (listName === "Quick Tasks") return; // Refrain Quick Tasks
    event.preventDefault();
    setMenuState(
      menuState === null
        ? {
          mouseX: event.clientX - 2,
          mouseY: event.clientY - 4,
          listName,
        }
        : null
    );
  };

  const handleOpenButtonMenu = (event, listName) => {
    setMenuState({
      anchorEl: event.currentTarget,
      listName,
    });
  };

  const handleClose = () => {
    setMenuState(null);
  };

  const handleClear = async () => {
    const targetList = menuState?.listName;
    handleClose();
    if (!targetList || !onClearList) return;

    const confirmed = await showConfirm(
      `Are you sure you want to clear all tasks in "${targetList}"?`,
      "Clear Task List",
      "danger",
      "Clear All"
    );
    if (confirmed) {
      onClearList(targetList);
    }
  };

  const handleDelete = async () => {
    const targetList = menuState?.listName;
    handleClose();
    if (!targetList || !onDeleteList || DEFAULT_LISTS.includes(targetList)) return;

    const confirmed = await showConfirm(
      `Are you sure you want to permanently delete the "${targetList}" list and all its tasks?`,
      "Delete Task List",
      "danger",
      "Delete"
    );
    if (confirmed) {
      onDeleteList(targetList);
    }
  };

  return (
    <div className="helix-scroll flex items-center gap-2 overflow-x-auto overflow-y-hidden border-b border-b-(--border-color) p-2">
      {tasklists.map((TL) => {
        const isSelected = active === TL;
        const hasActions = TL !== "Quick Tasks";
        return (
          <div
            key={TL}
            onContextMenu={(e) => handleContextMenu(e, TL)}
            className={`flex items-center rounded-2xl border border-(--border-color) shadow-md transition shrink-0 ${
              isSelected
                ? "bg-[var(--accent)] text-white"
                : "bg-(--bg-card) hover:bg-[var(--accent)]/25 text-(--text-primary)"
            }`}
          >
            <button
              type="button"
              onClick={() => setActive(TL)}
              className={`py-2 text-sm font-medium cursor-pointer select-none ${
                hasActions ? "pl-4 pr-1.5" : "px-4"
              }`}
            >
              {TL}
            </button>
            {hasActions && (
              <button
                type="button"
                onClick={(e) => handleOpenButtonMenu(e, TL)}
                aria-label={`Options for ${TL} task list`}
                title={`Options for ${TL}`}
                className={`mr-1.5 rounded-xl p-1 transition cursor-pointer ${
                  isSelected
                    ? "text-white/85 hover:bg-white/15 hover:text-white"
                    : "text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary)"
                }`}
              >
                <MoreVertRoundedIcon sx={{ fontSize: 16 }} />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={onAddListClick}
        className="flex items-center gap-1 rounded-2xl border border-(--border-color) bg-(--bg-card) px-4 py-2 shadow-md hover:bg-[var(--bg-hover)] active:scale-98 transition cursor-pointer shrink-0"
      >
        <PlaylistAddRoundedIcon /> <span className="text-nowrap">Add New</span>
      </button>

      {/* Task List Actions Menu */}
      <Menu
        open={menuState !== null}
        onClose={handleClose}
        anchorReference={menuState?.anchorEl ? "anchorEl" : "anchorPosition"}
        anchorEl={menuState?.anchorEl || undefined}
        anchorPosition={
          menuState && !menuState.anchorEl
            ? { top: menuState.mouseY, left: menuState.mouseX }
            : undefined
        }
        slotProps={{
          paper: {
            sx: {
              backgroundColor: dark ? "rgb(17,24,39)" : "rgb(255,255,255)",
              color: dark ? "rgb(249,250,251)" : "rgb(17,24,39)",
              border: dark
                ? "1px solid rgb(55,65,81)"
                : "1px solid rgb(229,231,235)",
              borderRadius: "1rem",
              padding: "0.25rem",
            },
          },
        }}
      >
        <MenuItem onClick={handleClear} sx={{ fontSize: "0.875rem", borderRadius: "0.5rem" }}>
          <ListItemIcon>
            <ClearAllRoundedIcon fontSize="small" sx={{ color: dark ? "rgb(249,250,251)" : "rgb(17,24,39)" }} />
          </ListItemIcon>
          Clear tasks
        </MenuItem>
        {!DEFAULT_LISTS.includes(menuState?.listName) && (
          <MenuItem onClick={handleDelete} sx={{ color: "#ef4444", fontSize: "0.875rem", borderRadius: "0.5rem" }}>
            <ListItemIcon>
              <DeleteOutlineRoundedIcon fontSize="small" sx={{ color: "#ef4444" }} />
            </ListItemIcon>
            Delete list
          </MenuItem>
        )}
      </Menu>
    </div>
  );
};

export default TaskListBar;