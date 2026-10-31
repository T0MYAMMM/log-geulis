import { describe, expect, it } from "vitest";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";

import { classifyPath, safeResolve, scanLogFiles } from "@/lib/files";

describe("classifyPath", () => {
  it("reads host/date/hour from the host-prefixed layout", () => {
    expect(classifyPath(["api-prod-01", "2026-06-05", "14", "run.log"])).toEqual({
      host: "api-prod-01",
      date: "2026-06-05",
      hour: "14",
    });
  });

  it("treats the legacy date/hour layout as host 'local'", () => {
    expect(classifyPath(["2026-06-05", "14", "run.log"])).toEqual({
      host: "local",
      date: "2026-06-05",
      hour: "14",
    });
  });

  it("surfaces a bare file at the root as local with no date/hour", () => {
    expect(classifyPath(["stray.log"])).toEqual({
      host: "local",
      date: null,
      hour: null,
    });
  });

  it("keeps a host segment even when date/hour are missing", () => {
    expect(classifyPath(["worker-02", "stray.log"])).toEqual({
      host: "worker-02",
      date: null,
      hour: null,
    });
  });

  it("nulls date/hour when the host-prefixed segments aren't a real date/hour", () => {
    expect(classifyPath(["worker-02", "notadate", "zz", "run.log"])).toEqual({
      host: "worker-02",
      date: null,
      hour: null,
    });
  });
});

describe("safeResolve", () => {
  it("permits a path inside the root", () => {
    expect(safeResolve("/logs", "host/2026-06-05/14/a.log")).toBe(
      path.resolve("/logs/host/2026-06-05/14/a.log"),
    );
  });

  it("rejects traversal that escapes the root", () => {
    expect(() => safeResolve("/logs", "../etc/passwd")).toThrow(/escapes/);
  });
});

describe("scanLogFiles", () => {
  it("reports host for both layouts under one root, newest first", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "logscan-"));
    try {
      const remote = path.join(root, "api-prod-01", "2026-06-05", "14");
      const local = path.join(root, "2026-06-05", "14");
      await fs.mkdir(remote, { recursive: true });
      await fs.mkdir(local, { recursive: true });
      await fs.writeFile(path.join(local, "old.log"), "x\n");
      await fs.writeFile(path.join(remote, "new.log"), "y\n");
      // Make the remote file unambiguously newer than the local one.
      const newer = new Date(Date.now() + 5_000);
      await fs.utimes(path.join(remote, "new.log"), newer, newer);

      const files = await scanLogFiles(root);
      const byName = Object.fromEntries(files.map((f) => [f.name, f]));

      expect(byName["new.log"].host).toBe("api-prod-01");
      expect(byName["new.log"].date).toBe("2026-06-05");
      expect(byName["new.log"].hour).toBe("14");
      expect(byName["old.log"].host).toBe("local");
      // Newest first.
      expect(files[0].name).toBe("new.log");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
