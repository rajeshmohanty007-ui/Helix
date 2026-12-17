"use client";

import { useState, useEffect, useRef } from "react";
import { useDialog } from "@/components/providers/DialogProvider";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import BedRoundedIcon from "@mui/icons-material/BedRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { useDialogA11y } from "@/hooks/useDialogA11y";

const loaderStyles = `
  @keyframes breathe {
    0%, 100% {
      transform: scale(1);
      opacity: 0.45;
      filter: blur(25px);
    }
    50% {
      transform: scale(1.15);
      opacity: 0.75;
      filter: blur(35px);
    }
  }
  @keyframes float {
    0%, 100% {
      transform: translateY(0px) rotate(0deg);
    }
    50% {
      transform: translateY(-20px) rotate(180deg);
    }
  }
  @keyframes float-reverse {
    0%, 100% {
      transform: translateY(0px) rotate(0deg);
    }
    50% {
      transform: translateY(20px) rotate(-180deg);
    }
  }
  .soothing-orb-1 {
    animation: breathe 5s ease-in-out infinite, float 12s ease-in-out infinite;
  }
  .soothing-orb-2 {
    animation: breathe 6s ease-in-out infinite alternate, float-reverse 15s ease-in-out infinite;
  }
`;

const PREFS_STORAGE_KEY = "helix_ai_scheduler_prefs";

