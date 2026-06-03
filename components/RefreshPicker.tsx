"use client";

import { REFRESH_INTERVALS, type RefreshIntervalMs } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

interface RefreshPickerProps {
  paneId: "A" | "B";
  /** Manual refresh handler — fires the file content re-fetch immediately. */
  onManualRefresh: () => void;
}

/**
 * Auto-refresh interval dropdown + a manual ↻ button.
 *
 * The interval ticks the parent's `onManualRefresh` so it re-fetches the
 * file's parsed tail (the SSE live tail already streams appends, but the
 * tail offset can drift if writes happened before the connection opened).
 */
export function RefreshPicker({ paneId, onManualRefresh }: RefreshPickerProps) {
  const ms = useAppStore((s) => s.panes[paneId].refreshIntervalMs);
  const setMs = useAppStore((s) => s.setPaneRefreshInterval);

  return (
    <div className="flex items-stretch gap-0 overflow-hidden rounded border border-border bg-bg">
      <button
        type="button"
        onClick={onManualRefresh}
        className="px-2 text-fg hover:bg-bg-3"
        title="Refresh now"
        aria-label="Refresh now"
      >
        ↻
      </button>
      <select
        value={ms}
        onChange={(e) => setMs(paneId, Number(e.target.value) as RefreshIntervalMs)}
        className="border-l border-border bg-bg px-1.5 py-1 text-[11px] text-fg outline-none focus:bg-bg-2"
        title="Auto-refresh interval"
      >
        {REFRESH_INTERVALS.map((opt) => (
          <option key={opt.ms} value={opt.ms}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
