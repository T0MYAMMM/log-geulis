import { describe, expect, it } from "vitest";
import crypto from "node:crypto";

import {
  BearerVerifier,
  bindHost,
  loadBearerVerifier,
  parseTokenConfig,
} from "@/lib/ingest/auth";

const sha256 = (s: string) =>
  crypto.createHash("sha256").update(s, "utf-8").digest("hex");

describe("parseTokenConfig", () => {
  it("hashes a plaintext secret and binds it to a host", () => {
    const entries = parseTokenConfig("api-prod-01=s3cret");
    expect(entries).toEqual([{ host: "api-prod-01", hash: sha256("s3cret") }]);
  });

  it("accepts a pre-hashed sha256: secret without seeing plaintext", () => {
    const h = sha256("s3cret");
    expect(parseTokenConfig(`h1=sha256:${h}`)).toEqual([{ host: "h1", hash: h }]);
  });

  it("parses multiple comma-separated entries and ignores blanks", () => {
    expect(parseTokenConfig("a=x, b=y ,")).toHaveLength(2);
  });

  it("throws on a malformed entry or unsafe host", () => {
    expect(() => parseTokenConfig("noequals")).toThrow();
    expect(() => parseTokenConfig("../evil=tok")).toThrow();
    expect(() => parseTokenConfig("h1=")).toThrow();
  });

  it("returns nothing when unset", () => {
    expect(parseTokenConfig(undefined)).toEqual([]);
  });
});

describe("BearerVerifier", () => {
  const verifier = new BearerVerifier(parseTokenConfig("api-prod-01=goodtoken"));

  it("accepts a valid bearer token and returns its host", () => {
    const res = verifier.verify("Bearer goodtoken");
    expect(res).toEqual({ ok: true, source: { host: "api-prod-01" } });
  });

  it("is case-insensitive on the Bearer scheme", () => {
    expect(verifier.verify("bearer goodtoken").ok).toBe(true);
  });

  it("rejects a wrong token", () => {
    const res = verifier.verify("Bearer wrong");
    expect(res).toMatchObject({ ok: false, status: 401 });
  });

  it("rejects a missing or malformed header", () => {
    expect(verifier.verify(null)).toMatchObject({ ok: false, status: 401 });
    expect(verifier.verify("Basic abc")).toMatchObject({ ok: false, status: 401 });
  });

  it("rejects everything when no tokens are configured", () => {
    const empty = new BearerVerifier([]);
    expect(empty.isEmpty).toBe(true);
    expect(empty.verify("Bearer anything").ok).toBe(false);
  });

  it("treats a revoked (removed) token as unknown", () => {
    // Simulate revocation by rebuilding the store without the token.
    const revoked = new BearerVerifier(parseTokenConfig("api-prod-01=newtoken"));
    expect(revoked.verify("Bearer goodtoken").ok).toBe(false);
  });
});

describe("bindHost", () => {
  const identity = { host: "api-prod-01" };

  it("defaults to the bound host when source is omitted", () => {
    expect(bindHost(identity, undefined)).toEqual({ ok: true, host: "api-prod-01" });
    expect(bindHost(identity, "")).toEqual({ ok: true, host: "api-prod-01" });
  });

  it("accepts a matching claimed source", () => {
    expect(bindHost(identity, "api-prod-01")).toEqual({ ok: true, host: "api-prod-01" });
  });

  it("rejects a mismatched claimed source with 403", () => {
    expect(bindHost(identity, "worker-02")).toMatchObject({ ok: false, status: 403 });
  });
});

describe("loadBearerVerifier", () => {
  it("builds from a provided env object", () => {
    const v = loadBearerVerifier({ INGEST_TOKENS: "h1=tok" });
    expect(v.verify("Bearer tok")).toMatchObject({ ok: true });
  });
});
