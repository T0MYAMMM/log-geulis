/**
 * Append-only writer for ingested remote log lines.
 *
 * Maps `(host, stream, line-timestamp)` onto the partition layout the
 * visualizer already understands:
 *
 *     {root}/{host}/{date}/{hour}/{stream}.log
 *
 * Two safety rules are non-negotiable here, because `host`/`stream` arrive
 * from the network:
 *   1. each path segment is validated against a strict charset, and
 *   2. the fully-resolved path is re-checked with `safeResolve` so nothing
 *      can traverse out of the log root.
 *
 * Records are partitioned by *their own* timestamp, not arrival time, so a
 * forwarder flushing a buffer after a connectivity gap files late lines into
 * the hour they actually happened.
 */

import fs from "node:fs/promises";
import path from "node:path";

import { safeResolve } from "../files";

/** One physical line plus the timestamp that decides its partition. */
export interface IngestRecord {
  /** ISO 8601 timestamp (offset-local); only the date/hour prefix is read. */
  timestamp: string;
  /** The full rendered standard-format line, without a trailing newline. */
  line: string;
}

export interface WriteResult {
  /** Number of physical lines appended. */
  written: number;
  /** Root-relative paths touched, forward-slashed. */
  files: string[];
}

// First char alphanumeric (rules out "." / ".." / leading-dot), then a
// conservative filename-safe set. No slashes, no whitespace, no pipes.
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_SEGMENT = 128;

const PARTITION_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):/;

/** Throw unless `value` is a safe single path segment for `kind`. */
export function assertSafeSegment(kind: string, value: string): void {
  if (value.length === 0 || value.length > MAX_SEGMENT || !SAFE_SEGMENT.test(value)) {
    throw new Error(
      `invalid ${kind} "${value}": must match [A-Za-z0-9][A-Za-z0-9._-]* (≤${MAX_SEGMENT} chars)`,
    );
  }
}

/** Derive the `{date, hour}` partition from a record's timestamp. */
export function partitionOf(timestamp: string): { date: string; hour: string } {
  const m = PARTITION_RE.exec(timestamp);
  if (!m) {
    throw new Error(`cannot derive partition from timestamp: ${timestamp}`);
  }
  return { date: m[1], hour: m[2] };
}

/**
 * Append `records` to the partition layout under `root`, grouping by the
 * hour each record belongs to so a batch that straddles an hour boundary
 * lands in the right files.  Returns the line count and files touched.
 */
export async function writeRecords(
  root: string,
  host: string,
  stream: string,
  records: IngestRecord[],
): Promise<WriteResult> {
  assertSafeSegment("host", host);
  assertSafeSegment("stream", stream);
  if (records.length === 0) return { written: 0, files: [] };

  // Group lines by relative partition path, preserving order within each.
  const byPartition = new Map<string, string[]>();
  for (const rec of records) {
    const { date, hour } = partitionOf(rec.timestamp);
    const rel = `${host}/${date}/${hour}/${stream}.log`;
    const bucket = byPartition.get(rel);
    if (bucket) bucket.push(rec.line);
    else byPartition.set(rel, [rec.line]);
  }

  let written = 0;
  for (const [rel, lines] of byPartition) {
    const abs = safeResolve(root, rel); // defense-in-depth; segments already checked
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.appendFile(abs, lines.join("\n") + "\n", { encoding: "utf-8" });
    written += lines.length;
  }

  return { written, files: [...byPartition.keys()] };
}
