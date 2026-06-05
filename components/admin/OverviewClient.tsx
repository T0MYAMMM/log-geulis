"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAppStore } from "@/store/useAppStore";
import { useUiStore } from "@/store/useUiStore";
import type { FileMeta, FilesResponse } from "@/lib/types";

import { ADMIN_NAV } from "./nav-config";
import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";
import { StatCard } from "./StatCard";
import {
  CalendarIcon,
  ChevronRightIcon,
  ClockIcon,
  FilesIcon,
  HardDriveIcon,
} from "./icons";

/**
 * Overview / landing page — read-only fleet summary built from
 * `/api/files` (file-level metadata only, so it stays cheap).  Recent
 * files deep-link into the live viewer with the file pre-selected.  The
 * topbar's global search filters the file list.
 */
export function OverviewClient() {
  const router = useRouter();
  const logRoot = useAppStore((s) => s.logRoot);
  const setPaneFile = useAppStore((s) => s.setPaneFile);
  const query = useUiStore((s) => s.query);

  const [files, setFiles] = useState<FileMeta[]>([]);
  const [root, setRoot] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = logRoot ? `/api/files?root=${encodeURIComponent(logRoot)}` : "/api/files";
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
        setRoot(data.root);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [logRoot]);

  const stats = useMemo(() => {
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    const days = new Set(files.map((f) => f.date).filter(Boolean));
    const newest = files[0]?.mtime ?? null; // files arrive mtime-desc
    return { count: files.length, totalSize, days: days.size, newest };
  }, [files]);

  const recent = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? files.filter((f) => f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q))
      : files;
    return matched.slice(0, 8);
  }, [files, query]);

  function openInViewer(path: string) {
    setPaneFile("A", path);
    router.push("/viewer");
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Monitor"
        title="Overview"
        description="Everything the visualizer can see under the active log root."
        actions={
          <Link
            href="/viewer"
            className="rounded-md border border-accent bg-accent px-3.5 py-2 text-[12px] font-semibold text-brand-foreground shadow-soft transition hover:brightness-105"
          >
            Open live viewer
          </Link>
        }
      />

      {error ? (
        <div className="mb-6 rounded-xl border border-error/40 bg-error-bg px-4 py-3 text-[13px] text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={FilesIcon}
          label="Log files"
          value={loading ? "…" : stats.count}
          hint={root || undefined}
        />
        <StatCard
          icon={CalendarIcon}
          label="Tracked days"
          value={loading ? "…" : stats.days}
          hint="Partitioned date folders"
        />
        <StatCard
          icon={HardDriveIcon}
          label="Total size"
          value={loading ? "…" : fmtSize(stats.totalSize)}
          hint="Across all .log files"
        />
        <StatCard
          icon={ClockIcon}
          label="Last activity"
          value={loading ? "…" : stats.newest ? fmtRelative(stats.newest) : "—"}
          hint="Newest file mtime"
        />
      </div>

      {/* Recent files */}
      <section className="mt-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-base font-semibold tracking-tight">Recent files</h3>
          {query.trim() ? (
            <span className="text-[11px] text-muted">filtered by “{query.trim()}”</span>
          ) : null}
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
          {loading ? (
            <Row muted>Loading…</Row>
          ) : recent.length === 0 ? (
            <Row muted>
              {files.length === 0
                ? "No .log files found under the active root."
                : "No files match the current search."}
            </Row>
          ) : (
            recent.map((f) => (
              <button
                key={f.path}
                type="button"
                onClick={() => openInViewer(f.path)}
                className="flex w-full items-center justify-between gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-bg-3"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-mono text-[12px] text-fg">{f.name}</span>
                  <span className="truncate text-[10px] text-muted">{f.path}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-[11px] text-muted">
                  <span>{fmtSize(f.size)}</span>
                  <span>{fmtRelative(f.mtime)}</span>
                  <ChevronRightIcon className="h-4 w-4" />
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Quick links */}
      <section className="mt-10">
        <h3 className="mb-3 font-display text-base font-semibold tracking-tight">Jump to</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_NAV.flatMap((g) => g.items)
            .filter((item) => item.href !== "/")
            .map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="flex h-full flex-col gap-2 rounded-xl border border-border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-brand/40 hover:shadow-lift"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <h4 className="text-[14px] font-semibold">{item.label}</h4>
                  </div>
                  <p className="text-[12px] text-muted">{item.description}</p>
                </Link>
              );
            })}
        </div>
      </section>
    </PageContainer>
  );
}

function Row({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <div className={`px-4 py-3 text-[12px] ${muted ? "text-muted" : "text-fg"}`}>
      {children}
    </div>
  );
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
