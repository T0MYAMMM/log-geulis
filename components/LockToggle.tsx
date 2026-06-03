"use client";

import { useAppStore } from "@/store/useAppStore";

/**
 * Time-range sync lock.
 *
 * Toggling on synchronises both panes' time ranges + refresh intervals
 * and propagates further changes from either pane to the other.  Level
 * filters and search stay independent regardless — this is purely about
 * the "time controls" block, matching Grafana's mental model.
 */
export function LockToggle() {
  const locked = useAppStore((s) => s.timeLocked);
  const setLocked = useAppStore((s) => s.setTimeLocked);

  return (
    <button
      type="button"
      onClick={() => setLocked(!locked)}
      className={`flex items-center gap-1 rounded border px-1.5 py-1 text-[11px] font-medium ${
        locked
          ? "border-accent bg-accent-soft text-accent"
          : "border-border bg-bg text-muted hover:bg-bg-3"
      }`}
      title={
        locked
          ? "Time range synced across panes — click to unlock"
          : "Sync time range across panes"
      }
      aria-pressed={locked}
    >
      <span aria-hidden>{locked ? "🔗" : "⛓"}</span>
      <span>{locked ? "Synced" : "Sync"}</span>
    </button>
  );
}
