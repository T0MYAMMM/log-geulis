"use client";

import { useEffect } from "react";

import { useAppStore } from "@/store/useAppStore";
import { themeGroup } from "@/lib/themes";

/**
 * Navbar theme quick-toggle.
 *
 * Flips between the editorial light/dark pair; the full theme gallery
 * lives in Settings. The initial theme is applied to <html> pre-paint by
 * the inline script in app/layout.tsx (no FOUC); this mirrors any later
 * change back onto the document.
 */
export function ThemeToggle() {
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const isDark = themeGroup(theme) === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="grid h-7 w-8 place-items-center rounded border border-border text-fg hover:bg-bg-3"
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-label="Toggle theme"
    >
      <span aria-hidden>{isDark ? "☀" : "🌙"}</span>
    </button>
  );
}
