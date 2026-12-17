"use client";
import { useTheme } from "@/context/ThemeContext";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";


const ThemeToggle = () => {
    const { dark, toggleTheme, mounted} = useTheme();
    if (!mounted) return null;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="flex items-center justify-center rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
    >
      {dark ? <DarkModeRoundedIcon /> : <WbSunnyRoundedIcon />}
    </button>
  );
};

export default ThemeToggle;
