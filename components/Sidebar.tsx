"use client";

import { useAppStore } from "@/store/useAppStore";

import { FileTree } from "./FileTree";
import { PathControl } from "./PathControl";

interface SidebarProps {
  defaultLogDir: string;
}

/**
 * Persistent left chrome.
 *
 *   ┌────────────────────┐
 *   │ Files       ⤢ split│
 *   │ Logs root [______] │
 *   │ Apply Reset        │
 *   │ status             │
 *   ├────────────────────┤
 *   │ 2026-05-28         │
 *   │   17:00            │
 *   │     -.log ● newest │
 *   │     job123.log     │
 *   │ ...                │
 *   └────────────────────┘
 */
export function Sidebar({ defaultLogDir }: SidebarProps) {
  const splitEnabled = useAppStore((s) => s.splitEnabled);
  const setSplitEnabled = useAppStore((s) => s.setSplitEnabled);

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-border bg-bg-2">
      <div className="flex items-baseline justify-between border-b border-border px-3.5 py-2.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Files
        </h2>
        <button
          type="button"
          onClick={() => setSplitEnabled(!splitEnabled)}
          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
            splitEnabled
              ? "border-accent bg-accent-soft text-accent"
              : "border-border text-muted hover:bg-bg-3"
          }`}
          title={splitEnabled ? "Disable split view" : "Enable split view (2 panes)"}
        >
          {splitEnabled ? "Split ▣" : "Split ▢"}
        </button>
      </div>

      <PathControl defaultLogDir={defaultLogDir} />

      <FileTree />
    </aside>
  );
}
