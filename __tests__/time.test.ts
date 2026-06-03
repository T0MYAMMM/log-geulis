import { describe, expect, it } from "vitest";
import {
  describeRange,
  isRelative,
  resolveBound,
  TIME_QUICK_RANGES,
} from "@/lib/time";

describe("resolveBound", () => {
  const at = Date.UTC(2026, 4, 28, 10, 0, 0); // 2026-05-28T10:00:00Z

  it("resolves 'now' to the reference instant", () => {
    expect(resolveBound("now", at)).toBe(at);
  });

  it.each([
    ["now-30s", 30 * 1_000],
    ["now-15m", 15 * 60_000],
    ["now-1h", 60 * 60_000],
    ["now-7d", 7 * 86_400_000],
    ["now-2w", 2 * 604_800_000],
  ])("resolves %s back from now", (expr, delta) => {
    expect(resolveBound(expr, at)).toBe(at - delta);
  });

  it("resolves an absolute ISO bound", () => {
    expect(resolveBound("2026-05-28T10:00:00Z", at)).toBe(at);
  });

  it("returns null for nonsense", () => {
    expect(resolveBound("not-a-time", at)).toBeNull();
    expect(resolveBound("", at)).toBeNull();
  });
});

describe("isRelative", () => {
  it("recognizes the now / now-… shapes", () => {
    expect(isRelative("now")).toBe(true);
    expect(isRelative("now-1h")).toBe(true);
    expect(isRelative("2026-05-28T10:00:00Z")).toBe(false);
  });
});

describe("describeRange", () => {
  it("returns the preset label when the range matches a quick pick", () => {
    expect(describeRange("now-1h", "now")).toBe("Last 1 hour");
  });

  it("falls back to a from→to formatting for custom ranges", () => {
    expect(describeRange("2026-05-28T10:00:00Z", "2026-05-28T11:00:00Z"))
      .toBe("2026-05-28T10:00:00Z → 2026-05-28T11:00:00Z");
  });

  it("every preset round-trips through describeRange", () => {
    for (const p of TIME_QUICK_RANGES) {
      expect(describeRange(p.from, p.to)).toBe(p.label);
    }
  });
});
