"use client";

import { useEffect, useRef, useState } from "react";

import {
  DEFAULT_TIME_RANGE,
  TIME_QUICK_RANGES,
  describeRange,
  isRelative,
} from "@/lib/time";
import { useAppStore } from "@/store/useAppStore";

interface PickerProps {
  paneId: "A" | "B";
}

/**
 * Grafana-style time picker.
 *
 * Layout when closed::
 *
 *   ┌──────────────────────┐
 *   │ ⏱ Last 1 hour     ▾ │
 *   └──────────────────────┘
 *
 * On open it expands a popover with two columns:
 *
 *   ┌───────────────┬──────────────────────┐
 *   │ Quick ranges  │ Absolute / Relative  │
 *   │ Last 5m       │ From: [____________] │
 *   │ Last 15m      │ To:   [____________] │
 *   │ Last 1h ✓     │  Apply               │
 *   │ Last 24h      │                      │
 *   │ Last 7d       │                      │
 *   └───────────────┴──────────────────────┘
 *
 * Bounds accept ISO timestamps or relative expressions (now, now-1h …)
 * — anything `lib/time.ts#resolveBound` understands.
 */
export function TimePicker({ paneId }: PickerProps) {
  const range = useAppStore((s) => s.panes[paneId].timeRange);
  const setRange = useAppStore((s) => s.setPaneTimeRange);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded border border-border bg-bg px-2 py-1 text-[11px] text-fg hover:bg-bg-3"
        title="Time range"
      >
        <span aria-hidden>⏱</span>
        <span className="font-medium">{describeRange(range.from, range.to)}</span>
        <span className="text-muted">▾</span>
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-1 flex w-[420px] gap-3 rounded border border-border bg-bg p-3 shadow-lg">
          <QuickColumn
            current={range}
            onPick={(r) => {
              setRange(paneId, r);
              setOpen(false);
            }}
          />
          <CustomColumn
            current={range}
            onApply={(r) => {
              setRange(paneId, r);
              setOpen(false);
            }}
            onReset={() => {
              setRange(paneId, { ...DEFAULT_TIME_RANGE });
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function QuickColumn({
  current,
  onPick,
}: {
  current: { from: string; to: string };
  onPick: (r: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex w-44 flex-col gap-0.5 border-r border-border pr-3">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
        Quick ranges
      </div>
      {TIME_QUICK_RANGES.map((p) => {
        const isActive = current.from === p.from && current.to === p.to;
        return (
          <button
            key={p.label}
            type="button"
            onClick={() => onPick({ from: p.from, to: p.to })}
            className={`rounded px-2 py-1 text-left text-[12px] ${
              isActive
                ? "bg-accent-soft text-accent"
                : "text-fg hover:bg-bg-3"
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

function CustomColumn({
  current,
  onApply,
  onReset,
}: {
  current: { from: string; to: string };
  onApply: (r: { from: string; to: string }) => void;
  onReset: () => void;
}) {
  const [from, setFrom] = useState(current.from);
  const [to, setTo] = useState(current.to);
  useEffect(() => {
    setFrom(current.from);
    setTo(current.to);
  }, [current.from, current.to]);

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
        Custom range
      </div>
      <Field
        label="From"
        value={from}
        onChange={setFrom}
        hint="now, now-1h, 2026-05-28T17:00:00+07:00"
      />
      <Field
        label="To"
        value={to}
        onChange={setTo}
        hint={isRelative(to) ? "Relative — tracks the wall clock" : ""}
      />
      <div className="mt-1 flex gap-1.5">
        <button
          type="button"
          onClick={() => onApply({ from, to })}
          className="flex-1 rounded border border-accent bg-accent px-2 py-1 text-[11px] font-semibold text-white hover:brightness-95"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={onReset}
          className="rounded border border-border bg-bg px-2 py-1 text-[11px] font-semibold text-fg hover:bg-bg-3"
        >
          Reset
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <label className="text-[10px] text-muted">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        className="rounded border border-border bg-bg px-2 py-1 font-mono text-[12px] text-fg outline-none focus:border-accent"
      />
      {hint ? <span className="text-[10px] text-muted-2">{hint}</span> : null}
    </div>
  );
}
