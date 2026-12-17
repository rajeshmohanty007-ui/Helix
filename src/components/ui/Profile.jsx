"use client";

import { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import CircularProgress from "@mui/material/CircularProgress";
import { useDialogA11y } from "@/hooks/useDialogA11y";

export default function Profile({ onClose }) {
  const { data: session } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const dialogRef = useDialogA11y({
    isOpen: true,
    onClose: () => {
      if (!signingOut && onClose) onClose();
    },
  });
  const user = session?.user;
  const displayName = user?.username || user?.name || "Guest User";
  const displayRole = user?.role || "member";

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut({ callbackUrl: "/" });
    } catch {
      setSigningOut(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs">
      {/* Background click overlay */}
      <div className="absolute inset-0" onClick={() => { if (!signingOut) onClose?.(); }} />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-dialog-title"
        tabIndex={-1}
        className="relative w-[90%] max-w-md rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
          <h2 id="profile-dialog-title" className="text-xl font-bold text-[var(--text-primary)]">User Profile</h2>
          <button
            type="button"
            onClick={() => { if (!signingOut) onClose?.(); }}
            disabled={signingOut}
            aria-label="Close profile modal"
            className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            <CloseRoundedIcon fontSize="small" />
          </button>
        </div>

        {/* Profile Info */}
        <div className="my-6 flex flex-col items-center gap-4 text-center">
          <div className="relative">
            {user?.image ? (
              <img
                src={user.image}
                alt={displayName}
                className="h-24 w-24 rounded-full border-2 border-[var(--accent)] object-cover shadow-md"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[var(--bg-hover)] text-[var(--accent)] border-2 border-[var(--accent)] shadow-md">
                <AccountCircleRoundedIcon sx={{ fontSize: 64 }} />
              </div>
            )}
            {user && (
              <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-green-500 border-2 border-[var(--bg-card)]" />
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">
              {displayName}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {user?.email || "No email available"}
            </p>
          </div>

          <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-semibold capitalize text-[var(--accent)]">
            {displayRole}
          </span>
        </div>

        {/* Footer actions */}
        <div className="border-t border-[var(--border-color)] pt-4">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500/10 py-3 text-sm font-semibold text-red-500 transition hover:bg-red-500/20 active:scale-98 disabled:opacity-50 cursor-pointer"
          >
            {signingOut ? (
              <>
                <CircularProgress size={16} color="inherit" />
                Signing Out...
              </>
            ) : (
              <>
                <LogoutRoundedIcon fontSize="small" />
                Sign Out
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
