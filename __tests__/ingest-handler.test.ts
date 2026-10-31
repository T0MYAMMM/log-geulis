import { describe, expect, it } from "vitest";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";

import { BearerVerifier, parseTokenConfig } from "@/lib/ingest/auth";
import {
  handleIngest,
  newIngestState,
  type IngestDeps,
  type IngestSummary,
} from "@/lib/ingest/handler";
import { parseText } from "@/lib/parser";

const verifier = new BearerVerifier(parseTokenConfig("api-prod-01=goodtoken"));

async function tmpRoot(): Promise<string> {
  return fs.mkdtemp(path.join(os.tmpdir(), "ingest-h-"));
}

function makeDeps(root: string, over: Partial<IngestDeps> = {}): IngestDeps {
  return {
    verifier,
    root,
    maxBatchBytes: 5_000_000,
    maxInFlight: 32,
    state: newIngestState(),
    ...over,
  };
}

function req(body: string, headers: Record<string, string> = {}): Request {
  return new Request("http://test/api/ingest", {
    method: "POST",
    headers: { authorization: "Bearer goodtoken", ...headers },
    body,
  });
}

async function readPartition(root: string, rel: string): Promise<string> {
  return fs.readFile(path.join(root, ...rel.split("/")), "utf-8");
}

describe("handleIngest — auth & binding", () => {
  it("401s without a valid token", async () => {
    const root = await tmpRoot();
    try {
      const res = await handleIngest(
        new Request("http://test/api/ingest", { method: "POST", body: "" }),
        makeDeps(root),
      );
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe("Bearer");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("403s when the claimed source doesn't match the token's host", async () => {
    const root = await tmpRoot();
    try {
      const res = await handleIngest(
        req("", { "x-ingest-source": "someone-else" }),
        makeDeps(root),
      );
      expect(res.status).toBe(403);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("handleIngest — NDJSON shapes", () => {
  it("accepts a pre-rendered line and round-trips through the parser", async () => {
    const root = await tmpRoot();
    try {
      const line = "2026-06-05T14:23:01.123+07:00 | INFO    | app.boot | ready";
      const res = await handleIngest(
        req(JSON.stringify({ line }) + "\n", { "x-ingest-stream": "run-1" }),
        makeDeps(root),
      );
      const body = (await res.json()) as IngestSummary;
      expect(res.status).toBe(200);
      expect(body.accepted).toBe(1);
      expect(body.host).toBe("api-prod-01");
      expect(body.files).toEqual(["api-prod-01/2026-06-05/14/run-1.log"]);

      const text = await readPartition(root, body.files[0]);
      expect(parseText(text)[0].module).toBe("app.boot");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("renders structured fields (with continuations) into a canonical line", async () => {
    const root = await tmpRoot();
    try {
      const rec = {
        ts: "2026-06-05T14:00:00.000+07:00",
        level: "error",
        module: "app db",
        message: "boom",
        continuations: ["Traceback (most recent call last):", "NetworkError"],
      };
      const res = await handleIngest(
        req(JSON.stringify(rec) + "\n", { "x-ingest-stream": "s" }),
        makeDeps(root),
      );
      const body = (await res.json()) as IngestSummary;
      expect(body.accepted).toBe(1);

      const text = await readPartition(root, body.files[0]);
      // level upper+padded, spaces in module collapsed to underscore.
      expect(text.split("\n")[0]).toBe(
        "2026-06-05T14:00:00.000+07:00 | ERROR   | app_db | boom",
      );
      const entries = parseText(text);
      expect(entries).toHaveLength(1);
      expect(entries[0].continuations).toHaveLength(2);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("honours a per-record stream override", async () => {
    const root = await tmpRoot();
    try {
      const a = { line: "2026-06-05T14:00:00.000+07:00 | INFO    | a | x", stream: "alpha" };
      const b = { line: "2026-06-05T14:00:00.000+07:00 | INFO    | b | y" }; // default stream
      const res = await handleIngest(
        req(JSON.stringify(a) + "\n" + JSON.stringify(b) + "\n", { "x-ingest-stream": "beta" }),
        makeDeps(root),
      );
      const body = (await res.json()) as IngestSummary;
      expect(body.accepted).toBe(2);
      expect(new Set(body.files)).toEqual(
        new Set([
          "api-prod-01/2026-06-05/14/alpha.log",
          "api-prod-01/2026-06-05/14/beta.log",
        ]),
      );
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("soft-rejects malformed records but still writes the good ones", async () => {
    const root = await tmpRoot();
    try {
      const good = JSON.stringify({ line: "2026-06-05T14:00:00.000+07:00 | INFO    | a | ok" });
      const body = [good, "{not json}", JSON.stringify({ foo: "bar" })].join("\n");
      const res = await handleIngest(req(body, { "x-ingest-stream": "s" }), makeDeps(root));
      const summary = (await res.json()) as IngestSummary;
      expect(res.status).toBe(200);
      expect(summary.accepted).toBe(1);
      expect(summary.rejected).toBe(2);
      expect(summary.errors.length).toBe(2);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("handleIngest — raw text/plain", () => {
  it("ingests a piped log file, keeping tracebacks attached", async () => {
    const root = await tmpRoot();
    try {
      const raw = [
        "2026-06-05T14:00:00.000+07:00 | ERROR   | app.http | request failed",
        "    Traceback (most recent call last):",
        "    NetworkError: timeout",
        "2026-06-05T14:00:01.000+07:00 | INFO    | app.http | recovered",
        "",
      ].join("\n");
      const res = await handleIngest(
        req(raw, { "content-type": "text/plain", "x-ingest-stream": "tail" }),
        makeDeps(root),
      );
      const body = (await res.json()) as IngestSummary;
      expect(body.accepted).toBe(2); // two entries, traceback rides with the first

      const text = await readPartition(root, body.files[0]);
      const entries = parseText(text);
      expect(entries).toHaveLength(2);
      expect(entries[0].continuations).toHaveLength(2);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("handleIngest — limits & idempotency", () => {
  it("413s an oversize batch", async () => {
    const root = await tmpRoot();
    try {
      const res = await handleIngest(
        req("x".repeat(100)),
        makeDeps(root, { maxBatchBytes: 10 }),
      );
      expect(res.status).toBe(413);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("429s when in-flight exceeds the cap", async () => {
    const root = await tmpRoot();
    try {
      let release: () => void = () => {};
      const blocker = new Promise<void>((r) => (release = r));
      const slowWrite = async () => {
        await blocker;
        return { written: 1, files: ["api-prod-01/2026-06-05/14/s.log"] };
      };
      const state = newIngestState();
      const deps = makeDeps(root, { maxInFlight: 1, state, writeRecords: slowWrite });
      const line = JSON.stringify({ line: "2026-06-05T14:00:00.000+07:00 | INFO    | a | x" }) + "\n";

      const first = handleIngest(req(line, { "x-ingest-stream": "s" }), deps);
      const second = await handleIngest(req(line, { "x-ingest-stream": "s" }), deps);
      expect(second.status).toBe(429);
      expect(second.headers.get("retry-after")).toBe("1");

      release();
      expect((await first).status).toBe(200);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("treats a repeated batch-id as idempotent without double-writing", async () => {
    const root = await tmpRoot();
    try {
      const state = newIngestState();
      const deps = makeDeps(root, { state });
      const line = JSON.stringify({ line: "2026-06-05T14:00:00.000+07:00 | INFO    | a | once" }) + "\n";
      const headers = { "x-ingest-stream": "s", "x-ingest-batch-id": "batch-42" };

      const r1 = (await (await handleIngest(req(line, headers), deps)).json()) as IngestSummary;
      const r2 = (await (await handleIngest(req(line, headers), deps)).json()) as IngestSummary;
      expect(r1.idempotent).toBe(false);
      expect(r2.idempotent).toBe(true);

      const text = await readPartition(root, "api-prod-01/2026-06-05/14/s.log");
      expect(text.trim().split("\n")).toHaveLength(1); // written once, not twice
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
