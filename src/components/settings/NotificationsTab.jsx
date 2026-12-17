"use client";

import { useState, useSyncExternalStore } from "react";
import { toggleNotificationSetting } from "@/ScriptFunc/settings";

const emptySubscribe = () => () => {};
const PREFS_EVENT = "helix-notify-prefs";
const subscribePrefs = (cb) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener(PREFS_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PREFS_EVENT, cb);
  };
};
const getPrefsSnapshot = () => {
  if (typeof window === "undefined") return "11111";
  const f = (k) => (localStorage.getItem(k) !== "false" ? "1" : "0");
  return `${f("notify-task")}${f("notify-project")}${f("notify-event")}${f("notify-chat")}${f("notify-system")}`;
};
const notifyPrefsChanged = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PREFS_EVENT));
  }
};

export default function NotificationsTab() {
  const prefsSnapshot = useSyncExternalStore(
    subscribePrefs,
    getPrefsSnapshot,
    () => "11111"
  );
  const notifyTask = prefsSnapshot[0] === "1";
  const notifyProject = prefsSnapshot[1] === "1";
  const notifyEvent = prefsSnapshot[2] === "1";
  const notifyChat = prefsSnapshot[3] === "1";
  const notifySystem = prefsSnapshot[4] === "1";

  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [permissionOverride, setPermissionOverride] = useState(null);
  const supportsNotifications = isClient && typeof window !== "undefined" && "Notification" in window;
  const permission =
    permissionOverride ??
    (supportsNotifications ? Notification.permission : "default");

  const handleEnableNotifications = async () => {
    if (!supportsNotifications) return;
    const result = await Notification.requestPermission();
    setPermissionOverride(result);
    if (result === "granted") {
      new Notification("Helix", {
        body: "Browser notifications enabled!",
        icon: "/helix_logo.svg"
      });
    }
  };

  return (
    <div className="space-y-8 max-w-xl animate-in fade-in duration-200">
      <div>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">Notification Preferences</h3>
        <p className="text-xs text-[var(--text-secondary)]">Turn notification streams on or off for different categories</p>
      </div>

      {supportsNotifications && permission === "default" && (
        <div className="rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-4 flex items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-bold text-yellow-600 dark:text-yellow-500">Browser Notifications Disabled</h4>
            <p className="text-xs text-[var(--text-secondary)]">Enable desktop notifications to receive instant updates in your browser</p>
          </div>
          <button
            type="button"
            onClick={handleEnableNotifications}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition cursor-pointer active:scale-95 shrink-0"
          >
            Enable
          </button>
        </div>
      )}

      {supportsNotifications && permission === "denied" && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 space-y-1">
          <h4 className="text-sm font-bold text-red-500">Browser Notifications Blocked</h4>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Desktop notifications are currently blocked by your browser. Click the site settings icon next to the URL bar, set <strong className="text-[var(--text-primary)]">Notifications</strong> to <strong className="text-[var(--text-primary)]">Allow</strong>, and reload the page.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {/* Task Toggle */}
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="pr-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">Task Updates</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">Receive alert updates regarding task timelines and priorities</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyTask}
            aria-label="Toggle Task Updates notifications"
            onClick={() => toggleNotificationSetting("notify-task", notifyTask, notifyPrefsChanged)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
              notifyTask ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                notifyTask ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Project Toggle */}
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="pr-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">Project Log Activity</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">Get notified about new projects, updates, and key objective additions</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyProject}
            aria-label="Toggle Project Log Activity notifications"
            onClick={() => toggleNotificationSetting("notify-project", notifyProject, notifyPrefsChanged)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
              notifyProject ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                notifyProject ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Event Toggle */}
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="pr-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">Calendar Events</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">Get notified when new meetings or time-blocks are scheduled</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyEvent}
            aria-label="Toggle Calendar Events notifications"
            onClick={() => toggleNotificationSetting("notify-event", notifyEvent, notifyPrefsChanged)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
              notifyEvent ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                notifyEvent ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Chat Toggle */}
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="pr-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">Chat Messages</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">Show desktop alerts for incoming project discussion messages</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyChat}
            aria-label="Toggle Chat Messages notifications"
            onClick={() => toggleNotificationSetting("notify-chat", notifyChat, notifyPrefsChanged)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
              notifyChat ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                notifyChat ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* System Toggle */}
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="pr-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)]">System logs</h4>
            <p className="text-[11px] text-[var(--text-secondary)]">Receive welcome tips, summaries, and system-level alerts</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifySystem}
            aria-label="Toggle System logs notifications"
            onClick={() => toggleNotificationSetting("notify-system", notifySystem, notifyPrefsChanged)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 ${
              notifySystem ? "bg-[var(--accent)]" : "bg-gray-300 dark:bg-gray-600"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                notifySystem ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
