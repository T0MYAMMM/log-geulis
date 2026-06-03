"use client";

import { useAppStore } from "@/store/useAppStore";

interface SortToggleProps {
  paneId: "A" | "B";
}

/**
 * Per-pane timestamp sort direction.
 *
 *   ↑ Oldest first  (asc, default — matches `tail`/`less` and the on-disk order)
 *   ↓ Newest first  (desc — live-dashboard view, new lines appear on top)
 *
 * Sort is purely a viewing preference: it doesn't sync with the
 * time-range lock and it doesn't affect the visible-count badge.
 */
export function SortToggle({ paneId }: SortToggleProps) {
  const direction = useAppStore((s) => s.panes[paneId].sortDirection);
  const setDirection = useAppStore((s) => s.setPaneSortDirection);

  const isDesc = direction === "desc";
  return (
    <button
      type="button"
      onClick={() => setDirection(paneId, isDesc ? "asc" : "desc")}
      className="flex items-center gap-1 rounded border border-border bg-bg px-2 py-1 text-[11px] font-medium text-fg hover:bg-bg-3"
      title={
        isDesc
          ? "Newest first — click for oldest first"
          : "Oldest first — click for newest first"
      }
      aria-label="Toggle sort order"
    >
      <span aria-hidden>{isDesc ? "↓" : "↑"}</span>
      <span>{isDesc ? "Newest" : "Oldest"}</span>
    </button>
  );
}
