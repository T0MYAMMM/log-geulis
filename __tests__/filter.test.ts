import { describe, expect, it } from "vitest";

import { applySort, filterEntries, matchesFilters } from "@/lib/filter";
import type { LogEntry, LogLevel, TimeRange } from "@/lib/types";

const NOW = Date.UTC(2026, 4, 28, 10, 0, 0); // 2026-05-28T10:00:00Z

function entry(over: Partial<LogEntry> = {}): LogEntry {
  return {
    timestamp: "2026-05-28T10:00:00.000Z",
    level: "INFO",
    module: "scraper.auth",
    message: "Hello world",
    continuations: [],
    line_no: 1,
    ...over,
  };
}

const ALL_LEVELS: Record<LogLevel, boolean> = {
  DEBUG: true,
  INFO: true,
  WARNING: true,
  ERROR: true,
  CRITICAL: true,
};

const ANY_TIME: TimeRange = { from: "now-7d", to: "now" };

describe("matchesFilters", () => {
  it("rejects when the level is off", () => {
    const e = entry({ level: "DEBUG" });
    const out = matchesFilters(e, {
      levelFilters: { ...ALL_LEVELS, DEBUG: false },
      search: "",
      timeRange: ANY_TIME,
      now: NOW,
    });
    expect(out).toBe(false);
  });

  it("matches search across module and message, case-insensitive", () => {
    const e = entry({ message: "Could not extract fingerprint" });
    expect(
      matchesFilters(e, {
        levelFilters: ALL_LEVELS,
        search: "FINGERPRINT",
        timeRange: ANY_TIME,
        now: NOW,
      }),
    ).toBe(true);
    expect(
      matchesFilters(e, {
        levelFilters: ALL_LEVELS,
        search: "AUTH",
        timeRange: ANY_TIME,
        now: NOW,
      }),
    ).toBe(true);
    expect(
      matchesFilters(e, {
        levelFilters: ALL_LEVELS,
        search: "asdf",
        timeRange: ANY_TIME,
        now: NOW,
      }),
    ).toBe(false);
  });

  it("respects the time range bounds", () => {
    const inRange = entry({ timestamp: "2026-05-28T09:30:00.000Z" });
    const outOfRange = entry({ timestamp: "2026-05-27T09:30:00.000Z" });
    const range: TimeRange = { from: "now-1h", to: "now" };
    expect(matchesFilters(inRange, { levelFilters: ALL_LEVELS, search: "", timeRange: range, now: NOW })).toBe(true);
    expect(matchesFilters(outOfRange, { levelFilters: ALL_LEVELS, search: "", timeRange: range, now: NOW })).toBe(false);
  });

  it("fails open when the range expression is malformed", () => {
    const e = entry();
    expect(
      matchesFilters(e, {
        levelFilters: ALL_LEVELS,
        search: "",
        timeRange: { from: "not-a-time", to: "also-bad" },
        now: NOW,
      }),
    ).toBe(true);
  });
});

describe("filterEntries", () => {
  it("returns only the entries that pass the predicate", () => {
    const entries = [
      entry({ level: "INFO", message: "a" }),
      entry({ level: "DEBUG", message: "b" }),
      entry({ level: "INFO", message: "c" }),
    ];
    const out = filterEntries(entries, {
      levelFilters: { ...ALL_LEVELS, DEBUG: false },
      search: "",
      timeRange: ANY_TIME,
      now: NOW,
    });
    expect(out.map((e) => e.message)).toEqual(["a", "c"]);
  });
});

describe("applySort", () => {
  const monotonic = [
    entry({ timestamp: "2026-05-28T10:00:00.000Z", message: "first" }),
    entry({ timestamp: "2026-05-28T10:00:01.000Z", message: "second" }),
    entry({ timestamp: "2026-05-28T10:00:02.000Z", message: "third" }),
  ];

  it("asc returns entries in chronological order (no-op)", () => {
    const out = applySort(monotonic, "asc");
    expect(out.map((e) => e.message)).toEqual(["first", "second", "third"]);
  });

  it("desc reverses to newest-first", () => {
    const out = applySort(monotonic, "desc");
    expect(out.map((e) => e.message)).toEqual(["third", "second", "first"]);
  });

  it("always returns a fresh array so React sees a new reference", () => {
    expect(applySort(monotonic, "asc")).not.toBe(monotonic);
    expect(applySort(monotonic, "desc")).not.toBe(monotonic);
  });

  it("handles the empty case", () => {
    expect(applySort([], "asc")).toEqual([]);
    expect(applySort([], "desc")).toEqual([]);
  });
});
