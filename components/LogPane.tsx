"use client";

import { useMemo } from "react";

import { useAutoRefresh } from "@/hooks/useAutoRefresh";
import { useFileContent } from "@/hooks/useFileContent";
import { useTail } from "@/hooks/useTail";
import { filterEntries } from "@/lib/filter";
import { useAppStore } from "@/store/useAppStore";
import type { LogEntry } from "@/lib/types";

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

/**
 * One pane = toolbar + viewer.  Owns the file fetch + live tail for the
 * file selected in `panes[paneId]`, plus the time-range filter and
 * auto-refresh tick.
 */
export function LogPane({ paneId, splitVisible = false }: PaneProps) {
  const filePath = useAppStore((s) => s.panes[paneId].filePath);
  const levelFilters = useAppStore((s) => s.panes[paneId].levelFilters);
  const search = useAppStore((s) => s.panes[paneId].search);
  const timeRange = useAppStore((s) => s.panes[paneId].timeRange);
  const refreshIntervalMs = useAppStore((s) => s.panes[paneId].refreshIntervalMs);
  const sortDirection = useAppStore((s) => s.panes[paneId].sortDirection);
  const logRoot = useAppStore((s) => s.logRoot);

  const {
    entries,
    loading,
    error,
    refresh,
    appendEntries,
  } = useFileContent(filePath, logRoot);

  const status = useTail(
    filePath,
    logRoot,
    (entry: LogEntry) => appendEntries([entry]),
    !!filePath,
  );

  useAutoRefresh(!!filePath, refreshIntervalMs, refresh);

  const visibleCount = useMemo(
    () => filterEntries(entries, { levelFilters, search, timeRange }).length,
    [entries, levelFilters, search, timeRange],
  );

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col">
      <PaneToolbar
        paneId={paneId}
        filePath={filePath}
        visibleCount={visibleCount}
        totalCount={entries.length}
        liveDotKind={!filePath ? "idle" : status}
        extras={
          <>
            <SortToggle paneId={paneId} />
            <TimePicker paneId={paneId} />
            {splitVisible ? <LockToggle /> : null}
            <RefreshPicker paneId={paneId} onManualRefresh={refresh} />
          </>
        }
      />
      {!filePath ? (
        <Empty>Select a file in the sidebar.</Empty>
      ) : loading && entries.length === 0 ? (
        <Empty>Loading {filePath}…</Empty>
      ) : error ? (
        <Empty error>{error}</Empty>
      ) : (
        <LogViewer
          entries={entries}
          levelFilters={levelFilters}
          search={search}
          timeRange={timeRange}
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
