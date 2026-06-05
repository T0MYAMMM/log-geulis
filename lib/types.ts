/**
 * Shared types between server and client.
 *
 * Keeping these in one place means the API route handlers and the React
 * components agree on the wire shape without a code-generation step.
 */

export const LOG_LEVELS = [
  "DEBUG",
  "INFO",
  "WARNING",
  "ERROR",
  "CRITICAL",
] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

/** A parsed log entry — possibly spanning multiple physical lines. */
export interface LogEntry {
  timestamp: string;            // ISO 8601 string (with ms + offset)
  level: LogLevel;
  module: string;
  message: string;              // first physical line of the message
  continuations: string[];      // subsequent indented lines (tracebacks)
  line_no: number;              // 1-based line number of the first physical line
}

/** File metadata returned by /api/files. */
export interface FileMeta {
  path: string;                 // relative to root, forward slashes
  name: string;                 // leaf filename
  date: string | null;          // YYYY-MM-DD when the layout matches
  hour: string | null;          // HH when the layout matches
  size: number;                 // bytes
  mtime: number;                // seconds since epoch
}

/** Response from /api/files. */
export interface FilesResponse {
  root: string;
  files: FileMeta[];
}

/** Response from /api/files/[...path]. */
export interface FileContentResponse {
  path: string;
  size: number;
  mtime: number;
  starting_line_no: number;
  entries: LogEntry[];
}

/** Response from /api/settings. */
export interface SettingsResponse {
  default_log_dir: string;
  default_log_dir_exists: boolean;
  app_title: string;
  initial_lines: number;
  tail_poll_interval_ms: number;
}

/**
 * Time range bounds.  A bound is either:
 *   - an absolute ISO timestamp ("2026-05-28T17:00:00.000+07:00"), or
 *   - a relative expression ("now", "now-1h", "now-30m", "now-7d").
 *
 * The client resolves relative expressions just-in-time so "now" tracks
 * the wall clock for live tail.
 */
export interface TimeRange {
  from: string;
  to: string;
}

/** Auto-refresh interval choices, in milliseconds.  0 = off. */
export const REFRESH_INTERVALS = [
  { label: "Off", ms: 0 },
  { label: "5s", ms: 5_000 },
  { label: "10s", ms: 10_000 },
  { label: "30s", ms: 30_000 },
  { label: "1m", ms: 60_000 },
  { label: "5m", ms: 300_000 },
] as const;

export type RefreshIntervalMs = (typeof REFRESH_INTERVALS)[number]["ms"];

/**
 * Direction the viewer renders entries in.
 *   - "asc"  — oldest first (file order, matches `tail`/`less`)
 *   - "desc" — newest first (typical live-dashboard view)
 */
export type SortDirection = "asc" | "desc";

/** Per-pane state in the split view. */
export interface PaneState {
  id: "A" | "B";
  /**
   * The pane's data source. A pane shows EITHER a live server file
   * (`filePath`) OR an in-browser pasted/uploaded source (`pastedSourceId`)
   * — never both. Selecting one clears the other.
   */
  filePath: string | null;       // null until the user picks a server file
  pastedSourceId: string | null; // null unless a pasted/uploaded source is active
  levelFilters: Record<LogLevel, boolean>;
  search: string;
  timeRange: TimeRange;
  refreshIntervalMs: RefreshIntervalMs;
  sortDirection: SortDirection;
}
