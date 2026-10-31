/**
 * Filesystem discovery for the log root.
 *
 * The layout the visualizer expects is `{root}/{YYYY-MM-DD}/{HH}/*.log`.
 * Files that don't fit that shape are still surfaced; the `date` and
 * `hour` fields just come back as `null`.
 */

import fs from "node:fs/promises";
import path from "node:path";

import type { FileMeta } from "./types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_RE = /^\d{2}$/;

/** Where a file sits in the partition tree, derived from its relative path. */
export interface PathClassification {
  host: string;          // "local" for the legacy layout, else the host segment
  date: string | null;   // YYYY-MM-DD when the layout matches
  hour: string | null;   // HH when the layout matches
}

/**
 * Classify a file's relative path (forward-slash parts, including the leaf
 * filename) into host / date / hour.
 *
 * Two layouts coexist with no migration:
 *   - legacy / local: `{date}/{hour}/…/file.log`  → host = "local"
 *   - host-prefixed:   `{host}/{date}/{hour}/…/file.log`
 *
 * The discriminator is `parts[0]`: a date there means the legacy layout,
 * anything else is treated as a host segment.  Files that don't fit either
 * shape still surface, just with null date/hour (and host "local" when there
 * is no leading directory to read a host from).
 */
export function classifyPath(parts: string[]): PathClassification {
  if (parts.length <= 1) {
    return { host: "local", date: null, hour: null };
  }
  if (DATE_RE.test(parts[0])) {
    const date = parts.length >= 3 ? parts[0] : null;
    const hour = parts.length >= 3 && HOUR_RE.test(parts[1]) ? parts[1] : null;
    return { host: "local", date, hour };
  }
  const date = parts.length >= 4 && DATE_RE.test(parts[1]) ? parts[1] : null;
  const hour = parts.length >= 4 && HOUR_RE.test(parts[2]) ? parts[2] : null;
  return { host: parts[0], date, hour };
}

/**
 * Reject path traversal — the resolved candidate must sit under `root`.
 * Used for every fs read because the `?root=` query lets the client
 * pick any directory in the container's view.
 */
export function safeResolve(root: string, relpath: string): string {
  const rootAbs = path.resolve(root);
  const candidate = path.resolve(rootAbs, relpath);
  if (candidate !== rootAbs && !candidate.startsWith(rootAbs + path.sep)) {
    throw new Error(`Path escapes log root: ${relpath}`);
  }
  return candidate;
}

/** Recursively walk *dir* yielding absolute file paths. */
async function* walk(dir: string): AsyncGenerator<string> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(abs);
    } else if (entry.isFile() && entry.name.endsWith(".log")) {
      yield abs;
    }
  }
}

/** Return every `*.log` under `root`, newest first. */
export async function scanLogFiles(root: string): Promise<FileMeta[]> {
  const rootAbs = path.resolve(root);
  const entries: FileMeta[] = [];
  for await (const abs of walk(rootAbs)) {
    const rel = path.relative(rootAbs, abs).split(path.sep).join("/");
    const { host, date, hour } = classifyPath(rel.split("/"));
    let stat: import("node:fs").Stats;
    try {
      stat = await fs.stat(abs);
    } catch {
      continue;
    }
    entries.push({
      path: rel,
      name: path.basename(abs),
      host,
      date,
      hour,
      size: stat.size,
      mtime: stat.mtimeMs / 1000,
    });
  }
  entries.sort((a, b) => b.mtime - a.mtime);
  return entries;
}

/** Return (lines, startingLineNo) for the last `maxLines` of `absPath`. */
export async function readTail(
  absPath: string,
  maxLines: number,
): Promise<{ lines: string[]; startingLineNo: number }> {
  const content = await fs.readFile(absPath, { encoding: "utf-8" });
  // Use the trailing-newline-aware split so a final \n doesn't produce
  // a spurious empty entry.
  const all = content.endsWith("\n")
    ? content.slice(0, -1).split("\n")
    : content.split("\n");
  if (all.length <= maxLines) {
    return { lines: all, startingLineNo: 1 };
  }
  const tail = all.slice(all.length - maxLines);
  const startingLineNo = all.length - maxLines + 1;
  return { lines: tail, startingLineNo };
}

/** Total physical line count — cheap newline scan. */
export async function countLines(absPath: string): Promise<number> {
  const buf = await fs.readFile(absPath);
  let count = 0;
  for (const byte of buf) {
    if (byte === 0x0a) count += 1;
  }
  return count;
}
