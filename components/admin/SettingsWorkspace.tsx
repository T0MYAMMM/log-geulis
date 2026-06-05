"use client";

import clsx from "clsx";

import { PathControl, useServerSettings } from "@/components/PathControl";
import { TIME_QUICK_RANGES } from "@/lib/time";
import { THEMES, type ThemeDef } from "@/lib/themes";
import { REFRESH_INTERVALS, type RefreshIntervalMs, type SortDirection } from "@/lib/types";
import { useAppStore } from "@/store/useAppStore";

import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";

/**
 * Settings — appearance + viewer defaults (client preferences, persisted to
 * localStorage and applied immediately), the log-root override, and a
 * read-only view of the env-driven server configuration.
 */
export function SettingsWorkspace() {
  const settings = useServerSettings();

  // Appearance
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const uiZoom = useAppStore((s) => s.uiZoom);
  const setUiZoom = useAppStore((s) => s.setUiZoom);
  const bumpUiZoom = useAppStore((s) => s.bumpUiZoom);
  const logFontSize = useAppStore((s) => s.logFontSize);
  const setLogFontSize = useAppStore((s) => s.setLogFontSize);
  const bumpLogFontSize = useAppStore((s) => s.bumpLogFontSize);

  // Viewer defaults (read pane A as the canonical value, write to both)
  const sortDirection = useAppStore((s) => s.panes.A.sortDirection);
  const showDebug = useAppStore((s) => s.panes.A.levelFilters.DEBUG);
  const refreshMs = useAppStore((s) => s.panes.A.refreshIntervalMs);
  const timeRange = useAppStore((s) => s.panes.A.timeRange);
  const setAllPanesSortDirection = useAppStore((s) => s.setAllPanesSortDirection);
  const setAllPanesLevelFilter = useAppStore((s) => s.setAllPanesLevelFilter);
  const setAllPanesRefreshInterval = useAppStore((s) => s.setAllPanesRefreshInterval);
  const setAllPanesTimeRange = useAppStore((s) => s.setAllPanesTimeRange);

  const serverRows: Array<{ label: string; value: string }> = settings
    ? [
        { label: "App title", value: settings.app_title },
        { label: "Default log dir", value: settings.default_log_dir },
        { label: "Default dir exists", value: settings.default_log_dir_exists ? "yes" : "no" },
        { label: "Initial lines per open", value: String(settings.initial_lines) },
        { label: "Tail poll interval", value: `${settings.tail_poll_interval_ms} ms` },
      ]
    : [];

  return (
    <PageContainer>
      <PageHeader
        eyebrow="System"
        title="Settings"
        description="Appearance, viewer defaults, data source, and server configuration."
      />

      {/* Theme gallery */}
      <section className="mb-6 rounded-xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-base font-semibold tracking-tight">Color theme</h3>
          <span className="text-[11px] text-muted">{THEMES.length} themes</span>
        </div>
        <p className="mt-0.5 text-[12px] text-muted">
          Pick a palette — applies instantly across the whole app, including the
          log viewer colours. Saved to this browser.
        </p>
        <ThemeGallery active={theme} onPick={setTheme} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Appearance */}
        <Card title="Appearance" desc="Scaling preferences. Saved to this browser.">
          <SettingRow
            label="Interface scale"
            hint="Zoom the whole app. The browser's own Ctrl +/- still works too."
          >
            <Stepper
              value={`${Math.round(uiZoom * 100)}%`}
              onDec={() => bumpUiZoom(-0.1)}
              onInc={() => bumpUiZoom(0.1)}
              onReset={() => setUiZoom(1)}
            />
          </SettingRow>
          <SettingRow label="Log text size" hint="Affects only the log viewer text.">
            <Stepper
              value={`${logFontSize}px`}
              onDec={() => bumpLogFontSize(-1)}
              onInc={() => bumpLogFontSize(1)}
              onReset={() => setLogFontSize(12)}
            />
          </SettingRow>
        </Card>

        {/* Viewer defaults */}
        <Card title="Viewer defaults" desc="Applied to the viewer panes right away.">
          <SettingRow label="Sort order" hint="Direction entries render in.">
            <Segmented
              value={sortDirection}
              onChange={(v) => setAllPanesSortDirection(v as SortDirection)}
              options={[
                { value: "asc", label: "Oldest first" },
                { value: "desc", label: "Newest first" },
              ]}
            />
          </SettingRow>
          <SettingRow label="Show DEBUG logs" hint="Include DEBUG-level entries by default.">
            <Toggle on={showDebug} onChange={(on) => setAllPanesLevelFilter("DEBUG", on)} />
          </SettingRow>
          <SettingRow label="Auto-refresh" hint="Re-read the active file on an interval.">
            <select
              value={refreshMs}
              onChange={(e) =>
                setAllPanesRefreshInterval(Number(e.target.value) as RefreshIntervalMs)
              }
              className="rounded-md border border-border bg-bg px-2 py-1.5 text-[12px] text-fg outline-none focus:border-accent"
            >
              {REFRESH_INTERVALS.map((r) => (
                <option key={r.ms} value={r.ms}>
                  {r.label}
                </option>
              ))}
            </select>
          </SettingRow>
          <SettingRow label="Default time range" hint="Window applied to live files.">
            <select
              value={`${timeRange.from}|${timeRange.to}`}
              onChange={(e) => {
                const [from, to] = e.target.value.split("|");
                setAllPanesTimeRange({ from, to });
              }}
              className="rounded-md border border-border bg-bg px-2 py-1.5 text-[12px] text-fg outline-none focus:border-accent"
            >
              {TIME_QUICK_RANGES.map((r) => (
                <option key={r.label} value={`${r.from}|${r.to}`}>
                  {r.label}
                </option>
              ))}
              {/* Keep the current value selectable even if it isn't a preset. */}
              {TIME_QUICK_RANGES.every((r) => `${r.from}|${r.to}` !== `${timeRange.from}|${timeRange.to}`) ? (
                <option value={`${timeRange.from}|${timeRange.to}`}>
                  {timeRange.from} → {timeRange.to}
                </option>
              ) : null}
            </select>
          </SettingRow>
        </Card>

        {/* Data */}
        <Card title="Data source" desc="Where the live viewer reads files from.">
          {settings ? (
            <PathControl defaultLogDir={settings.default_log_dir} />
          ) : (
            <p className="text-[12px] text-muted">Loading…</p>
          )}
        </Card>

        {/* Server */}
        <Card
          title="Server configuration"
          desc="Environment-driven — set via LOG_DIR, APP_TITLE, INITIAL_LINES and restart."
        >
          <dl className="-mx-5 -mb-5 divide-y divide-border border-t border-border">
            {settings ? (
              serverRows.map((r) => (
                <div key={r.label} className="flex items-center justify-between gap-4 px-5 py-2.5">
                  <dt className="text-[12px] text-muted">{r.label}</dt>
                  <dd className="truncate font-mono text-[12px] text-fg" title={r.value}>
                    {r.value}
                  </dd>
                </div>
              ))
            ) : (
              <p className="px-5 py-3 text-[12px] text-muted">Loading…</p>
            )}
          </dl>
        </Card>
      </div>
    </PageContainer>
  );
}