export default function AiSchedulerModal({ isOpen, onClose, onScheduleCreated }) {
  const { showAlert } = useDialog();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Input states
  const [sleepStart, setSleepStart] = useState("22:00");
  const [sleepEnd, setSleepEnd] = useState("06:00");
  const [unavailableStart, setUnavailableStart] = useState("");
  const [unavailableEnd, setUnavailableEnd] = useState("");
  const [unavailableBlocks, setUnavailableBlocks] = useState([]);
  const [workHours, setWorkHours] = useState(8);

  // Status message text
  const [statusText, setStatusText] = useState("Initializing schedule solver...");
  const abortControllerRef = useRef(null);
  const dialogRef = useDialogA11y({
    isOpen,
    onClose: () => {
      if (!loading) onClose();
    },
  });

  // Load saved preferences & reset wizard step on open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError("");
      setLoading(false);
      setStatusText("Initializing schedule solver...");
      try {
        const saved = localStorage.getItem(PREFS_STORAGE_KEY);
        if (saved) {
          const prefs = JSON.parse(saved);
          if (prefs.sleepStart) setSleepStart(prefs.sleepStart);
          if (prefs.sleepEnd) setSleepEnd(prefs.sleepEnd);
          if (Array.isArray(prefs.unavailableBlocks)) {
            setUnavailableBlocks(prefs.unavailableBlocks);
          } else {
            setUnavailableBlocks([]);
          }
          if (prefs.unavailableStart !== undefined) setUnavailableStart(prefs.unavailableStart);
          if (prefs.unavailableEnd !== undefined) setUnavailableEnd(prefs.unavailableEnd);
          if (prefs.workHours) setWorkHours(Number(prefs.workHours) || 8);
        }
      } catch {
        // Fallback to defaults
      }
    } else {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    }
  }, [isOpen]);

  // Loading animation status transitions
  useEffect(() => {
    if (step !== 3) return;

    const statuses = [
      { text: "Analyzing your uncompleted tasks and deadlines...", delay: 0 },
      { text: "Mapping out existing busy slots in your calendar...", delay: 2500 },
      { text: "Calculating optimal sleep and work intervals...", delay: 5000 },
      { text: "Invoking Gemini AI to split and optimize slots...", delay: 7500 },
      { text: "Writing newly scheduled events to your database...", delay: 11000 },
    ];

    const timers = statuses.map((status) => {
      return setTimeout(() => {
        setStatusText(status.text);
      }, status.delay);
    });

    return () => timers.forEach(clearTimeout);
  }, [step]);

  if (!isOpen) return null;

  const handleAddUnavailableBlock = () => {
    if (!unavailableStart || !unavailableEnd) {
      setError("Please fill both Start Time and End Time to add an unavailable block.");
      return;
    }
    if (unavailableStart === unavailableEnd) {
      setError("Unavailable block start and end times cannot be identical.");
      return;
    }
    setError("");
    setUnavailableBlocks((prev) => [...prev, { start: unavailableStart, end: unavailableEnd }]);
    setUnavailableStart("");
    setUnavailableEnd("");
  };

  const handleNext = () => {
    if (step === 1) {
      if (!sleepStart || !sleepEnd) {
        setError("Please specify both sleep start and wake up times.");
        return;
      }
      if (sleepStart === sleepEnd) {
        setError("Sleep start and wake up times cannot be the same.");
        return;
      }
      if ((unavailableStart && !unavailableEnd) || (!unavailableStart && unavailableEnd)) {
        setError("Please fill both unavailable start and end times, or clear both.");
        return;
      }
      if (unavailableStart && unavailableEnd && unavailableStart === unavailableEnd) {
        setError("Unavailable start and end times cannot be the same.");
        return;
      }
      setError("");
      setStep(2);
    }
  };

  const handleBack = () => {
    if (step === 2) {
      setError("");
      setStep(1);
    }
  };

  const handleCancelRun = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    setStatusText("Initializing schedule solver...");
    setError("Scheduling cancelled.");
    setStep(2);
  };

  const handleSubmit = async () => {
    setStatusText("Initializing schedule solver...");
    setStep(3);
    setLoading(true);
    setError("");

    const allUnavailable = [...unavailableBlocks];
    if (unavailableStart && unavailableEnd) {
      allUnavailable.push({ start: unavailableStart, end: unavailableEnd });
    }

    // Persist preferences for future runs
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          sleepStart,
          sleepEnd,
          unavailableBlocks,
          unavailableStart,
          unavailableEnd,
          workHours: Number(workHours),
        })
      );
    } catch {
      // Ignore storage write failure
    }

    // Construct constraint strings
    const sleepingHours = `${sleepStart} - ${sleepEnd}`;
    const unavailableHours =
      allUnavailable.length > 0
        ? allUnavailable.map((b) => `${b.start} - ${b.end}`).join(", ")
        : "None";

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch("/api/events/ai-schedule", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sleepingHours,
          unavailableHours,
          workHoursPerDay: Number(workHours),
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate optimized schedule.");
      }

      // Save last run timestamp in localStorage to enforce "once a day"
      localStorage.setItem("lastAiScheduleRun", new Date().toISOString());

      // Show alert & close
      onClose();
      await showAlert(
        `${data.alertMessage}\n\nScheduled ${data.scheduledCount ?? 0} event(s) over the next 7 days.`,
        "AI Task Scheduler"
      );

      if (onScheduleCreated) {
        onScheduleCreated();
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
      console.error(err);
      setError(err.message || "An unexpected error occurred.");
      setStep(2); // Go back to inputs to allow retry
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <style dangerouslySetInnerHTML={{ __html: loaderStyles }} />
      <div className="absolute inset-0" onClick={!loading ? onClose : undefined} />
      
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-scheduler-dialog-title"
        tabIndex={-1}
        className="relative w-[90%] max-w-md max-h-[90vh] overflow-y-auto helix-scroll rounded-3xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 text-[var(--text-primary)] outline-none"
      >
        
        {/* Glowing Background blobs during Loading */}
        {step === 3 && (
          <div className="absolute inset-0 pointer-events-none opacity-40 overflow-hidden">
            <div className="soothing-orb-1 absolute -top-12 -left-12 w-48 h-48 rounded-full bg-[var(--accent)]" style={{ transformOrigin: "center" }} />
            <div className="soothing-orb-2 absolute -bottom-12 -right-12 w-48 h-48 rounded-full bg-cyan-500" style={{ transformOrigin: "center" }} />
          </div>
        )}

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4 relative z-10">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)]/15 text-[var(--accent)]">
              <AutoAwesomeRoundedIcon fontSize="small" />
            </div>
            <h2 id="ai-scheduler-dialog-title" className="text-lg font-bold">AI Task Scheduler</h2>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Task Scheduler modal"
              className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <CloseRoundedIcon fontSize="small" />
            </button>
          )}
        </div>

        {/* Error message */}
        {error && (
          <div className="mt-4 rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-xs text-red-400 relative z-10">
            {error}
          </div>
        )}

        {/* Wizard Steps */}
        <div className="mt-6 relative z-10 min-h-[220px] flex flex-col justify-between">
          
          {/* STEP 1: Sleeping and Unavailable Hours */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-1">
                  <BedRoundedIcon className="text-[var(--text-secondary)]" fontSize="small" />
                  When do you typically sleep?
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mb-2">
                  We won&apos;t schedule any tasks during your sleep hours.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-[var(--text-secondary)] mb-1 block">Sleep Start</label>
                    <input
                      type="time"
                      value={sleepStart}
                      onChange={(e) => setSleepStart(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-[var(--text-secondary)] mb-1 block">Wake Up</label>
                    <input
                      type="time"
                      value={sleepEnd}
                      onChange={(e) => setSleepEnd(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-1">
                  <AccessTimeRoundedIcon className="text-[var(--text-secondary)]" fontSize="small" />
                  Other unavailable hours? <span className="text-[11px] font-normal text-[var(--text-secondary)]">(Optional)</span>
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mb-2">
                  E.g., class times, lunch break, recurring obligations.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-[var(--text-secondary)] mb-1 block">Start Time</label>
                    <input
                      type="time"
                      value={unavailableStart}
                      onChange={(e) => {
                        setUnavailableStart(e.target.value);
                        setError("");
                      }}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-[var(--text-secondary)] mb-1 block">End Time</label>
                    <input
                      type="time"
                      value={unavailableEnd}
                      onChange={(e) => {
                        setUnavailableEnd(e.target.value);
                        setError("");
                      }}
                      className="w-full rounded-xl border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm outline-none transition focus:border-[var(--accent)] text-[var(--text-primary)]"
                    />
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleAddUnavailableBlock}
                    className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    + Add another block
                  </button>
                  {unavailableBlocks.length > 0 && (
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {unavailableBlocks.length} block{unavailableBlocks.length === 1 ? "" : "s"} added
                    </span>
                  )}
                </div>
                {unavailableBlocks.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {unavailableBlocks.map((b, idx) => (
                      <span
                        key={`${b.start}-${b.end}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-main)] border border-[var(--border-color)] px-2.5 py-0.5 text-[11px] text-[var(--text-primary)]"
                      >
                        {b.start}–{b.end}
                        <button
                          type="button"
                          onClick={() => setUnavailableBlocks((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Remove unavailable block ${b.start} to ${b.end}`}
                          className="text-[var(--text-secondary)] hover:text-red-500 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Max Work Hours */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2 mb-1">
                  <WorkRoundedIcon className="text-[var(--text-secondary)]" fontSize="small" />
                  Maximum work capacity per day
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)] mb-4">
                  How many hours can you dedicate to working on tasks in a single day?
                </p>
                <div className="flex flex-col items-center justify-center py-6">
                  <div className="flex items-center gap-3 w-full max-w-xs">
                    <input
                      type="range"
                      min="1"
                      max="16"
                      value={workHours}
                      onChange={(e) => setWorkHours(Number(e.target.value))}
                      aria-label="Maximum work hours per day"
                      className="flex-1 min-w-0 accent-[var(--accent)] cursor-pointer"
                    />
                    <span className="text-2xl font-bold w-12 text-center text-[var(--accent)]">
                      {workHours}h
                    </span>
                  </div>
                  <p className="text-[10px] text-[var(--text-secondary)] mt-3">
                    Recommended: 6-8 hours for optimal focus and preventing burnout.
                  </p>
                  <div className="mt-4 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3 text-[11px] text-[var(--text-secondary)] space-y-1">
                    <p className="font-semibold text-[var(--text-primary)]">Scheduling Summary (Next 7 Days)</p>
                    <p>Sleep: {sleepStart} – {sleepEnd} · Max work: {workHours}h/day</p>
                    <p className="text-[10px]">Replaces existing [AI Scheduled] slots over the next 7 days.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Soothing Loader */}
          {step === 3 && (
            <div className="flex flex-col items-center justify-center flex-1 py-8 relative">
              {/* Pulsing Central Core */}
              <div className="relative flex items-center justify-center w-24 h-24 mb-6">
                <div className="absolute inset-0 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 animate-ping opacity-75" />
                <div className="absolute w-16 h-16 rounded-full bg-gradient-to-tr from-[var(--accent)] to-cyan-400 opacity-20 blur-md animate-pulse" />
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[var(--accent)] text-white shadow-lg relative z-10 animate-pulse">
                  <AutoAwesomeRoundedIcon fontSize="medium" className="animate-spin-slow" />
                </div>
              </div>
              <p className="text-sm font-bold text-center text-[var(--text-primary)]">
                AI Scheduling in Progress
              </p>
              <p className="text-xs text-center text-[var(--text-secondary)] mt-2 max-w-[80%] animate-pulse">
                {statusText}
              </p>
              <button
                type="button"
                onClick={handleCancelRun}
                className="mt-6 rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Footer Controls */}
          {step !== 3 && (
            <div className="mt-8 flex justify-between border-t border-[var(--border-color)] pt-4">
              {step === 2 ? (
                <button
                  onClick={handleBack}
                  className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowBackRoundedIcon fontSize="inherit" /> Back
                </button>
              ) : (
                <div />
              )}

              {step === 1 ? (
                <button
                  onClick={handleNext}
                  className="rounded-xl bg-[var(--accent)] text-white px-5 py-2.5 text-xs font-semibold hover:bg-[var(--accent)]/95 transition flex items-center gap-1.5 ml-auto cursor-pointer"
                >
                  Next <ArrowForwardRoundedIcon fontSize="inherit" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  className="rounded-xl bg-[var(--accent)] text-white px-5 py-2.5 text-xs font-semibold hover:bg-[var(--accent)]/95 transition flex items-center gap-1.5 ml-auto cursor-pointer"
                >
                  Solve Schedule ✨
                </button>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
