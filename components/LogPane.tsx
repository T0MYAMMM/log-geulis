"use client";

import { useMemo } from "react";

import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useFileContent } from "@/hooks/useFileContent";
import { useTail } from "@/hooks/useTail";
import { filterEntries } from "@/lib/filter";
import { useAppStore } from "@/store/useAppStore";
import { useAnalyzeStore } from "@/store/useAnalyzeStore";
import type { LogEntry, TimeRange } from "@/lib/types";

import { LockToggle } from "./LockToggle";
import { LogViewer } from "./LogViewer";
import { PaneToolbar } from "./PaneToolbar";
import { RefreshPicker } from "./RefreshPicker";
import { SortToggle } from "./SortToggle";
import { TimePicker } from "./TimePicker";

interface PaneProps {
  paneId: "A" | "B";
  /** True when split view is on — surfaces the lock toggle next to the
   *  TimePicker.  Hidden in single-pane mode since there's nothing to
   *  sync against. */
  splitVisible?: boolean;
}

/** Pasted/uploaded logs aren't time-windowed — show every parsed entry. */
const OPEN_RANGE: TimeRange = { from: "", to: "" };

/**
 * One pane = toolbar + viewer.
 *
 * A pane is backed by EITHER a live server file (`filePath`) — fetched +
 * live-tailed + auto-refreshed — OR a pasted/uploaded source held in the
 * browser (`pastedSourceId`), whose entries come straight from the analyze
 * store with no network. The source is chosen in the right-hand source
 * panel; this component just renders whichever is active.
 */
export function LogPane({ paneId, splitVisible = false }: PaneProps) {
  const filePath = useAppStore((s) => s.panes[paneId].filePath);
  const pastedSourceId = useAppStore((s) => s.panes[paneId].pastedSourceId);
  const levelFilters = useAppStore((s) => s.panes[paneId].levelFilters);
  const search = useAppStore((s) => s.panes[paneId].search);
  const timeRange = useAppStore((s) => s.panes[paneId].timeRange);
  const refreshIntervalMs = useAppStore((s) => s.panes[paneId].refreshIntervalMs);
  const sortDirection = useAppStore((s) => s.panes[paneId].sortDirection);
  const logRoot = useAppStore((s) => s.logRoot);

  const pastedSource = useAnalyzeStore((s) =>
    pastedSourceId ? s.sources.find((src) => src.id === pastedSourceId) ?? null : null,
  );
  const isPasted = pastedSource !== null;

  // When a pasted source is active, the file hooks run with `null` so they
  // stay inert (hooks must still be called unconditionally).
  const liveFilePath = isPasted ? null : filePath;
  const { entries: fetched, loading, error, refresh, appendEntries } = useFileContent(
    liveFilePath,
    logRoot,
  );
  const status = useTail(
    liveFilePath,
    logRoot,
    (entry: LogEntry) => appendEntries([entry]),
    !!liveFilePath,
  );
  useAutoRefresh(!!liveFilePath, refreshIntervalMs, refresh);

  const entries = isPasted ? pastedSource!.entries : fetched;
  const effectiveRange = isPasted ? OPEN_RANGE : timeRange;
  const label = isPasted ? pastedSource!.name : filePath;
  const hasSelection = isPasted || !!filePath;

  const visibleCount = useMemo(
    () =>
      filterEntries(entries, { levelFilters, search, timeRange: effectiveRange }).length,
    [entries, levelFilters, search, effectiveRange],
  );

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      <PaneToolbar
        paneId={paneId}
        label={label}
        kindBadge={isPasted ? "pasted" : "live"}
        visibleCount={visibleCount}
        totalCount={entries.length}
        liveDotKind={!hasSelection ? "idle" : isPasted ? "idle" : status}
        extras={
          <>
            <SortToggle paneId={paneId} />
            {isPasted ? null : (
              <>
                <TimePicker paneId={paneId} />
                {splitVisible ? <LockToggle /> : null}
                <RefreshPicker paneId={paneId} onManualRefresh={refresh} />
              </>
            )}
          </>
        }
      />
      {!hasSelection ? (
        <Empty>Pick a file or a pasted source in the panel on the right.</Empty>
      ) : !isPasted && loading && entries.length === 0 ? (
        <Empty>Loading {filePath}…</Empty>
      ) : !isPasted && error ? (
        <Empty error>{error}</Empty>
      ) : (
        <LogViewer
          entries={entries}
          levelFilters={levelFilters}
          search={search}
          timeRange={effectiveRange}
          sortDirection={sortDirection}
        />
      )}
    </section>
  );
}

function Empty({
  children,
  error,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div className="grid flex-1 place-items-center p-8 text-center">
      <p className={`text-sm ${error ? "text-error" : "text-muted"}`}>{children}</p>
    </div>
  );
}
