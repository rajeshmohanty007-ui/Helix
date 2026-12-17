"use client";

import { useState, useEffect, use } from "react";
import { useDialog } from "@/components/providers/DialogProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import LoadingScreen from "@/components/ui/LoadingScreen";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import DeleteForeverRoundedIcon from "@mui/icons-material/DeleteForeverRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import PersonRemoveRoundedIcon from "@mui/icons-material/PersonRemoveRounded";
import PersonAddRoundedIcon from "@mui/icons-material/PersonAddRounded";
import CircularProgress from "@mui/material/CircularProgress";

// Debounce Hook helper
function useDebounce(value, delay) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  return debouncedValue;
}

export default function ProjectSettingsPage({ params }) {
  const resolvedParams = use(params);
  const projectId = resolvedParams.id;

  const { data: session, status } = useSession();
  const router = useRouter();
  const { showConfirm, showPrompt } = useDialog();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Form States
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [projectStatus, setProjectStatus] = useState("active");

  // Member States
  const [memberInput, setMemberInput] = useState("");
  const [selectedAddRole, setSelectedAddRole] = useState("member");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [memberError, setMemberError] = useState("");
  const [memberLoading, setMemberLoading] = useState(false);

  const debouncedSearch = useDebounce(memberInput, 300);

  useEffect(() => {
    const query = debouncedSearch.trim();
    if (!query || query.length < 2) {
      return;
    }

    const controller = new AbortController();

    async function fetchSuggestions() {
      try {
        const res = await fetch(`/api/users?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const matchedUsers = await res.json();
        if (res.ok && Array.isArray(matchedUsers)) {
          const filtered = matchedUsers.filter(
            (u) => !project?.members?.some((m) => m.id === u.id)
          );
          setSuggestions(filtered);
          setHighlightedIndex(filtered.length > 0 ? 0 : -1);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          console.warn("Failed suggestions fetch:", err);
        }
      }
    }

    fetchSuggestions();
    return () => controller.abort();
  }, [debouncedSearch, project?.members]);

  const visibleSuggestions = memberInput.trim().length >= 2 ? suggestions : [];

  // Tabs and Responsive States
  const [activeTab, setActiveTab] = useState("general"); // "general" or "members"
  const [mobileShowActions, setMobileShowActions] = useState(false);

  // Role permissions
  const isCreator = project?.creatorId === session?.user?.id;
  const isAdmin = isCreator || project?.admins?.some((u) => u.id === session?.user?.id);
  const isManager = project?.managers?.some((u) => u.id === session?.user?.id);
  const canManageRoles = isAdmin || isManager;

  // Redirect if unauthenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const fetchProject = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed to load project settings.");

      setProject(data);
      setName(data.name || "");
      setDescription(data.description || "");
      setProjectStatus(data.status || "active");
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Project details
  useEffect(() => {
    if (status !== "authenticated" || !projectId) return;
    fetchProject();
  }, [status, projectId]);

  // Handle Clipboard Copy
  const handleCopyId = async () => {
    if (!project?.id) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(project.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Failed to copy project ID to clipboard", "error");
    }
  };

  // Handle General Settings Update
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Project name cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          status: projectStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings.");

      setProject(data);
      showToast("Project settings saved successfully", "success");
    } catch (err) {
      setError(err.message);
      showToast(err.message || "Failed to save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  // Handle Add Member
  const handleAddMember = async (e) => {
    e.preventDefault();
    const cleanUsername = memberInput.trim();
    if (!cleanUsername) return;

    setMemberLoading(true);
    setMemberError("");

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addMemberUsername: cleanUsername, addMemberRole: selectedAddRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add member.");

      setProject(data);
      setMemberInput("");
      setSelectedAddRole("member");
      setSuggestions([]);
      showToast(`Added @${cleanUsername} to project`, "success");
    } catch (err) {
      setMemberError(err.message);
    } finally {
      setMemberLoading(false);
    }
  };

  // Handle Remove Member
  const handleRemoveMember = async (userIdToRemove) => {
    const confirmed = await showConfirm(
      "Are you sure you want to remove this member from the project?",
      "Remove Member",
      "danger",
      "Remove"
    );
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeMemberUserId: userIdToRemove }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove member.");

      setProject(data);
      showToast("Member removed successfully", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Handle Change Member Role
  const handleChangeRole = async (memberId, newRole) => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changeMemberRoleUserId: memberId, newRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update member role.");

      setProject(data);
      showToast("Role updated successfully", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  // Handle Delete Project
  const handleDeleteProject = async () => {
    const confirmation = await showPrompt(
      `WARNING: This will permanently delete the project and all associated channels, updates, and objectives.`,
      project?.name,
      "Delete Project Permanently?"
    );

    if (!confirmation) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete project.");

      showToast("Project deleted successfully", "success");
      router.push("/projects");
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  useEffect(() => {
    if (project?.name) {
      document.title = `${project.name} - Settings | Helix`;
    } else {
      document.title = "Project Settings | Helix";
    }
  }, [project?.name]);

  if (loading || status === "loading") {
    return <LoadingScreen fullScreen={true} />;
  }

  if (loadError || !project) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center gap-4 bg-(--bg-main) p-6 text-center">
        <div className="max-w-md rounded-2xl border border-red-500/20 bg-red-500/5 p-6 space-y-4">
          <h2 className="text-lg font-bold text-red-500">Unable to load project settings</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {loadError || "Project not found or you do not have access."}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={fetchProject}
              className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => router.push("/projects")}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Back to Projects
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sidebar link items
  const sidebarItems = [
    { id: "general", label: "General Settings", icon: SettingsRoundedIcon },
    { id: "members", label: "Members", icon: PersonRoundedIcon },
  ];

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-(--bg-main) p-4">
      {/* Top Header Row */}
      <div className="mb-4 flex items-center justify-between border-b border-[var(--border-color)] pb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/projects")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition cursor-pointer"
            title="Back to Projects"
          >
            <ArrowBackRoundedIcon />
          </button>
          <div className="flex flex-col">
            <h2 className="text-xl font-bold text-[var(--text-primary)]">
              {project?.name}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">Project settings and configuration</p>
          </div>
        </div>
      </div>

      {/* Settings Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-md">
        {/* Desktop Sidebar & Mobile tab select (Page 1) */}
        <div
          className={`h-full w-full flex-col border-r border-[var(--border-color)] bg-[var(--bg-sidebar)] md:flex md:w-[30%] shrink-0 ${mobileShowActions ? "hidden" : "flex"
            }`}
        >
          <div className="p-4 border-b border-[var(--border-color)]">
            <h2 className="text-sm font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
              Settings Category
            </h2>
          </div>
          <div className="flex-1 space-y-1 p-2 overflow-y-auto">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileShowActions(true);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition text-sm font-medium cursor-pointer ${isSelected
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    }`}
                >
                  <Icon fontSize="small" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Content Panel (Page 2 on Mobile) */}
        <div
          className={`h-full flex-1 flex-col overflow-y-auto p-6 md:flex ${mobileShowActions ? "flex" : "hidden"
            }`}
        >
          {/* Mobile Back-to-Categories Navigation */}
          <div className="mb-4 flex items-center md:hidden">
            <button
              onClick={() => setMobileShowActions(false)}
              className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)] cursor-pointer"
            >
              <ArrowBackRoundedIcon fontSize="small" />
              Back to categories
            </button>
          </div>

          {/* TAB 1: General Settings */}
          {activeTab === "general" && (
            <div className="space-y-6 max-w-xl">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">General Settings</h3>
                <p className="text-xs text-[var(--text-secondary)]">Update project basic info, status and metadata</p>
              </div>

              {error && (
                <p className="text-sm text-red-500 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
                  {error}
                </p>
              )}

              {!canManageRoles && (
                <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-main)] p-3 rounded-xl border border-[var(--border-color)]">
                  Only project administrators and managers can edit general settings.
                </p>
              )}

              <form onSubmit={handleSaveSettings} className="space-y-4">
                {/* Name */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                    Project Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!canManageRoles}
                    required
                    className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={!canManageRoles}
                    rows={4}
                    className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] resize-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                {/* Status Toggle */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                    Project Status
                  </label>
                  <div className="flex gap-2">
                    {["active", "paused", "completed"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={!canManageRoles}
                        onClick={() => setProjectStatus(st)}
                        className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold transition text-center capitalize cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${projectStatus === st
                          ? st === "active"
                            ? "border-green-500 bg-green-500/10 text-green-500 font-bold"
                            : st === "paused"
                              ? "border-yellow-500 bg-yellow-500/10 text-yellow-500 font-bold"
                              : "border-blue-500 bg-blue-500/10 text-blue-500 font-bold"
                          : "border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Copy Project ID */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[var(--text-primary)]">
                    Project ID
                  </label>
                  <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2">
                    <span className="flex-1 px-2 font-mono text-xs text-[var(--text-secondary)] select-all truncate">
                      {project?.id}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)]/10 px-4 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20 transition cursor-pointer active:scale-95 shrink-0"
                    >
                      {copied ? (
                        <>
                          <CheckRoundedIcon sx={{ fontSize: 14 }} />
                          Copied
                        </>
                      ) : (
                        <>
                          <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit button */}
                {canManageRoles && (
                  <div className="pt-4 border-t border-[var(--border-color)]">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? (
                        <>
                          <CircularProgress size={18} color="inherit" />
                          Saving...
                        </>
                      ) : (
                        "Save General Settings"
                      )}
                    </button>
                  </div>
                )}
              </form>

              {/* Danger Zone (Creator only) */}
              {isCreator && (
                <div className="pt-6 border-t border-[var(--border-color)]">
                  <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
                    <h4 className="text-sm font-bold text-red-500 uppercase tracking-wide">Danger Zone</h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Once you delete a project, there is no going back. All related messages, updates, and metrics will be purged.
                    </p>
                    <button
                      type="button"
                      onClick={handleDeleteProject}
                      className="flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-600 transition active:scale-95 cursor-pointer"
                    >
                      <DeleteForeverRoundedIcon fontSize="small" />
                      Delete Project
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Members Settings */}
          {activeTab === "members" && (
            <div className="space-y-6 max-w-xl">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)]">Project Members</h3>
                <p className="text-xs text-[var(--text-secondary)]">Manage collaborators and add people to this project workspace</p>
              </div>

              {/* Member Add Form */}
              {canManageRoles && (
                <form onSubmit={handleAddMember} className="space-y-3">
                  <label className="block text-sm font-semibold text-[var(--text-primary)]">
                    Add Member
                  </label>
                  {memberError && (
                    <p className="text-xs text-red-500 bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                      {memberError}
                    </p>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row relative">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={memberInput}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setMemberInput(nextVal);
                          if (nextVal.trim().length < 2) {
                            setSuggestions([]);
                          }
                          setShowSuggestions(true);
                          setHighlightedIndex(-1);
                          if (memberError) setMemberError("");
                        }}
                        onKeyDown={(e) => {
                          if (!showSuggestions || visibleSuggestions.length === 0) return;
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setHighlightedIndex((prev) => (prev + 1) % visibleSuggestions.length);
                          } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setHighlightedIndex((prev) => (prev <= 0 ? visibleSuggestions.length - 1 : prev - 1));
                          } else if (e.key === "Enter" && highlightedIndex >= 0 && visibleSuggestions[highlightedIndex]) {
                            e.preventDefault();
                            setMemberInput(visibleSuggestions[highlightedIndex].username);
                            setSuggestions([]);
                            setShowSuggestions(false);
                            setHighlightedIndex(-1);
                          } else if (e.key === "Escape") {
                            setShowSuggestions(false);
                            setHighlightedIndex(-1);
                          }
                        }}
                        placeholder="Enter user's username"
                        className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
                      />
                      {showSuggestions && visibleSuggestions.length > 0 && (
                        <div className="absolute left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-1 shadow-lg helix-scroll">
                          {visibleSuggestions.map((u, idx) => (
                            <button
                              key={u.id}
                              type="button"
                              onMouseEnter={() => setHighlightedIndex(idx)}
                              onMouseDown={() => {
                                setMemberInput(u.username);
                                setSuggestions([]);
                                setShowSuggestions(false);
                                setHighlightedIndex(-1);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold text-[var(--text-primary)] cursor-pointer ${
                                idx === highlightedIndex ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-hover)]"
                              }`}
                            >
                              <span>{u.username}</span>
                              <span className="text-[10px] text-[var(--text-secondary)]">{u.email}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <select
                      value={selectedAddRole}
                      onChange={(e) => setSelectedAddRole(e.target.value)}
                      className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] cursor-pointer"
                    >
                      <option value="member">Member</option>
                      <option value="manager">Manager</option>
                      {isAdmin && <option value="admin">Admin</option>}
                    </select>
                    <button
                      type="submit"
                      disabled={memberLoading}
                      className="flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] px-5 py-3 hover:opacity-90 text-white font-semibold transition active:scale-95 text-sm cursor-pointer disabled:opacity-50"
                    >
                      {memberLoading ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <>
                          <PersonAddRoundedIcon fontSize="small" />
                          Add
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Current Members List */}
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Current Collaborators ({project?.members?.length || 0})
                </h4>
                <div className="divide-y divide-[var(--border-color)] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-2">
                  {project?.members?.map((m) => {
                    const isSelf = m.id === session?.user?.id;
                    const isCreatorMember = m.id === project?.creatorId;
                    const isTargetAdmin = project?.admins?.some((u) => u.id === m.id);
                    const isTargetManager = project?.managers?.some((u) => u.id === m.id);
                    const currentRole = isCreatorMember ? "creator" : isTargetAdmin ? "admin" : isTargetManager ? "manager" : "member";

                    const canEditThisTargetRole =
                      !isCreatorMember &&
                      (isAdmin ? true : (isManager && currentRole === "member"));

                    return (
                      <div key={m.id} className="flex items-center justify-between p-3 first:pt-2 last:pb-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={`https://api.dicebear.com/7.x/initials/svg?seed=${m.username}`}
                            alt={m.username}
                            className="h-8 w-8 rounded-full bg-[var(--bg-hover)]"
                          />
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {m.username}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] text-[var(--accent)] font-medium">You</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {/* Role Indicator / Dropdown */}
                          {canManageRoles ? (
                            <select
                              value={currentRole}
                              disabled={!canEditThisTargetRole}
                              onChange={(e) => handleChangeRole(m.id, e.target.value)}
                              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <option value="creator" disabled>Creator / Admin</option>
                              <option value="admin" disabled={isManager}>Admin</option>
                              <option value="manager">Manager</option>
                              <option value="member">Member</option>
                            </select>
                          ) : (
                            <span className="text-xs font-bold text-[var(--text-secondary)] border border-[var(--border-color)] px-2 py-0.5 rounded-lg bg-[var(--bg-card)] capitalize">
                              {currentRole === "creator" ? "Creator / Admin" : currentRole}
                            </span>
                          )}

                          {/* Disconnect/Remove Action */}
                          {!isSelf && !isCreatorMember && (isAdmin || (isManager && currentRole === "member")) && (
                            <button
                              onClick={() => handleRemoveMember(m.id)}
                              className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                              title={`Remove ${m.username}`}
                            >
                              <PersonRemoveRoundedIcon fontSize="small" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
