"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef } from "react";

import { applySort, filterEntries } from "@/lib/filter";
import { useAppStore } from "@/store/useAppStore";
import type {
  LogEntry,
  LogLevel,
  SortDirection,
  TimeRange,
} from "@/lib/types";

import { LogEntryRowMemo } from "./LogEntry";

interface ViewerProps {
  entries: LogEntry[];
  levelFilters: Record<LogLevel, boolean>;
  search: string;
  timeRange: TimeRange;
  sortDirection: SortDirection;
}

/**
 * Virtualized log viewer.
 *
 *   - Variable-height rows (continuations make some rows taller) — handled
 *     via @tanstack/react-virtual's measureElement.
 *   - Auto-scroll target follows the sort direction:
 *       * asc  → scroll to bottom when a new entry arrives and the user
 *                is pinned to the bottom.
 *       * desc → scroll to top when a new entry arrives and the user is
 *                pinned to the top.
 *     In either case the user stays put if they've scrolled into history.
 *   - Toggling the sort direction jumps to the "newest" end so the user
 *     immediately sees what they asked for.
 *   - Ctrl+wheel adjusts the zoom (works anywhere in the viewer).
 */
export function LogViewer({
  entries,
  levelFilters,
  search,
  timeRange,
  sortDirection,
}: ViewerProps) {
  const bumpFontSize = useAppStore((s) => s.bumpLogFontSize);
  const parentRef = useRef<HTMLDivElement>(null);

  const visible = useMemo(
    () =>
      applySort(
        filterEntries(entries, { levelFilters, search, timeRange }),
        sortDirection,
      ),
    [entries, levelFilters, search, timeRange, sortDirection],
  );

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 22,
    overscan: 12,
    measureElement: (el) => el.getBoundingClientRect().height,
  });

  // Auto-scroll on append, if pinned to the "newest" end.
  const lastCount = useRef(visible.length);
  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    if (visible.length > lastCount.current) {
      if (sortDirection === "desc") {
        const nearTop = el.scrollTop < 80;
        if (nearTop) {
          requestAnimationFrame(() => {
            el.scrollTop = 0;
          });
        }
      } else {
        const nearBottom =
          el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        if (nearBottom) {
          requestAnimationFrame(() => {
            el.scrollTop = el.scrollHeight;
          });
        }
      }
    }
    lastCount.current = visible.length;
  }, [visible.length, sortDirection]);

  // When the user flips the sort, jump to the newest end so the change is
  // visible without manual scrolling.
  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = sortDirection === "desc" ? 0 : el.scrollHeight;
    });
  }, [sortDirection]);

  function onWheel(e: React.WheelEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    bumpFontSize(e.deltaY < 0 ? 1 : -1);
  }

  return (
    <div
      ref={parentRef}
      onWheel={onWheel}
      className="log-viewer flex-1 overflow-auto"
    >
      <div
        style={{
          height: virtualizer.getTotalSize(),
          position: "relative",
        }}
      >
        {virtualizer.getVirtualItems().map((vi) => {
          const entry = visible[vi.index];
          return (
            <div
              key={vi.key}
              data-index={vi.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${vi.start}px)`,
              }}
            >
              <LogEntryRowMemo entry={entry} search={search} />
            </div>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <div className="grid h-full place-items-center text-muted">
          <p className="text-xs">No entries match the current filters.</p>
        </div>
      ) : null}
    </div>
  );
}
