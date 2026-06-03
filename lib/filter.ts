/**
 * Shared client-side entry filter — used by LogPane to compute the
 * visible-count badge and by LogViewer to render the rows.  Keeping the
 * predicate in one place means the toolbar's "N of M" always matches the
 * rendered list.
 */

import { resolveBound } from "./time";
import type { LogEntry, LogLevel, SortDirection, TimeRange } from "./types";

export interface EntryFilters {
  levelFilters: Record<LogLevel, boolean>;
  search: string;
  timeRange: TimeRange;
  /** Reference instant for relative range bounds.  Defaults to Date.now(). */
  now?: number;
}

export function matchesFilters(entry: LogEntry, f: EntryFilters): boolean {
  if (!f.levelFilters[entry.level]) return false;

  const q = f.search.trim().toLowerCase();
  if (q && !entry.message.toLowerCase().includes(q) && !entry.module.toLowerCase().includes(q)) {
    return false;
  }

  const now = f.now ?? Date.now();
  const from = resolveBound(f.timeRange.from, now);
  const to = resolveBound(f.timeRange.to, now);
  // If either bound is unparseable, fail open — show the entry rather
  // than hide every row because of a typo in the picker.
  if (from === null || to === null) return true;

  const ts = Date.parse(entry.timestamp);
  if (Number.isNaN(ts)) return true;
  return ts >= from && ts <= to;
}

export function filterEntries(entries: LogEntry[], f: EntryFilters): LogEntry[] {
  return entries.filter((e) => matchesFilters(e, f));
}

/**
 * Render-order sort.
 *
 * Log files are written monotonically (writer appends), so the input array
 * is already in chronological order — `asc` is a no-op and `desc` is a
 * cheap O(n) reverse.  We deliberately avoid a comparator sort: it would
 * add log-n cost on every keystroke for no behavioural benefit.
 *
 * Caller decides whether to mutate or not; this helper always returns a
 * fresh array so React sees a new reference.
 */
export function applySort(entries: LogEntry[], direction: SortDirection): LogEntry[] {
  return direction === "asc" ? entries.slice() : entries.slice().reverse();
}
