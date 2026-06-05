"use client";

import { useEffect } from "react";

import { useAppStore } from "@/store/useAppStore";

/**
 * Log-text size control (navbar).
 *
 * Adjusts ONLY the `--log-font-size` CSS variable so the log viewer text
 * resizes while the rest of the chrome stays put. Whole-website scaling is
 * a separate concern — see Settings → Interface scale, and the browser's
 * own Ctrl+± (which we intentionally leave alone here).
 *
 *   - Buttons:  -, default, +
 *   - Wheel:    Ctrl + scroll over the log viewer (handled in LogViewer)
 */
export function ZoomControl() {
  const fontSize = useAppStore((s) => s.logFontSize);
  const bump = useAppStore((s) => s.bumpLogFontSize);
  const setFontSize = useAppStore((s) => s.setLogFontSize);

  useEffect(() => {
    document.documentElement.style.setProperty("--log-font-size", `${fontSize}px`);
  }, [fontSize]);

  return (
    <div
      className="flex items-center gap-1 rounded border border-border bg-bg p-0.5"
      title="Log text size (viewer only)"
    >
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
