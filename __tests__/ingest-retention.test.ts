import { describe, expect, it } from "vitest";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";

import { listPartitions, sweep } from "@/lib/ingest/retention";

async function tmpRoot(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "retain-"));
}

/** Create {host}/{date}/{hour}/file.log with `bytes` of content. */
async function seed(root: string, host: string, date: string, bytes: number): Promise<void> {
  const dir = path.join(root, host, date, "00");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "run.log"), "x".repeat(bytes));
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.stat(p);
    return true;
  } catch {
    return false;
  }
}

describe("listPartitions", () => {
  it("finds both host-prefixed and legacy date partitions", async () => {
    const root = await tmpRoot();
    try {
      await seed(root, "api-prod-01", "2026-06-05", 10);
      // legacy: date directly under root
      const legacy = path.join(root, "2026-06-01", "00");
      await fs.mkdir(legacy, { recursive: true });
      await fs.writeFile(path.join(legacy, "a.log"), "yyyy");

      const parts = await listPartitions(root);
      const keys = parts.map((p) => `${p.host}/${p.date}`).sort();
      expect(keys).toEqual(["api-prod-01/2026-06-05", "local/2026-06-01"]);
      expect(parts.find((p) => p.host === "local")!.bytes).toBe(4);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("sweep — age", () => {
  it("drops partitions older than maxAgeDays and keeps recent ones", async () => {
    const root = await tmpRoot();
    try {
      await seed(root, "h1", "2026-06-01", 10); // old
      await seed(root, "h1", "2026-06-20", 10); // recent
      const now = new Date("2026-06-21T12:00:00");

      const res = await sweep(root, { maxAgeDays: 14, maxTotalBytes: null }, now);

      expect(res.removed.map((p) => p.date)).toEqual(["2026-06-01"]);
      expect(await exists(path.join(root, "h1", "2026-06-01"))).toBe(false);
      expect(await exists(path.join(root, "h1", "2026-06-20"))).toBe(true);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("prunes a host directory once all its partitions are gone", async () => {
    const root = await tmpRoot();
    try {
      await seed(root, "doomed", "2026-01-01", 10);
      const now = new Date("2026-06-21T12:00:00");
      await sweep(root, { maxAgeDays: 14, maxTotalBytes: null }, now);
      expect(await exists(path.join(root, "doomed"))).toBe(false);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("sweep — size cap", () => {
  it("evicts oldest-first until under the ceiling", async () => {
    const root = await tmpRoot();
    try {
      await seed(root, "h1", "2026-06-01", 100); // oldest
      await seed(root, "h1", "2026-06-02", 100);
      await seed(root, "h1", "2026-06-03", 100); // newest
      const now = new Date("2026-06-03T12:00:00");

      // 300 total, cap at 150 → must drop the two oldest.
      const res = await sweep(root, { maxAgeDays: null, maxTotalBytes: 150 }, now);

      expect(res.removed.map((p) => p.date).sort()).toEqual(["2026-06-01", "2026-06-02"]);
      expect(await exists(path.join(root, "h1", "2026-06-03"))).toBe(true);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("does nothing when under both bounds", async () => {
    const root = await tmpRoot();
    try {
      await seed(root, "h1", "2026-06-20", 50);
      const now = new Date("2026-06-21T12:00:00");
      const res = await sweep(root, { maxAgeDays: 14, maxTotalBytes: 1000 }, now);
      expect(res.removed).toHaveLength(0);
      expect(await exists(path.join(root, "h1", "2026-06-20"))).toBe(true);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
