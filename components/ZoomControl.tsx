"use client";

import { useEffect } from "react";

import { useAppStore } from "@/store/useAppStore";

/**
 * Terminal-zoom control.
 *
 * Adjusts the `--log-font-size` CSS variable so only the log viewer area
 * resizes — the chrome (header, sidebar) stays at its native size.  Three
 * input methods, all routed through the same store action:
 *
 *   - Buttons:    -, default, +
 *   - Keyboard:   Ctrl/Cmd + plus, Ctrl/Cmd + minus, Ctrl/Cmd + 0
 *   - Wheel:      Ctrl + scroll over the log viewer (handled in LogViewer)
 */
export function ZoomControl() {
  const fontSize = useAppStore((s) => s.logFontSize);
  const bump = useAppStore((s) => s.bumpLogFontSize);
  const setFontSize = useAppStore((s) => s.setLogFontSize);

  useEffect(() => {
    document.documentElement.style.setProperty("--log-font-size", `${fontSize}px`);
  }, [fontSize]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        bump(1);
      } else if (e.key === "-") {
        e.preventDefault();
        bump(-1);
      } else if (e.key === "0") {
        e.preventDefault();
        setFontSize(12);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bump, setFontSize]);

  return (
    <div className="flex items-center gap-1 rounded border border-border bg-bg p-0.5">
      <button
        type="button"
        onClick={() => bump(-1)}
        className="h-6 w-6 rounded text-sm text-fg hover:bg-bg-3"
        title="Zoom out (Ctrl -)"
        aria-label="Decrease log font size"
      >
        −
      </button>
      <button
        type="button"
        onClick={() => setFontSize(12)}
        className="h-6 min-w-[2.25rem] rounded px-1 text-xs text-muted hover:bg-bg-3"
        title="Reset zoom (Ctrl 0)"
      >
        {fontSize}px
      </button>
      <button
        type="button"
        onClick={() => bump(1)}
        className="h-6 w-6 rounded text-sm text-fg hover:bg-bg-3"
        title="Zoom in (Ctrl +)"
        aria-label="Increase log font size"
      >
        +
      </button>
    </div>
  );
}
