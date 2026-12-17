"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

const ThemeContext = createContext(null);
const emptySubscribe = () => () => {};

export const ACCENT_PRESETS = {
  purple: { light: "#7c3aed", dark: "#8b5cf6", name: "Helix Purple" },
  blue: { light: "#2563eb", dark: "#60a5fa", name: "Ocean Blue" },
  green: { light: "#16a34a", dark: "#4ade80", name: "Forest Green" },
  orange: { light: "#ea580c", dark: "#f97316", name: "Sunset Orange" },
  red: { light: "#dc2626", dark: "#f87171", name: "Crimson Red" },
  pink: { light: "#db2777", dark: "#f472b6", name: "Rose Pink" },
};

function getInitialDark() {
  if (typeof window === "undefined") return false;
  const stored = localStorage.getItem("theme");
  if (stored === "dark") return true;
  if (stored === "light") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
}

export const ThemeProvider = ({ children }) => {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const [dark, setDarkState] = useState(getInitialDark);
  const [fontSize, setFontSizeState] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("font-size") || "medium" : "medium"
  );
  const [accentPreset, setAccentPresetState] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("accent-preset") || "purple" : "purple"
  );
  const [customAccent, setCustomAccentState] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("custom-accent") || "" : ""
  );

  // Listen to OS color-scheme changes when user hasn't explicitly chosen a theme
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e) => {
      if (!localStorage.getItem("theme")) {
        setDarkState(e.matches);
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [dark]);

  // Apply font size class
  useEffect(() => {
    document.documentElement.classList.remove("font-size-small", "font-size-medium", "font-size-large");
    document.documentElement.classList.add(`font-size-${fontSize}`);
  }, [fontSize]);

  // Apply accent colors
  useEffect(() => {
    if (accentPreset === "custom" && customAccent) {
      document.documentElement.style.setProperty("--accent", customAccent);
    } else {
      const preset = ACCENT_PRESETS[accentPreset] || ACCENT_PRESETS.purple;
      const color = dark ? preset.dark : preset.light;
      document.documentElement.style.setProperty("--accent", color);
    }
  }, [accentPreset, customAccent, dark]);

  const setDark = (val) => {
    setDarkState((prev) => {
      const next = typeof val === "function" ? val(prev) : Boolean(val);
      if (typeof window !== "undefined") {
        localStorage.setItem("theme", next ? "dark" : "light");
      }
      return next;
    });
  };

  const setFontSize = (nextSize) => {
    setFontSizeState(nextSize);
    if (typeof window !== "undefined") {
      localStorage.setItem("font-size", nextSize);
    }
  };

  const setAccentPreset = (nextPreset) => {
    setAccentPresetState(nextPreset);
    if (typeof window !== "undefined") {
      localStorage.setItem("accent-preset", nextPreset);
    }
  };

  const setCustomAccent = (nextCustom) => {
    setCustomAccentState(nextCustom);
    if (typeof window !== "undefined") {
      localStorage.setItem("custom-accent", nextCustom);
    }
  };

  const toggleTheme = () => {
    setDark((prev) => !prev);
  };

  return (
    <ThemeContext.Provider
      value={{
        dark,
        setDark,
        toggleTheme,
        fontSize,
        setFontSize,
        accentPreset,
        setAccentPreset,
        customAccent,
        setCustomAccent,
        mounted
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
};

