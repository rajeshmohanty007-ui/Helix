"use client";
import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import Card3 from "@/components/ui/Card3";
import Card4 from "@/components/ui/Card4";
import Chats from "@/components/projects/Chats";
import ObjectivesSec from "@/components/projects/ObjectivesSec";
import UpdatesSec from "@/components/projects/UpdatesSec";
import SeeMore from "@/components/ui/SeeMore";
import MobileNav from "@/components/layouts/MobileNav";
import AddUpdateModal from "@/components/projects/AddUpdateModal";
import AddObjectiveModal from "@/components/projects/AddObjectiveModal";
import AddProjectModal from "@/components/projects/AddProjectModal";

import ProjectSidebar from "@/components/projects/ProjectSidebar";
import CircularProgress from "@mui/material/CircularProgress";

export default function ProjectsPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: session } = useSession();
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [activeProj, setActiveProj] = useState(null);

  const [updates, setUpdates] = useState([]);
  const [updatesLoading, setUpdatesLoading] = useState(false);
  const [updatesError, setUpdatesError] = useState("");
  const [objectives, setObjectives] = useState([]);
  const [objectivesLoading, setObjectivesLoading] = useState(false);
  const [objectivesError, setObjectivesError] = useState("");

  const [updatesLimit, setUpdatesLimit] = useState(5);
  const [objectivesLimit, setObjectivesLimit] = useState(5);

  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isObjectiveModalOpen, setIsObjectiveModalOpen] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);

  const [mobileTab, setMobileTab] = useState("updates");
  const [projColl, setProjColl] = useState(true);
  
  const [leftWidth, setLeftWidth] = useState(33);
  const [middleWidth, setMiddleWidth] = useState(34);

  const fetchProjects = async () => {
    setProjectsLoading(true);
    setProjectsError("");
    try {
      const res = await fetch("/api/projects");
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to load projects.");
      if (Array.isArray(data)) {
        setProjects(data);

        const savedProjId = localStorage.getItem("activeProjId");
        let initialProj = null;
        if (savedProjId) {
          initialProj = data.find((p) => p.id === savedProjId);
        }
        if (!initialProj && data.length > 0) {
          initialProj = data[0];
        }
        setActiveProj(initialProj);
      }
    } catch (err) {
      console.error("Error loading projects:", err);
      setProjectsError(err.message || "Failed to load projects.");
    } finally {
      setProjectsLoading(false);
    }
  };

  // Fetch projects
  useEffect(() => {
    if (!mounted) return;
    fetchProjects();
  }, [mounted]);

  // Sync activeProj selection to localstorage
  useEffect(() => {
    if (activeProj?.id) {
      localStorage.setItem("activeProjId", activeProj.id);
    }
  }, [activeProj]);

  const fetchProjectDetails = async (projId) => {
    if (!projId) return;

    setUpdatesLoading(true);
    setUpdatesError("");
    fetch(`/api/projects/${projId}/updates`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load updates.");
        if (Array.isArray(data)) setUpdates(data);
      })
      .catch((err) => {
        console.error("Error fetching updates:", err);
        setUpdatesError(err.message || "Failed to load updates.");
      })
      .finally(() => setUpdatesLoading(false));

    setObjectivesLoading(true);
    setObjectivesError("");
    fetch(`/api/projects/${projId}/objectives`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load objectives.");
        if (Array.isArray(data)) setObjectives(data);
      })
      .catch((err) => {
        console.error("Error fetching objectives:", err);
        setObjectivesError(err.message || "Failed to load objectives.");
      })
      .finally(() => setObjectivesLoading(false));
  };

  // Load updates & objectives when activeProj changes
  useEffect(() => {
    if (!activeProj?.id) return;

    setUpdatesLimit(5);
    setObjectivesLimit(5);
    fetchProjectDetails(activeProj.id);
  }, [activeProj?.id]);

  const handleUpdateAdded = (newUpdate) => {
    setUpdates((prev) => [newUpdate, ...prev]);
  };

  const handleObjectiveAdded = (newObjective) => {
    setObjectives((prev) => [newObjective, ...prev]);
  };

  const handleObjectiveUpdated = (updatedObj) => {
    setObjectives((prev) =>
      prev.map((obj) => (obj.id === updatedObj.id ? updatedObj : obj))
    );
  };

  const handleProjectAdded = (newProject) => {
    setProjects((prev) => [newProject, ...prev]);
    setActiveProj(newProject);
  };

  const containerRef = useRef(null);

  const startResize = (e, section) => {
    e.preventDefault();

    const move = (event) => {
      const container = containerRef.current;

      const rect = container.getBoundingClientRect();

      const x = event.clientX - rect.left;

      const percent = (x / rect.width) * 100;

      if (section === "left") {
        const maxLeft = 100 - middleWidth - 20;

        setLeftWidth(Math.min(Math.max(percent, 15), maxLeft));
      }

      if (section === "middle") {
        const newMiddle = percent - leftWidth;
        const maxMiddle = 100 - leftWidth - 20;

        setMiddleWidth(Math.min(Math.max(newMiddle, 15), maxMiddle));
      }
    };

    const stop = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", stop);
    };

    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  };

  useEffect(() => {
    document.title = "Projects | Helix";
  }, []);

  const isCreator = activeProj?.creatorId === session?.user?.id || activeProj?.creator?.id === session?.user?.id;
  const isAdmin = isCreator || activeProj?.admins?.some((u) => u.id === session?.user?.id);

  return (
    <div className="relative flex h-full flex-1">
      <ProjectSidebar
        collapsed={projColl}
        setCollapsed={setProjColl}
        activeProj={activeProj}
        setActiveProj={(proj) => {
          setActiveProj(proj);
          if (typeof window !== "undefined" && window.innerWidth < 1024) {
            setProjColl(true);
          }
        }}
        projects={projects}
        onAddProjectClick={() => setIsProjectModalOpen(true)}
      />
      {!projColl && (
        <div
          className="fixed inset-0 z-19 bg-black/40 lg:hidden"
          onClick={() => setProjColl(true)}
        />
      )}
      <div className="flex min-h-0 flex-1 flex-col p-2">
        <div className="flex items-center justify-center gap-3 px-4 py-3 relative">
          <h2 className="text-center text-2xl font-bold text-(--accent) truncate">
            {projectsLoading ? "Loading..." : (activeProj?.name || "Select a Project")}
          </h2>
          {activeProj && (
            <Link
              href={`/projects/${activeProj.id}/settings`}
              title="Project Settings"
              aria-label="Project Settings"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-(--border-color) bg-(--bg-card) text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary) transition"
            >
              <SettingsRoundedIcon fontSize="small" />
            </Link>
          )}
        </div>
        {projectsError && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs text-red-500">
            <span>{projectsError}</span>
            <button
              type="button"
              onClick={fetchProjects}
              className="rounded-lg bg-red-500 px-3 py-1 font-semibold text-white hover:bg-red-600 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        <div
          ref={containerRef}
          className="flex min-h-0 flex-1 rounded-t-2xl border border-(--border-color) backdrop-blur-lg"
        >
          <div className="hidden h-full w-full lg:flex">
            {/* Updates Section */}
            <div
              style={{ width: `${leftWidth}%` }}
              className="flex h-full min-w-0 flex-col"
            >
              <h2 className="sticky top-0 w-full p-2 text-center text-lg font-semibold text-(--accent)">
                Updates
              </h2>
              <button
                onClick={() => activeProj && setIsUpdateModalOpen(true)}
                disabled={!activeProj}
                className="m-1 rounded-lg bg-(--accent) p-2 text-white hover:opacity-90 disabled:opacity-50 transition active:scale-98"
              >
                Add an Update
              </button>
              <div className="helix-scroll min-h-0 flex-1 overflow-y-auto p-2">
                {updatesLoading ? (
                  <div className="flex justify-center p-4">
                    <CircularProgress size={24} />
                  </div>
                ) : updatesError ? (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-center space-y-2">
                    <p className="text-xs text-red-500">{updatesError}</p>
                    <button
                      type="button"
                      onClick={() => fetchProjectDetails(activeProj?.id)}
                      className="rounded-lg bg-(--accent) px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : updates.length === 0 ? (
                  <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                    No updates yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {updates.slice(0, updatesLimit).map((update) => (
                      <Card3
                        key={update.id}
                        profile={`https://api.dicebear.com/7.x/initials/svg?seed=${update.user.username}`}
                        username={update.user.username}
                        action={update.action}
                        timestamp={
                          new Date(update.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          }) +
                          " - " +
                          new Date(update.createdAt).toLocaleDateString()
                        }
                        content={update.content}
                      />
                    ))}
                  </div>
                )}
                {updates.length > updatesLimit && (
                  <div className="flex justify-center py-2 mt-2">
                    <SeeMore onClick={() => setUpdatesLimit((prev) => prev + 5)} />
                  </div>
                )}
              </div>
            </div>
            
            <div
              className="group relative w-2 cursor-col-resize"
              onMouseDown={(e) => startResize(e, "left")}
            >
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-(--border-color) group-hover:bg-(--accent)" />
            </div>

            {/* Objectives Section */}
            <div
              style={{ width: `${middleWidth}%` }}
              className="flex h-full min-w-0 flex-col"
            >
              <h2 className="sticky top-0 w-full p-2 text-center text-lg font-semibold text-(--accent)">
                Objectives
              </h2>
              <button
                onClick={() => activeProj && setIsObjectiveModalOpen(true)}
                disabled={!activeProj}
                className="m-1 rounded-lg bg-(--accent) p-2 text-white hover:opacity-90 disabled:opacity-50 transition active:scale-98"
              >
                Add an Objective
              </button>
              <div className="helix-scroll min-h-0 flex-1 overflow-y-auto p-2">
                {objectivesLoading ? (
                  <div className="flex justify-center p-4">
                    <CircularProgress size={24} />
                  </div>
                ) : objectivesError ? (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-center space-y-2">
                    <p className="text-xs text-red-500">{objectivesError}</p>
                    <button
                      type="button"
                      onClick={() => fetchProjectDetails(activeProj?.id)}
                      className="rounded-lg bg-(--accent) px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : objectives.length === 0 ? (
                  <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                    No objectives yet.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {objectives.slice(0, objectivesLimit).map((obj) => (
                      <Card4
                        key={obj.id}
                        id={obj.id}
                        projectId={obj.projectId}
                        title={obj.title}
                        deadline={obj.deadline}
                        status={obj.status}
                        members={obj.members.map((m) => ({
                          id: m.id,
                          name: m.username,
                          avatar: `https://api.dicebear.com/7.x/initials/svg?seed=${m.username}`,
                        }))}
                        isAdmin={isAdmin}
                        projectMembers={activeProj?.members || []}
                        onObjectiveUpdated={handleObjectiveUpdated}
                      />
                    ))}
                  </div>
                )}
                {objectives.length > objectivesLimit && (
                  <div className="flex justify-center py-2 mt-2">
                    <SeeMore onClick={() => setObjectivesLimit((prev) => prev + 5)} />
                  </div>
                )}
              </div>
            </div>

            <div
              className="group relative w-2 cursor-col-resize"
              onMouseDown={(e) => startResize(e, "middle")}
            >
              <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-(--border-color) group-hover:bg-(--accent)" />
            </div>

            {/* Chats Section */}
            <div
              className="flex h-full min-w-0 flex-col"
              style={{ width: `${100 - middleWidth - leftWidth}%` }}
            >
              <h2 className="sticky top-0 w-full p-2 text-center text-lg font-semibold text-(--accent)">
                Chats
              </h2>
              <div className="min-h-0 min-w-0 flex-1">
                <Chats activeProj={activeProj} />
              </div>
            </div>
          </div>

          {/* Mobile View */}
          <div className="flex h-full w-full flex-col lg:hidden">
            <div className="min-h-0 flex-1">
              {mobileTab === "updates" && (
                <UpdatesSec
                  updates={updates}
                  loading={updatesLoading}
                  error={updatesError}
                  onRetry={() => fetchProjectDetails(activeProj?.id)}
                  onAddClick={() => activeProj && setIsUpdateModalOpen(true)}
                />
              )}

              {mobileTab === "objectives" && (
                <ObjectivesSec
                  objectives={objectives}
                  loading={objectivesLoading}
                  error={objectivesError}
                  onRetry={() => fetchProjectDetails(activeProj?.id)}
                  onAddClick={() => activeProj && setIsObjectiveModalOpen(true)}
                  isAdmin={isAdmin}
                  projectMembers={activeProj?.members || []}
                  onObjectiveUpdated={handleObjectiveUpdated}
                />
              )}

              {mobileTab === "chats" && <Chats activeProj={activeProj} />}
            </div>

            <MobileNav active={mobileTab} setActive={setMobileTab} />
          </div>
        </div>
      </div>

      {/* Forms Modals */}
      {activeProj && (
        <>
          <AddUpdateModal
            isOpen={isUpdateModalOpen}
            onClose={() => setIsUpdateModalOpen(false)}
            projectId={activeProj.id}
            onUpdateAdded={handleUpdateAdded}
          />
          <AddObjectiveModal
            isOpen={isObjectiveModalOpen}
            onClose={() => setIsObjectiveModalOpen(false)}
            projectId={activeProj.id}
            onObjectiveAdded={handleObjectiveAdded}
          />
        </>
      )}
      <AddProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onProjectAdded={handleProjectAdded}
      />
    </div>
  );
}