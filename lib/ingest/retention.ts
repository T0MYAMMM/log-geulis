/**
 * Retention sweeper for the central log root.
 *
 * The viewer host accumulates every remote's logs, so we bound disk two
 * ways, both at *whole-day partition* granularity (`{host}/{date}` — or the
 * legacy `{date}` at the root):
 *
 *   1. age   — drop partitions whose date is older than `maxAgeDays`.
 *   2. size  — if the total still exceeds `maxTotalBytes`, evict oldest
 *              partitions first until back under the ceiling.
 *
 * Dates compare lexicographically (YYYY-MM-DD sorts), using the server's
 * local calendar day. Either bound is disabled by passing null.
 */

import fs from "node:fs/promises";
import path from "node:path";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface RetentionPolicy {
  maxAgeDays: number | null;
  maxTotalBytes: number | null;
}

/** One day-partition: its directory, owning host, date, and byte size. */
export interface PartitionInfo {
  abs: string;
  host: string; // "local" for a legacy date dir directly under root
  date: string;
  bytes: number;
}

export interface SweepResult {
  removed: PartitionInfo[];
  removedBytes: number;
}

/** Recursively sum the size of all files under `dir`. */
async function dirSize(dir: string): Promise<number> {
  let total = 0;
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      total += await dirSize(abs);
    } else if (entry.isFile()) {
      try {
        total += (await fs.stat(abs)).size;
      } catch {
        /* raced deletion — ignore */
      }
    }
  }
  return total;
}

/** Format a Date as a local YYYY-MM-DD calendar day. */
function localDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Enumerate every day-partition under `root`, across both the host-prefixed
 * (`{host}/{date}`) and legacy (`{date}`) layouts.
 */
export async function listPartitions(root: string): Promise<PartitionInfo[]> {
  const out: PartitionInfo[] = [];
  let top: import("node:fs").Dirent[];
  try {
    top = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of top) {
    if (!entry.isDirectory()) continue;
    const abs = path.join(root, entry.name);
    if (DATE_RE.test(entry.name)) {
      // Legacy: a date directory directly under the root.
      out.push({ abs, host: "local", date: entry.name, bytes: await dirSize(abs) });
      continue;
    }
    // Otherwise a host directory: its date children are the partitions.
    let dates: import("node:fs").Dirent[];
    try {
      dates = await fs.readdir(abs, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const d of dates) {
      if (d.isDirectory() && DATE_RE.test(d.name)) {
        const dateAbs = path.join(abs, d.name);
        out.push({ abs: dateAbs, host: entry.name, date: d.name, bytes: await dirSize(dateAbs) });
      }
    }
  }
  return out;
}

/** Remove a partition directory and prune its host dir if now empty. */
async function removePartition(root: string, p: PartitionInfo): Promise<void> {
  await fs.rm(p.abs, { recursive: true, force: true });
  if (p.host !== "local") {
    const hostDir = path.join(root, p.host);
    try {
      const remaining = await fs.readdir(hostDir);
      if (remaining.length === 0) await fs.rmdir(hostDir);
    } catch {
      /* host dir already gone or non-empty — fine */
    }
  }
}

/**
 * Apply the retention policy to `root`.  `now` is injectable so age pruning
 * is deterministic under test.
 */
export async function sweep(
  root: string,
  policy: RetentionPolicy,
  now: Date = new Date(),
): Promise<SweepResult> {
  let partitions = await listPartitions(root);
  const removed: PartitionInfo[] = [];

  // 1. Age — drop anything older than the cutoff day.
  if (policy.maxAgeDays != null && policy.maxAgeDays > 0) {
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - policy.maxAgeDays);
    const cutoffDay = localDay(cutoff);
    const survivors: PartitionInfo[] = [];
    for (const p of partitions) {
      if (p.date < cutoffDay) {
        await removePartition(root, p);
        removed.push(p);
      } else {
        survivors.push(p);
      }
    }
    partitions = survivors;
  }

  // 2. Size — evict oldest-first until under the ceiling.
  if (policy.maxTotalBytes != null && policy.maxTotalBytes > 0) {
    let total = partitions.reduce((sum, p) => sum + p.bytes, 0);
    if (total > policy.maxTotalBytes) {
      // Oldest first: by date, then host for a stable order.
      const oldest = [...partitions].sort(
        (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.host < b.host ? -1 : 1),
      );
      for (const p of oldest) {
        if (total <= policy.maxTotalBytes) break;
        await removePartition(root, p);
        removed.push(p);
        total -= p.bytes;
      }
    }
  }

  return { removed, removedBytes: removed.reduce((s, p) => s + p.bytes, 0) };
}

// ── Throttled background trigger ─────────────────────────────────────────────

let lastSweep = 0;
let sweepInFlight = false;

/**
 * Fire a sweep in the background, at most once per `minIntervalMs`.  Safe to
 * call from the ingest hot path: it never throws and never blocks the
 * response.  `nowMs` is injectable for tests.
 */
export function maybeSweep(
  root: string,
  policy: RetentionPolicy,
  minIntervalMs: number,
  nowMs: number = Date.now(),
): boolean {
  if (sweepInFlight) return false;
  if (nowMs - lastSweep < minIntervalMs) return false;
  lastSweep = nowMs;
  sweepInFlight = true;
  void sweep(root, policy)
    .catch((e) => console.error("[ingest] retention sweep failed:", e))
    .finally(() => {
      sweepInFlight = false;
    });
  return true;
}
