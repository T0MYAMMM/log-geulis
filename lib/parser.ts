/**
 * Parser for the project-standard log format.
 *
 * Contract (see docs/LOG_FORMAT.md):
 *
 *     {ISO_TS} | {LEVEL} | {MODULE} | {MESSAGE}
 *
 * Lines that don't match are treated as continuations of the previous
 * entry — that's how multi-line tracebacks survive parsing.
 */

import { LOG_LEVELS, type LogEntry, type LogLevel } from "./types";

// We accept both ±HH:MM and ±HHMM offsets, plus the literal Z, and tolerate
// missing milliseconds for migration from older log shapes.
const TS_PATTERN =
  /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})/;

const LINE_RE = new RegExp(
  "^(" + TS_PATTERN.source + ")\\s*\\|\\s*" +
    "(" + LOG_LEVELS.join("|") + ")\\s*\\|\\s*" +
    "(\\S+)\\s*\\|\\s*" +
    "(.*)$",
);

export interface ParsedLine {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
}

/** Parse a single physical line; null when it isn't a standard-format entry. */
export function parseLine(line: string): ParsedLine | null {
  const stripped = line.replace(/\n$/, "");
  const m = LINE_RE.exec(stripped);
  if (!m) return null;
  return {
    timestamp: m[1],
    level: m[2] as LogLevel,
    module: m[3],
    message: m[4],
  };
}

/**
 * Yield `LogEntry` instances from an iterable of physical lines.
 *
 * Continuation lines — those that don't match LINE_RE — are attached to
 * the most recent entry's `continuations` array.  Lines before the first
 * parsable entry are dropped (no orphan continuations).
 */
export function parseLines(
  lines: Iterable<string>,
  options: { startingLineNo?: number } = {},
): LogEntry[] {
  const startingLineNo = options.startingLineNo ?? 1;
  const out: LogEntry[] = [];
  let current: LogEntry | null = null;
  let offset = 0;

  for (const raw of lines) {
    const line = raw.replace(/\n$/, "");
    const parsed = parseLine(line);
    if (parsed !== null) {
      if (current !== null) out.push(current);
      current = {
        timestamp: parsed.timestamp,
        level: parsed.level,
        module: parsed.module,
        message: parsed.message,
        continuations: [],
        line_no: startingLineNo + offset,
      };
    } else if (current !== null && line.trim().length > 0) {
      current.continuations.push(line);
    }
    offset += 1;
  }
  if (current !== null) out.push(current);
  return out;
}

/** Convenience: parse an entire text blob (splits on \n). */
export function parseText(text: string, startingLineNo = 1): LogEntry[] {
  return parseLines(text.split("\n"), { startingLineNo });
}
