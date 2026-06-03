/**
 * Server-side env-driven settings.  Imported only by API route handlers.
 *
 * Defaults assume the docker-compose layout:
 *   - LOG_DIR=/app/data/logs (mounted from ./data/logs on the host)
 *   - PORT=8989
 */

import path from "node:path";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export interface Settings {
  /** Absolute default log directory.  Sidebar starts here. */
  defaultLogDir: string;
  /** Window title + header brand. */
  appTitle: string;
  /** Max physical lines fetched on a single file open. */
  initialLines: number;
  /** Filesystem poll cadence for SSE tail, in milliseconds. */
  tailPollIntervalMs: number;
}

export function getSettings(): Settings {
  const defaultLogDir = path.resolve(
    process.env.LOG_DIR ?? "/app/data/logs",
  );
  return {
    defaultLogDir,
    appTitle: process.env.APP_TITLE ?? "Log Visualizer",
    initialLines: envInt("INITIAL_LINES", 2000),
    tailPollIntervalMs: envInt("TAIL_POLL_INTERVAL_MS", 500),
  };
}
