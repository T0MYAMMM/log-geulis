"use client";

import { useEffect, useMemo, useState } from "react";

import { useAppStore } from "@/store/useAppStore";
import { useUiStore } from "@/store/useUiStore";
import type { FileMeta, FilesResponse } from "@/lib/types";

/**
 * File tree — grouped by date / hour, newest first.
 *
 * Click a file → set the active pane's file.  When split view is on, an
 * extra "→B" button appears so the user can target the other pane without
 * stealing focus from the active one.
 */
export function FileTree() {
  const logRoot = useAppStore((s) => s.logRoot);
  const splitEnabled = useAppStore((s) => s.splitEnabled);
  const activePane = useAppStore((s) => s.activePane);
  const setPaneFile = useAppStore((s) => s.setPaneFile);
  const paneA = useAppStore((s) => s.panes.A.filePath);
  const paneB = useAppStore((s) => s.panes.B.filePath);
  const query = useUiStore((s) => s.query);

  const [files, setFiles] = useState<FileMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = logRoot
      ? `/api/files?root=${encodeURIComponent(logRoot)}`
      : "/api/files";
    fetch(url)
      .then(async (r) => {
        if (cancelled) return;
        if (!r.ok) {
          const detail = await r.json().catch(() => ({ detail: r.statusText }));
          setError(detail.detail ?? r.statusText);
          setFiles([]);
          return;
        }
        const data: FilesResponse = await r.json();
        setFiles(data.files);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [logRoot]);

  // The topbar's global search filters the tree by file name / path.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q),
    );
  }, [files, query]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  if (loading) {
    return <Empty>Loading…</Empty>;
  }
  if (error) {
    return <Empty>{error}</Empty>;
  }
  if (files.length === 0) {
    return <Empty>No *.log files found.</Empty>;
  }
  if (filtered.length === 0) {
    return <Empty>No files match “{query.trim()}”.</Empty>;
  }

  return (
    <div className="flex-1 overflow-y-auto py-2">
      {grouped.map(([date, hours]) => (
        <div key={date} className="mb-1">
          <div className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
            {date}
          </div>
          {hours.map(([hour, hourFiles]) => (
            <div key={hour} className="ml-2">
              <div className="px-3.5 py-1 font-mono text-[11px] text-muted-2">
                {hour}:00
              </div>
              {hourFiles.map((f, idx) => {
                const isInA = f.path === paneA;
                const isInB = f.path === paneB;
                const isActive = activePane === "A" ? isInA : isInB;
                const isNewest = f === files[0];
                return (
                  <div
                    key={f.path}
                    className={`group flex cursor-pointer items-center justify-between border-l-2 py-1.5 pl-7 pr-3.5 ${
                      isActive
                        ? "border-accent bg-accent-soft"
                        : "border-transparent hover:bg-bg-3"
                    }`}
                    onClick={() => setPaneFile(activePane, f.path)}
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-[12px] text-fg">
                        {f.name}
                      </span>
                      <span className="text-[10px] text-muted">
                        {fmtSize(f.size)} · {fmtRelative(f.mtime)}
                        {isNewest ? (
                          <span className="ml-1 font-semibold text-[color:var(--live-dot)]">
                            ● newest
                          </span>
                        ) : null}
                      </span>
                    </div>
                    {splitEnabled ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPaneFile(activePane === "A" ? "B" : "A", f.path);
                        }}
                        className="ml-2 hidden rounded border border-border bg-bg px-1.5 py-0.5 text-[10px] text-muted hover:bg-bg-3 group-hover:inline-block"
                        title={`Open in pane ${activePane === "A" ? "B" : "A"}`}
                      >
                        →{activePane === "A" ? "B" : "A"}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-3.5 py-4 text-[11px] text-muted">{children}</div>
  );
}

// ── Grouping + formatting helpers ────────────────────────────────────────────

type Grouped = Array<[string, Array<[string, FileMeta[]]>]>;

function groupByDate(files: FileMeta[]): Grouped {
  // Preserve mtime-desc ordering inside the buckets by walking the input
  // sequence (already sorted) and pushing into Maps.
  const byDate = new Map<string, Map<string, FileMeta[]>>();
  for (const f of files) {
    const d = f.date ?? "—";
    const h = f.hour ?? "—";
    if (!byDate.has(d)) byDate.set(d, new Map());
    const hours = byDate.get(d)!;
    if (!hours.has(h)) hours.set(h, []);
    hours.get(h)!.push(f);
  }
  return [...byDate.entries()].map(([d, hours]) => [d, [...hours.entries()]]);
}

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fmtRelative(epoch: number): string {
  const diff = Date.now() / 1000 - epoch;
  if (diff < 60) return `${Math.round(diff)}s ago`;
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}
