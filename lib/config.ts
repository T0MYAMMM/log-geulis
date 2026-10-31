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

/** Like envInt but allows an explicit 0 (used to *disable* a retention bound). */
function envIntMin0(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw == null || raw === "") return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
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
    appTitle: process.env.APP_TITLE ?? "log-geulis",
    initialLines: envInt("INITIAL_LINES", 2000),
    tailPollIntervalMs: envInt("TAIL_POLL_INTERVAL_MS", 500),
  };
}

/**
 * Non-secret knobs for the remote ingest endpoint.  Token configuration
 * lives in lib/ingest/auth.ts (read straight from env) so secrets never
 * pass through the client-facing settings response.
 */
export interface IngestSettings {
  /** Reject a single request body larger than this (bytes). */
  maxBatchBytes: number;
  /** Concurrent in-flight ingests before returning 429. */
  maxInFlight: number;
  /** Drop day-partitions older than this; 0 disables age pruning. */
  retentionMaxAgeDays: number;
  /** Evict oldest partitions past this total; 0 disables the size cap. */
  retentionMaxTotalBytes: number;
  /** Minimum gap between background retention sweeps (ms). */
  retentionSweepIntervalMs: number;
}

export function getIngestSettings(): IngestSettings {
  return {
    maxBatchBytes: envInt("INGEST_MAX_BATCH_BYTES", 5_000_000),
    maxInFlight: envInt("INGEST_MAX_IN_FLIGHT", 32),
    retentionMaxAgeDays: envIntMin0("INGEST_RETENTION_MAX_AGE_DAYS", 14),
    retentionMaxTotalBytes: envIntMin0(
      "INGEST_RETENTION_MAX_TOTAL_BYTES",
      10 * 1024 * 1024 * 1024, // 10 GiB
    ),
    retentionSweepIntervalMs: envInt("INGEST_RETENTION_SWEEP_INTERVAL_MS", 3_600_000),
  };
}
