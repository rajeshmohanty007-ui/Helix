"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useToast } from "../providers/ToastProvider"

import Link from "next/link"
import CloseIcon from "@mui/icons-material/Close"
import VisibilityIcon from "@mui/icons-material/Visibility"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff"
import { PersonOutlineRounded } from "@mui/icons-material"
import LockOutlinedIcon from "@mui/icons-material/LockOutlined"
import CircularProgress from "@mui/material/CircularProgress"
import GoogleIcon from "../ui/GoogleIcon"
import { useDialogA11y } from "@/hooks/useDialogA11y"

export default function LoginForm({ onClose, onSwitchToRegister }) {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const router = useRouter();
  const { showToast } = useToast();
  const dialogRef = useDialogA11y({
    isOpen: true,
    onClose: () => {
      if (!loading && !googleLoading && onClose) onClose();
    },
  });

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    try {
      const result = await signIn("google", { callbackUrl: "/dashboard", redirect: false });
      if (result?.error) {
        showToast("Google sign in could not be completed. Please try again.", "error");
        setGoogleLoading(false);
      } else if (result?.url) {
        window.location.href = result.url;
      } else {
        setGoogleLoading(false);
      }
    } catch (err) {
      showToast("Failed to initiate Google sign in", "error");
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const formData = new FormData(e.currentTarget);
    const username = String(formData.get("username") || "").trim();
    const password = String(formData.get("password") || "");

    if (!username || !password) {
      showToast("Please enter both username/email and password.", "error");
      return;
    }

    setLoading(true);
    let navigating = false;

    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });

      if (result?.error) {
        const errorMsg =
          result.error === "CredentialsSignin"
            ? "Invalid username or password"
            : `Sign in failed: ${result.error}`;
        showToast(errorMsg, "error");
        return;
      }

      navigating = true;
      showToast("Welcome back!", "success");
      if (onClose) onClose();
      router.push("/dashboard");
    } catch (err) {
      showToast("An error occurred during sign in", "error");
    } finally {
      if (!navigating) {
        setLoading(false);
      }
    }
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-dialog-title"
      tabIndex={-1}
      className="w-[90%] sm:w-[85%] max-w-md max-h-[90vh] overflow-y-auto helix-scroll rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:p-8 shadow-2xl backdrop-blur-xl outline-none"
    >
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h2 id="login-dialog-title" className="text-2xl font-bold text-[var(--text-primary)]">
            Welcome Back
          </h2>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Sign in to continue to Helix.
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <CloseIcon fontSize="small" />
          </button>
        )}
      </div>

      {/* Google OAuth Button */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] py-3 px-4 text-sm font-semibold text-[var(--text-primary)] transition duration-200 hover:bg-[var(--bg-hover)] hover:border-violet-500/50 hover:shadow-lg hover:shadow-violet-500/10 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
      >
        {googleLoading ? (
          <>
            <CircularProgress size={18} color="inherit" />
            <span>Connecting to Google...</span>
          </>
        ) : (
          <>
            <GoogleIcon className="h-5 w-5" />
            <span>Continue with Google</span>
          </>
        )}
      </button>

      <p className="mt-2.5 text-center text-[11px] text-[var(--text-secondary)]">
        By continuing with Google, you agree to Helix&apos;s{" "}
        <Link href="/terms" className="underline hover:text-[var(--text-primary)] transition">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-[var(--text-primary)] transition">
          Privacy Policy
        </Link>.
      </p>

      {/* Divider */}
      <div className="relative my-6 flex items-center justify-center">
        <div className="w-full border-t border-[var(--border-color)]"></div>
        <span className="absolute bg-[var(--bg-card)] px-3 text-xs uppercase tracking-wider text-[var(--text-secondary)]">
          or sign in with
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Username */}
        <div>
          <label htmlFor="login-username" className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
            Username or Email
          </label>

          <div className="relative">
            <PersonOutlineRounded
              sx={{ fontSize: 20 }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
            />

            <input
              id="login-username"
              type="text"
              name="username"
              autoComplete="username"
              required
              placeholder="Enter your username or email"
              className="w-full rounded-xl border border-[var(--border-color)] bg-transparent py-3 pl-10 pr-4 outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/50"
            />
          </div>
        </div>

        {/* Password */}
        <div>
          <label htmlFor="login-password" className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
            Password
          </label>

          <div className="relative">
            <LockOutlinedIcon
              sx={{ fontSize: 20 }}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
            />

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[var(--border-color)] bg-transparent py-3 pl-10 pr-12 outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/50"
            />

            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            >
              {showPassword ? (
                <VisibilityOffIcon fontSize="small" />
              ) : (
                <VisibilityIcon fontSize="small" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer shadow-lg shadow-violet-600/20 active:scale-[0.99]"
        >
          {loading ? (
            <>
              <CircularProgress size={18} color="inherit" />
              <span>Signing In...</span>
            </>
          ) : (
            "Sign In"
          )}
        </button>
      </form>

      {onSwitchToRegister && (
        <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
          Don&apos;t have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-semibold text-violet-400 hover:text-violet-300 transition underline underline-offset-2 cursor-pointer"
          >
            Create one
          </button>
        </p>
      )}
    </div>
  )
}