"use client";

import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { signIn } from "next-auth/react";
import { saveProfile, savePassword } from "@/ScriptFunc/settings";
import GoogleIcon from "../ui/GoogleIcon";
import { useToast } from "../providers/ToastProvider";
import { useDialog } from "../providers/DialogProvider";

export default function ProfileTab({
  initialUsername,
  initialEmail,
  initialHasPassword = true,
  profileError: parentProfileError,
  setProfileError: setParentProfileError,
  updateSession,
}) {
  const { showToast } = useToast();
  const { showConfirm } = useDialog();
  const [googleConnected, setGoogleConnected] = useState(false);
  const [lastGoogleSync, setLastGoogleSync] = useState(null);
  const [googleActionLoading, setGoogleActionLoading] = useState(false);

  useEffect(() => {
    async function checkGoogleStatus() {
      try {
        const res = await fetch("/api/calendar/google/sync");
        const data = await res.json();
        if (res.ok) {
          setGoogleConnected(Boolean(data.connected));
          setLastGoogleSync(data.lastSync);
        }
      } catch (err) {
        console.warn("Failed to check Google status in ProfileTab:", err);
      }
    }
    checkGoogleStatus();
  }, []);

  const handleDisconnectGoogle = async () => {
    const confirmed = await showConfirm(
      "Disconnect your Google Calendar? Existing synced events in Helix will stay, but future changes will no longer sync.",
      "Disconnect Google Calendar",
      "warning",
      "Disconnect"
    );
    if (!confirmed) return;

    setGoogleActionLoading(true);
    try {
      const res = await fetch("/api/calendar/google/sync", {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to disconnect Google Calendar");
      }
      setGoogleConnected(false);
      setLastGoogleSync(null);
      showToast("Google Calendar disconnected", "success");
    } catch (err) {
      showToast(err.message || "Failed to disconnect Google Calendar", "error");
    } finally {
      setGoogleActionLoading(false);
    }
  };

  const handleConnectGoogle = async () => {
    setGoogleActionLoading(true);
    try {
      await signIn("google", { callbackUrl: "/settings" });
    } catch {
      showToast("Failed to initiate Google connection", "error");
      setGoogleActionLoading(false);
    }
  };
  const [username, setUsername] = useState(initialUsername || "");
  const [email, setEmail] = useState(initialEmail || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState(parentProfileError || "");
  const [profileSuccess, setProfileSuccess] = useState("");

  const [hasPassword, setHasPassword] = useState(initialHasPassword);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Sync initial props
  useEffect(() => {
    if (initialUsername) setUsername(initialUsername);
    if (initialEmail) setEmail(initialEmail);
    setHasPassword(initialHasPassword);
  }, [initialUsername, initialEmail, initialHasPassword]);

  const onSaveProfile = (e) => {
    e.preventDefault();
    saveProfile({
      username,
      email,
      setProfileSaving,
      setProfileError,
      setProfileSuccess,
      updateSession,
    });
  };

  const onSavePassword = async (e) => {
    e.preventDefault();
    const ok = await savePassword({
      hasPassword,
      currentPassword,
      newPassword,
      confirmPassword,
      setPasswordSaving,
      setPasswordError,
      setPasswordSuccess,
      setCurrentPassword,
      setNewPassword,
      setConfirmPassword,
    });
    if (ok) {
      setHasPassword(true);
    }
  };

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">Profile Settings</h3>
        <p className="text-xs text-[var(--text-secondary)]">Modify account credentials, details, and email preferences</p>
      </div>

      {/* Avatar Generation Showcase */}
      <div className="flex items-center gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
        <img
          src={`https://api.dicebear.com/7.x/initials/svg?seed=${username || "Guest"}`}
          alt="Avatar"
          className="h-16 w-16 rounded-full border border-[var(--border-color)] bg-[var(--bg-hover)]"
        />
        <div>
          <h4 className="text-sm font-bold text-[var(--text-primary)]">Your Visual Avatar</h4>
          <p className="text-xs text-[var(--text-secondary)]">Automatically generated based on your current username seed.</p>
        </div>
      </div>

      {/* Personal Details Form */}
      <form onSubmit={onSaveProfile} className="space-y-4">
        <h4 className="text-sm font-semibold border-b border-[var(--border-color)] pb-2 text-[var(--text-primary)]">
          Personal Details
        </h4>

        {(profileError || parentProfileError) && (
          <p className="text-sm text-red-500 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
            {profileError || parentProfileError}
          </p>
        )}

        {profileSuccess && (
          <p className="text-sm text-green-500 bg-green-500/10 p-3 rounded-xl border border-green-500/20">
            {profileSuccess}
          </p>
        )}

        <div>
          <label htmlFor="settings-username" className="mb-2 block text-xs font-semibold text-[var(--text-primary)]">
            Username
          </label>
          <input
            id="settings-username"
            type="text"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (setParentProfileError) setParentProfileError("");
              setProfileError("");
              setProfileSuccess("");
            }}
            required
            className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
          />
        </div>

        <div>
          <label htmlFor="settings-email" className="mb-2 block text-xs font-semibold text-[var(--text-primary)]">
            Email Address
          </label>
          <input
            id="settings-email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (setParentProfileError) setParentProfileError("");
              setProfileError("");
              setProfileSuccess("");
            }}
            required
            className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={profileSaving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-sm"
          >
            {profileSaving ? (
              <>
                <CircularProgress size={18} color="inherit" />
                Saving Profile...
              </>
            ) : (
              "Save Details"
            )}
          </button>
        </div>
      </form>

      {/* Password update section */}
      <form onSubmit={onSavePassword} className="space-y-4 pt-4">
        <div className="flex items-center gap-2 border-b border-[var(--border-color)] pb-2">
          <LockRoundedIcon fontSize="small" className="text-[var(--text-secondary)]" />
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            Security Credentials
          </h4>
        </div>

        {passwordError && (
          <p className="text-sm text-red-500 bg-red-500/10 p-3 rounded-xl border border-red-500/20">
            {passwordError}
          </p>
        )}

        {passwordSuccess && (
          <p className="text-sm text-green-500 bg-green-500/10 p-3 rounded-xl border border-green-500/20">
            {passwordSuccess}
          </p>
        )}

        {hasPassword ? (
          <div>
            <label htmlFor="settings-current-pw" className="mb-2 block text-xs font-semibold text-[var(--text-primary)]">
              Current Password
            </label>
            <div className="relative">
              <input
                id="settings-current-pw"
                type={showCurrentPw ? "text" : "password"}
                value={currentPassword}
                autoComplete="current-password"
                required
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 pr-11 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((p) => !p)}
                aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showCurrentPw ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-main)] p-3 rounded-xl border border-[var(--border-color)]">
            Your account uses Google Sign-In and does not have a password yet. Set one below to also sign in with email and password.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-new-pw" className="mb-2 block text-xs font-semibold text-[var(--text-primary)]">
              New Password
            </label>
            <div className="relative">
              <input
                id="settings-new-pw"
                type={showNewPw ? "text" : "password"}
                value={newPassword}
                minLength={6}
                required
                autoComplete="new-password"
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 pr-11 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((p) => !p)}
                aria-label={showNewPw ? "Hide new password" : "Show new password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showNewPw ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="settings-confirm-pw" className="mb-2 block text-xs font-semibold text-[var(--text-primary)]">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="settings-confirm-pw"
                type={showConfirmPw ? "text" : "password"}
                value={confirmPassword}
                minLength={6}
                required
                autoComplete="new-password"
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPasswordError("");
                  setPasswordSuccess("");
                }}
                className="w-full rounded-2xl border border-[var(--border-color)] bg-transparent px-4 py-3 pr-11 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((p) => !p)}
                aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showConfirmPw ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
              </button>
            </div>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={passwordSaving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 py-3 text-sm font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)]/25 disabled:opacity-50 cursor-pointer"
          >
            {passwordSaving ? (
              <>
                <CircularProgress size={18} color="primary" />
                Saving Password...
              </>
            ) : hasPassword ? (
              "Change Password"
            ) : (
              "Set Account Password"
            )}
          </button>
        </div>
      </form>

      {/* Connected Integrations Section */}
      <div className="space-y-4 pt-2">
        <h4 className="text-sm font-semibold border-b border-[var(--border-color)] pb-2 text-[var(--text-primary)]">
          Connected Services & Integrations
        </h4>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] shrink-0">
              <GoogleIcon className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h5 className="text-sm font-bold text-[var(--text-primary)]">
                  Google Calendar
                </h5>
                {googleConnected && (
                  <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Connected
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {googleConnected
                  ? lastGoogleSync
                    ? `Last synchronized: ${new Date(lastGoogleSync).toLocaleDateString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : "Synchronizes events bidirectionally with Helix"
                  : "Connect your Google account to sync calendar schedules"}
              </p>
            </div>
          </div>

          <div>
            {googleConnected ? (
              <button
                type="button"
                onClick={handleDisconnectGoogle}
                disabled={googleActionLoading}
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {googleActionLoading ? "Disconnecting..." : "Disconnect"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogle}
                disabled={googleActionLoading}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer shadow-sm disabled:opacity-50"
              >
                {googleActionLoading ? "Connecting..." : "Connect"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
