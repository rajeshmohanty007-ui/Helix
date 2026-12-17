"use client";

import { useState, useEffect, useCallback } from "react";
import Card1 from "@/components/ui/Card1";
import FolderIcon from "@mui/icons-material/Folder";
import Activity from "@/components/ui/Activity";
import Card2 from "@/components/ui/Card2";
import LoadingScreen from "@/components/ui/LoadingScreen";
import { formatDate, formatElapsed } from "@/ScriptFunc/dashboard";

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async (resetLoading = false) => {
    if (resetLoading) {
      setLoading(true);
    }
    try {
      const res = await fetch("/api/dashboard");
      if (!res.ok) {
        if (res.status === 401 || res.status === 404) {
          const { signOut } = await import("next-auth/react");
          signOut({ callbackUrl: "/" });
          return;
        }
      }
      const json = await res.json();
      if (!res.ok || json?.error) {
        throw new Error(json?.error || "Failed to load dashboard data.");
      }
      setError("");
      setData(json);
    } catch (err) {
      console.error("Error loading dashboard details:", err);
      setError(err.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  useEffect(() => {
    document.title = "Dashboard | Helix";
  }, []);

  if (loading) {
    return <LoadingScreen fullScreen={true} />;
  }

  if (error || !data || data.error || !data.user) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-(--bg-main) p-6 text-center">
        <div className="max-w-md rounded-2xl border border-red-500/20 bg-red-500/5 p-6 space-y-3">
          <p className="text-sm font-medium text-red-500">
            {error || data?.error || "Failed to load dashboard data."}
          </p>
          <button
            type="button"
            onClick={() => fetchDashboard(true)}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { user, stats, activity, recentActivities } = data;

  return (
    <div className="flex-1 overflow-y-auto helix-scroll">
      <div className="m-4 flex flex-col gap-8 rounded-2xl border border-(--border-color) bg-(--bg-card) p-4 shadow-md">
        {/* Greetings */}
        <div className="flex flex-col gap-2 justify-between md:flex-row md:items-center">
          <div>
            <p className="text-2xl font-semibold text-(--text-primary)">
              Hello, {user.username}
            </p>
            <p className="text-xl text-(--text-primary)">
              You have {stats.remainingTasks} {stats.remainingTasks === 1 ? "task" : "tasks"} remaining
            </p>
            <p className="text-[var(--text-secondary)] text-sm">Date : {formatDate()}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <p className="rounded-2xl border border-(--border-color) bg-(--bg-main) px-4 py-2 shadow-sm text-sm font-medium">
              <b className="text-(--text-primary)">{user.streak}</b> days Streak 🔥
            </p>
            <p className="rounded-2xl border border-(--border-color) bg-(--bg-main) px-4 py-2 shadow-sm text-sm font-medium">
              Productivity Score : <b className="text-[var(--accent)]">{user.productivityScore}</b>
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card1
            title="Active Projects"
            value={stats.activeProjects}
            icon={<FolderIcon fontSize="medium" />}
          />
          <Card1
            title="Completed Projects"
            value={stats.completedProjects}
            icon={<FolderIcon fontSize="medium" />}
          />
          <Card1
            title="Tasks Due"
            value={stats.remainingTasks}
            icon={<FolderIcon fontSize="medium" />}
          />
        </div>

        {/* Activity Component */}
        <div>
          <Activity
            progress={activity.progress}
            completedTasks={activity.completedTasks}
            totalTasks={activity.totalTasks}
            deadlineTask={activity.deadlineTask}
            deadlineTime={activity.deadlineTime}
            upcomingEvents={activity.upcomingEvents}
          />
        </div>

        {/* Recent Activities */}
        <div>
          <h2 className="font-bold text-2xl text-(--accent) mb-4">Recent Activities</h2>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)] py-8 italic text-center">
              No recent project activity found.
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {recentActivities.map((act) => (
                <Card2
                  key={act.id}
                  profile={`https://api.dicebear.com/7.x/initials/svg?seed=${act.username}`}
                  username={act.username}
                  relation={act.projectName}
                  action={act.action}
                  description={act.description}
                  time={formatElapsed(act.createdAt)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}