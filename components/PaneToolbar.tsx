"use client";

import { useAppStore } from "@/store/useAppStore";
import { LOG_LEVELS, type LogLevel } from "@/lib/types";

interface ToolbarProps {
  paneId: "A" | "B";
  /** Source label — a file path (live) or a pasted-source name. */
  label: string | null;
  /** Whether the active source is a live file or a pasted/uploaded one. */
  kindBadge?: "live" | "pasted";
  visibleCount: number;
  totalCount: number;
  liveDotKind: "idle" | "live" | "error" | "closed";
  /** Right-aligned slot — used by LogPane for TimePicker + RefreshPicker. */
  extras?: React.ReactNode;
}

/**
 * Per-pane toolbar.
 *
 * Holds: pane badge, source label + kind chip, level filter chips, search
 * input, entry counters, live-tail status dot, plus a right-aligned
 * `extras` slot for TimePicker / RefreshPicker and LockToggle.
 */
export function PaneToolbar({
  paneId,
  label,
  kindBadge,
  visibleCount,
  totalCount,
  liveDotKind,
  extras,
}: ToolbarProps) {
  const filters = useAppStore((s) => s.panes[paneId].levelFilters);
  const search = useAppStore((s) => s.panes[paneId].search);
  const setPaneSearch = useAppStore((s) => s.setPaneSearch);
  const setPaneLevelFilter = useAppStore((s) => s.setPaneLevelFilter);
  const setActivePane = useAppStore((s) => s.setActivePane);
  const activePane = useAppStore((s) => s.activePane);
  const splitEnabled = useAppStore((s) => s.splitEnabled);

  return (
    <div
      className="flex shrink-0 items-center gap-3 border-b border-border bg-bg-2 px-3.5 py-2"
      onMouseDown={() => setActivePane(paneId)}
    >
      <PaneBadge paneId={paneId} active={activePane === paneId && splitEnabled} />
      {label && kindBadge ? (
        <span
          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
            kindBadge === "pasted"
              ? "bg-accent-soft text-accent"
              : "bg-bg-3 text-muted"
          }`}
        >
          {kindBadge}
        </span>
      ) : null}
      <span
        className="min-w-0 truncate font-mono text-[11px] text-fg"
        title={label ?? ""}
      >
        {label ?? "no source selected"}
      </span>
      <span className="flex items-center gap-1 text-[11px] text-muted">
        <LiveDot kind={liveDotKind} />
        {liveDotKind}
      </span>

      <div className="ml-3 flex gap-2">
        {LOG_LEVELS.map((level) => (
          <LevelChip
            key={level}
            level={level}
            on={filters[level]}
            onToggle={(on) => setPaneLevelFilter(paneId, level, on)}
          />
        ))}
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setPaneSearch(paneId, e.target.value)}
        placeholder="Filter messages…"
        spellCheck={false}
        className="ml-2 w-44 max-w-[280px] rounded border border-border bg-bg px-2 py-1 font-mono text-[12px] text-fg outline-none focus:border-accent"
      />

      <span className="text-[11px] text-muted">
        {visibleCount} of {totalCount}
      </span>

      {extras ? <div className="ml-auto flex items-center gap-2">{extras}</div> : null}
    </div>
  );
}

function LevelChip({
  level,
  on,
  onToggle,
}: {
  level: LogLevel;
  on: boolean;
  onToggle: (on: boolean) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer select-none items-center gap-1 text-[11px] ${
        on ? "text-fg" : "text-muted-2 line-through"
      }`}
    >
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => onToggle(e.target.checked)}
        className="m-0"
      />
      {level}
    </label>
  );
}

function PaneBadge({ paneId, active }: { paneId: "A" | "B"; active: boolean }) {
  return (
    <span
      className={`inline-flex h-5 w-5 items-center justify-center rounded border text-[10px] font-semibold ${
        active
          ? "border-accent bg-accent text-white"
          : "border-border bg-bg text-muted"
      }`}
      title={`Pane ${paneId}${active ? " (active)" : ""}`}
    >
      {paneId}
    </span>
  );
}

function LiveDot({ kind }: { kind: "idle" | "live" | "error" | "closed" }) {
  const cls =
    kind === "live"
      ? "bg-[color:var(--live-dot)] shadow-[0_0_6px_color-mix(in_srgb,var(--live-dot)_60%,transparent)]"
      : kind === "error"
        ? "bg-[color:var(--err-dot)]"
        : "bg-muted-2";
  return <span className={`inline-block h-2 w-2 rounded-full ${cls}`} />;
}
