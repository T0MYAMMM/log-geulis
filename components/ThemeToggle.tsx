"use client";

import { useEffect } from "react";

import { useAppStore } from "@/store/useAppStore";

/**
 * Theme toggle button.
 *
 * The initial theme is already applied to <html> by the inline script in
 * app/layout.tsx (no FOUC).  This component mirrors the persisted value
 * back onto the document whenever it changes via the store.
 */
export function ThemeToggle() {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="grid h-7 w-8 place-items-center rounded border border-border text-fg hover:bg-bg-3"
      title={isDark ? "Switch to light theme" : "Switch to dark (Dracula) theme"}
      aria-label="Toggle theme"
    >
      <span aria-hidden>{isDark ? "☀" : "🌙"}</span>
    </button>
  );
}
