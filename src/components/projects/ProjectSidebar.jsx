"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Add,
  Search,
  Close,
  KeyboardDoubleArrowLeft,
  KeyboardDoubleArrowRight,
  SettingsRounded,
} from "@mui/icons-material";

export default function ProjectSidebar({
  collapsed,
  setCollapsed,
  activeProj,
  setActiveProj,
  projects = [],
  onAddProjectClick,
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredProjects = trimmedQuery
    ? projects.filter(
        (project) =>
          project.name?.toLowerCase().includes(trimmedQuery) ||
          project.status?.toLowerCase().includes(trimmedQuery)
      )
    : projects;
  return (
    <aside
      className={`absolute flex flex-col top-0 left-0 z-25 h-full rounded-r-4xl border-r border-(--border-color) bg-(--bg-sidebar) transition-all duration-300 lg:relative lg:translate-x-0 ${
        collapsed ? "-translate-x-full w-72 lg:w-16" : "w-72 translate-x-0"
      } `}
    >
      {/* Collapse Toggle */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand project sidebar" : "Collapse project sidebar"}
        className={`absolute top-1/2 z-26 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-(--border-color) bg-(--bg-card) shadow-lg transition hover:scale-105 cursor-pointer ${
          collapsed ? "-right-8 lg:-right-4" : "-right-4"
        }`}
      >
        {collapsed ? (
          <KeyboardDoubleArrowRight fontSize="small" />
        ) : (
          <KeyboardDoubleArrowLeft fontSize="small" />
        )}
      </button>

      {/* Header */}
      <div className="flex items-center justify-between p-2">
        {!collapsed && <h2 className="text-lg font-semibold">Projects</h2>}

        <button
          type="button"
          onClick={onAddProjectClick}
          aria-label="Create New Project"
          className="rounded-lg p-2 hover:bg-(--bg-hover) cursor-pointer"
          title="Create New Project"
        >
          <Add />
        </button>
      </div>

      {/* Search */}
      {!collapsed && (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 rounded-lg bg-(--bg-main) px-3 py-2 border border-transparent focus-within:border-(--accent) transition">
            <Search fontSize="small" className="text-(--text-secondary)" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="w-full bg-transparent text-sm outline-none text-(--text-primary)"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear project search"
                className="text-(--text-secondary) hover:text-(--text-primary) cursor-pointer"
              >
                <Close fontSize="small" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Project List */}
      <div className="flex flex-col flex-1 items-center gap-2 overflow-x-hidden overflow-y-auto px-2 helix-scroll">
        {filteredProjects.length === 0 ? (
          !collapsed && (
            <p className="py-6 text-center text-xs text-(--text-secondary)">
              {projects.length === 0 ? "No projects yet." : "No matching projects."}
            </p>
          )
        ) : (
          filteredProjects.map((project) => (
          <div
            key={project.id}
            className={`group relative flex w-full items-center justify-between gap-2 px-3 py-3 rounded-xl transition select-none ${
              !collapsed && activeProj?.id === project.id
                ? "bg-(--accent) text-white shadow-md"
                : "hover:bg-(--bg-hover) text-(--text-primary)"
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveProj(project)}
              aria-label={`Select project ${project.name}`}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent) rounded-lg"
            >
              {collapsed && activeProj?.id === project.id && (
                <span className="absolute top-0 left-0 h-full w-0.5 bg-(--accent)" />
              )}
              {/* Status Dot */}
              <span
                className={`h-4 w-4 rounded-full shrink-0 ${
                  project.status === "active"
                    ? "bg-green-500"
                    : project.status === "completed"
                    ? "bg-blue-500"
                    : "bg-yellow-500"
                } `}
              />

              {!collapsed && (
                <div className="flex flex-col min-w-0">
                  <span className="font-medium truncate">{project.name}</span>
                  <span className="text-xs opacity-60">{project.status}</span>
                </div>
              )}
            </button>

            {!collapsed && (
              <button
                type="button"
                onClick={() => router.push(`/projects/${project.id}/settings`)}
                aria-label={`Settings for ${project.name}`}
                className={`rounded-lg p-1.5 transition opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100 no-hover-visible cursor-pointer flex items-center justify-center shrink-0 ${
                  activeProj?.id === project.id
                    ? "text-white/80 hover:text-white hover:bg-white/10"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                }`}
                title="Project Settings"
              >
                <SettingsRounded fontSize="small" />
              </button>
            )}
          </div>
          ))
        )}
      </div>
    </aside>
  );
}