/* ── Building blocks ─────────────────────────────────────────────────── */

function Card({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
      <h3 className="font-display text-base font-semibold tracking-tight">{title}</h3>
      {desc ? <p className="mt-0.5 text-[12px] text-muted">{desc}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-fg">{label}</p>
        {hint ? <p className="mt-0.5 text-[11px] text-muted">{hint}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="flex rounded-md border border-border bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={clsx(
            "rounded px-2.5 py-1 text-[12px] font-medium transition-colors",
            value === o.value ? "bg-accent text-brand-foreground" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stepper({
  value,
  onDec,
  onInc,
  onReset,
}: {
  value: string;
  onDec: () => void;
  onInc: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center gap-1 rounded-md border border-border bg-bg p-0.5">
      <button type="button" onClick={onDec} className="h-6 w-6 rounded text-sm text-fg hover:bg-bg-3" aria-label="Decrease">
        −
      </button>
      <button
        type="button"
        onClick={onReset}
        className="h-6 min-w-[3rem] rounded px-1 text-xs text-muted hover:bg-bg-3"
        title="Reset"
      >
        {value}
      </button>
      <button type="button" onClick={onInc} className="h-6 w-6 rounded text-sm text-fg hover:bg-bg-3" aria-label="Increase">
        +
      </button>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={clsx(
        "relative h-6 w-10 rounded-full border transition-colors",
        on ? "border-accent bg-accent" : "border-border bg-bg-3",
      )}
    >
      <span
        className={clsx(
          "absolute top-0.5 size-4 rounded-full bg-card shadow transition-all",
          on ? "left-[1.15rem]" : "left-0.5",
        )}
      />
    </button>
  );
}

/* ── Theme gallery ───────────────────────────────────────────────────── */

function ThemeGallery({ active, onPick }: { active: string; onPick: (id: string) => void }) {
  const light = THEMES.filter((t) => t.group === "light");
  const dark = THEMES.filter((t) => t.group === "dark");
  return (
    <div className="mt-4 space-y-4">
      <ThemeGroup label="Light" themes={light} active={active} onPick={onPick} />
      <ThemeGroup label="Dark" themes={dark} active={active} onPick={onPick} />
    </div>
  );
}

function ThemeGroup({
  label,
  themes,
  active,
  onPick,
}: {
  label: string;
  themes: ThemeDef[];
  active: string;
  onPick: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {themes.map((t) => (
          <ThemeCard key={t.id} theme={t} active={t.id === active} onPick={() => onPick(t.id)} />
        ))}
      </div>
    </div>
  );
}

function ThemeCard({
  theme,
  active,
  onPick,
}: {
  theme: ThemeDef;
  active: boolean;
  onPick: () => void;
}) {
  const p = theme.preview;
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className={clsx(
        "group overflow-hidden rounded-lg border text-left transition-all",
        active
          ? "border-accent ring-2 ring-accent"
          : "border-border hover:-translate-y-0.5 hover:shadow-soft",
      )}
    >
      {/* Mini editor preview */}
      <div style={{ background: p.bg }} className="px-2.5 pt-2.5">
        <div
          style={{ background: p.panel }}
          className="flex items-center gap-1.5 rounded-t-md px-2 py-1.5"
        >
          <span style={{ background: p.accent }} className="size-2 rounded-full" />
          <span style={{ background: p.fg, opacity: 0.25 }} className="h-1.5 w-12 rounded-full" />
        </div>
        <div style={{ background: p.panel }} className="flex items-center gap-1 rounded-b-md px-2 py-2">
          {p.dots.map((c, i) => (
            <span key={i} style={{ background: c }} className="size-2 rounded-full" />
          ))}
          <span style={{ background: p.fg, opacity: 0.18 }} className="ml-1 h-1.5 flex-1 rounded-full" />
        </div>
        <div className="h-2.5" />
      </div>
      {/* Label */}
      <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-2.5 py-2">
        <span className="truncate text-[12px] font-medium text-fg">{theme.label}</span>
        {active ? <span className="text-[11px] font-semibold text-accent">✓</span> : null}
      </div>
    </button>
  );
}
