import { describe, expect, it } from "vitest";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";

import {
  assertSafeSegment,
  partitionOf,
  writeRecords,
} from "@/lib/ingest/writer";
import { parseText } from "@/lib/parser";

async function tmpRoot(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "ingest-"));
}

describe("assertSafeSegment", () => {
  it("accepts ordinary host/stream names", () => {
    expect(() => assertSafeSegment("host", "api-prod-01")).not.toThrow();
    expect(() => assertSafeSegment("stream", "run_2026-06-05")).not.toThrow();
  });

  it("rejects traversal and separators", () => {
    for (const bad of ["..", ".", "../etc", "a/b", "a b", "a|b", ""]) {
      expect(() => assertSafeSegment("host", bad)).toThrow();
    }
  });
});

describe("partitionOf", () => {
  it("reads date and hour from any tolerated offset shape", () => {
    expect(partitionOf("2026-06-05T14:23:01.123+07:00")).toEqual({
      date: "2026-06-05",
      hour: "14",
    });
    expect(partitionOf("2026-06-05T09:00:00Z")).toEqual({
      date: "2026-06-05",
      hour: "09",
    });
  });

  it("throws on an unparseable timestamp", () => {
    expect(() => partitionOf("not-a-timestamp")).toThrow();
  });
});

describe("writeRecords", () => {
  it("writes to {host}/{date}/{hour}/{stream}.log and round-trips through the parser", async () => {
    const root = await tmpRoot();
    try {
      const line =
        "2026-06-05T14:23:01.123+07:00 | INFO    | app.boot | ready";
      const res = await writeRecords(root, "api-prod-01", "run-abc", [
        { timestamp: "2026-06-05T14:23:01.123+07:00", line },
      ]);

      expect(res.written).toBe(1);
      expect(res.files).toEqual(["api-prod-01/2026-06-05/14/run-abc.log"]);

      const abs = path.join(root, "api-prod-01", "2026-06-05", "14", "run-abc.log");
      const text = await fs.readFile(abs, "utf-8");
      expect(text).toBe(line + "\n");

      const entries = parseText(text);
      expect(entries).toHaveLength(1);
      expect(entries[0].module).toBe("app.boot");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("splits a batch that straddles an hour boundary into the right partitions", async () => {
    const root = await tmpRoot();
    try {
      const records = [
        { timestamp: "2026-06-05T14:59:59.000+07:00", line: "2026-06-05T14:59:59.000+07:00 | INFO    | a | one" },
        { timestamp: "2026-06-05T15:00:01.000+07:00", line: "2026-06-05T15:00:01.000+07:00 | INFO    | a | two" },
      ];
      const res = await writeRecords(root, "h1", "s1", records);

      expect(res.written).toBe(2);
      expect(new Set(res.files)).toEqual(
        new Set(["h1/2026-06-05/14/s1.log", "h1/2026-06-05/15/s1.log"]),
      );
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("appends across calls rather than truncating", async () => {
    const root = await tmpRoot();
    try {
      const ts = "2026-06-05T14:00:00.000+07:00";
      const mk = (msg: string) => ({ timestamp: ts, line: `${ts} | INFO    | a | ${msg}` });
      await writeRecords(root, "h1", "s1", [mk("first")]);
      await writeRecords(root, "h1", "s1", [mk("second")]);

      const abs = path.join(root, "h1", "2026-06-05", "14", "s1.log");
      const text = await fs.readFile(abs, "utf-8");
      expect(text.trim().split("\n")).toHaveLength(2);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("refuses a traversal host even if it reaches the writer", async () => {
    const root = await tmpRoot();
    try {
      await expect(
        writeRecords(root, "..", "s1", [
          { timestamp: "2026-06-05T14:00:00.000+07:00", line: "x" },
        ]),
      ).rejects.toThrow();
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
