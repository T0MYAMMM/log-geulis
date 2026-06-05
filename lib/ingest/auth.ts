/**
 * Authentication seam for the ingest endpoint.
 *
 * The endpoint depends only on the `SourceVerifier` interface, so the v1
 * bearer-token implementation can be swapped for mTLS (or anything else)
 * later without touching the route.
 *
 * v1 — per-source bearer tokens:
 *   - Tokens are configured via the `INGEST_TOKENS` env var as
 *     `host=secret` pairs (comma-separated). A secret may be given as
 *     plaintext (hashed at load) or pre-hashed as `sha256:<hex>` so the
 *     operator never has to put the raw token in the environment.
 *   - Only SHA-256 hashes are held in memory; the plaintext is never
 *     retained past parsing.
 *   - Each token is bound to exactly one host. A request's claimed `source`
 *     must match its token's host, so one remote cannot write as another.
 *   - Comparison is constant-time to avoid leaking token bytes via timing.
 */

import crypto from "node:crypto";

import { assertSafeSegment } from "./writer";

/** Who a verified request is allowed to write as. */
export interface SourceIdentity {
  host: string;
}

export type AuthResult =
  | { ok: true; source: SourceIdentity }
  | { ok: false; status: number; detail: string };

/** The pluggable contract the route depends on. */
export interface SourceVerifier {
  /** Verify the value of the `Authorization` header (or null if absent). */
  verify(authorization: string | null): AuthResult;
}

interface TokenEntry {
  host: string;
  hash: string; // lowercase sha256 hex
}

function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf-8").digest("hex");
}

/**
 * Parse `INGEST_TOKENS` into hashed entries.  Throws on a malformed entry
 * so a typo fails loudly at startup rather than silently disabling auth.
 */
export function parseTokenConfig(raw: string | undefined): TokenEntry[] {
  if (!raw) return [];
  const entries: TokenEntry[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 0) {
      throw new Error(`malformed INGEST_TOKENS entry (expected host=secret): ${trimmed}`);
    }
    const host = trimmed.slice(0, eq).trim();
    const secret = trimmed.slice(eq + 1).trim();
    assertSafeSegment("host", host); // same charset the writer enforces
    if (secret.length === 0) {
      throw new Error(`empty token for host ${host}`);
    }
    const hash = secret.startsWith("sha256:")
      ? secret.slice("sha256:".length).trim().toLowerCase()
      : sha256Hex(secret);
    if (!/^[0-9a-f]{64}$/.test(hash)) {
      throw new Error(`invalid token hash for host ${host}`);
    }
    entries.push({ host, hash });
  }
  return entries;
}

/** Bearer-token verifier over a fixed set of hashed entries. */
export class BearerVerifier implements SourceVerifier {
  private readonly entries: TokenEntry[];

  constructor(entries: TokenEntry[]) {
    this.entries = entries;
  }

  /** True when no tokens are configured — callers may refuse to serve. */
  get isEmpty(): boolean {
    return this.entries.length === 0;
  }

  verify(authorization: string | null): AuthResult {
    if (!authorization) {
      return { ok: false, status: 401, detail: "missing Authorization header" };
    }
    const m = /^Bearer\s+(.+)$/i.exec(authorization.trim());
    if (!m) {
      return { ok: false, status: 401, detail: "expected 'Authorization: Bearer <token>'" };
    }
    const incoming = Buffer.from(sha256Hex(m[1]), "hex");
    for (const entry of this.entries) {
      const stored = Buffer.from(entry.hash, "hex");
      if (
        stored.length === incoming.length &&
        crypto.timingSafeEqual(stored, incoming)
      ) {
        return { ok: true, source: { host: entry.host } };
      }
    }
    return { ok: false, status: 401, detail: "unknown or revoked token" };
  }
}

/** Build the v1 verifier from the environment. */
export function loadBearerVerifier(env?: { INGEST_TOKENS?: string }): BearerVerifier {
  const raw = (env ?? process.env).INGEST_TOKENS;
  return new BearerVerifier(parseTokenConfig(raw));
}

/**
 * Resolve the host a verified request may write as, enforcing the
 * token→host binding.  A request may omit `source` (defaults to the bound
 * host) but may not claim a different one.
 */
export function bindHost(
  identity: SourceIdentity,
  claimedSource?: string | null,
): { ok: true; host: string } | { ok: false; status: number; detail: string } {
  if (claimedSource == null || claimedSource === "") {
    return { ok: true, host: identity.host };
  }
  if (claimedSource !== identity.host) {
    return {
      ok: false,
      status: 403,
      detail: `source "${claimedSource}" is not permitted for this token (bound to "${identity.host}")`,
    };
  }
  return { ok: true, host: identity.host };
}
