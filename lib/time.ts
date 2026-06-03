/**
 * Time helpers — Grafana-style relative expressions.
 *
 * Accepted bounds:
 *   - "now"                  → current wall clock
 *   - "now-{N}{unit}"        → N seconds/minutes/hours/days/weeks before now
 *   - Absolute ISO timestamps (anything ParsableByDate)
 *
 * Resolved to JavaScript `Date` objects for filtering.
 */

const RELATIVE_RE = /^now(?:-(\d+)([smhdw]))?$/;

const UNIT_MS: Record<string, number> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/**
 * Resolve a bound expression to milliseconds since epoch.  Returns `null`
 * for malformed input so callers can decide whether to fall back.
 *
 * @param expr  "now", "now-1h", or an ISO timestamp.
 * @param at    "now" reference — defaults to `Date.now()`.  Pass an
 *              explicit value in tests to make assertions stable.
 */
export function resolveBound(expr: string, at: number = Date.now()): number | null {
  if (!expr) return null;
  const rel = RELATIVE_RE.exec(expr);
  if (rel) {
    if (!rel[1]) return at;
    const n = Number.parseInt(rel[1], 10);
    const unit = rel[2];
    return at - n * UNIT_MS[unit];
  }
  const ms = Date.parse(expr);
  return Number.isNaN(ms) ? null : ms;
}

/** True if `expr` is the literal `now` or `now-…` shape. */
export function isRelative(expr: string): boolean {
  return RELATIVE_RE.test(expr);
}

/** Quick-pick range presets exposed by the time picker. */
export const TIME_QUICK_RANGES = [
  { label: "Last 5 minutes", from: "now-5m", to: "now" },
  { label: "Last 15 minutes", from: "now-15m", to: "now" },
  { label: "Last 30 minutes", from: "now-30m", to: "now" },
  { label: "Last 1 hour", from: "now-1h", to: "now" },
  { label: "Last 3 hours", from: "now-3h", to: "now" },
  { label: "Last 6 hours", from: "now-6h", to: "now" },
  { label: "Last 12 hours", from: "now-12h", to: "now" },
  { label: "Last 24 hours", from: "now-24h", to: "now" },
  { label: "Last 7 days", from: "now-7d", to: "now" },
] as const;

/** Default range when the picker opens for the first time. */
export const DEFAULT_TIME_RANGE = { from: "now-1h", to: "now" };

/** Pretty label for the active range (used in the picker button). */
export function describeRange(from: string, to: string): string {
  const preset = TIME_QUICK_RANGES.find((p) => p.from === from && p.to === to);
  if (preset) return preset.label;
  if (from === "now" && to === "now") return "Now";
  if (isRelative(from) && to === "now") return `Last ${from.slice(4)}`;
  return `${from} → ${to}`;
}
