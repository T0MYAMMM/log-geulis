"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";

import { useAppStore } from "@/store/useAppStore";
import { useAnalyzeStore } from "@/store/useAnalyzeStore";

import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";
import { ChevronRightIcon, TrashIcon, UploadIcon } from "./icons";

/**
 * Paste & Upload — pure ingestion surface.
 *
 * Paste raw log text or drop/upload `.log` files; each becomes a *source*
 * parsed in the browser (no network). Sources are then opened in View Logs
 * via the source panel — this page intentionally has no viewer of its own,
 * keeping ingestion and viewing cleanly separated.
 */
export function AnalyzeWorkspace() {
  const router = useRouter();
  const sources = useAnalyzeStore((s) => s.sources);
  const addSource = useAnalyzeStore((s) => s.addSource);
  const removeSource = useAnalyzeStore((s) => s.removeSource);
  const clear = useAnalyzeStore((s) => s.clear);
  const setPanePastedSource = useAppStore((s) => s.setPanePastedSource);
  const setActivePane = useAppStore((s) => s.setActivePane);

  const [paste, setPaste] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handlePaste() {
    if (!paste.trim()) return;
    const n = sources.filter((s) => s.kind === "paste").length + 1;
    addSource({ name: `Pasted snippet ${n}`, kind: "paste", text: paste });
    setPaste("");
  }

  async function handleFiles(list: FileList | null) {
    if (!list) return;
    for (const file of Array.from(list)) {
      const text = await file.text();
      addSource({ name: file.name, kind: "upload", text });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function openInViewer(id: string) {
    setActivePane("A");
    setPanePastedSource("A", id);
    router.push("/viewer");
  }

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Tools"
        title="Paste & Upload"
        description="Bring ad-hoc logs in — paste text or drop files. Everything is parsed in your browser, then opened in View Logs. Nothing is uploaded to the server."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Paste */}
        <section className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-soft">
          <h3 className="font-display text-base font-semibold tracking-tight">Paste logs</h3>
          <p className="mt-0.5 text-[12px] text-muted">
            One entry per line in the standard format.
          </p>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") handlePaste();
            }}
            placeholder={
              "2026-05-28T17:02:47.123+07:00 | INFO    | app.module | message…\n\n⌘/Ctrl + Enter to add"
            }
            spellCheck={false}
            rows={8}
            className="mt-3 w-full flex-1 resize-y rounded-md border border-border bg-bg px-2.5 py-2 font-mono text-[11px] leading-relaxed text-fg outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={handlePaste}
            disabled={!paste.trim()}
            className="mt-3 self-start rounded-md border border-accent bg-accent px-3.5 py-2 text-[12px] font-semibold text-brand-foreground shadow-soft transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add pasted text
          </button>
        </section>

        {/* Upload */}
        <section className="flex flex-col rounded-xl border border-border bg-card p-5 shadow-soft">
          <h3 className="font-display text-base font-semibold tracking-tight">Upload files</h3>
          <p className="mt-0.5 text-[12px] text-muted">Accepts .log / .txt — multiple at once.</p>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={clsx(
              "mt-3 flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-10 text-center transition-colors",
              dragOver ? "border-accent bg-accent-soft" : "border-border hover:bg-bg-3",
            )}
          >
            <UploadIcon className="h-6 w-6 text-muted" />
            <p className="text-[13px] text-fg">Drop files here or click to browse</p>
            <p className="text-[11px] text-muted">Parsed locally — never uploaded</p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".log,.txt,text/plain"
            onChange={(e) => void handleFiles(e.target.files)}
            className="hidden"
          />
        </section>
      </div>

      {/* Sources */}
      <section className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-base font-semibold tracking-tight">
            Sources ({sources.length})
          </h3>
          {sources.length > 0 ? (
            <button
              type="button"
              onClick={clear}
              className="text-[11px] font-semibold uppercase tracking-wider text-muted hover:text-error"
            >
              Clear all
            </button>
          ) : null}
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
          {sources.length === 0 ? (
            <p className="px-4 py-4 text-[12px] text-muted">
              No sources yet. Paste text or upload a file to get started.
            </p>
          ) : (
            sources.map((src) => (
              <div
                key={src.id}
                className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-medium text-fg">{src.name}</span>
                  <span className="text-[11px] text-muted">
                    {src.kind} · {src.entries.length} entries · {src.lineCount} lines
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openInViewer(src.id)}
                    disabled={src.entries.length === 0}
                    className="flex items-center gap-1 rounded-md border border-border bg-bg px-2.5 py-1.5 text-[11px] font-semibold text-fg hover:bg-bg-3 disabled:cursor-not-allowed disabled:opacity-50"
                    title={
                      src.entries.length === 0
                        ? "No standard-format entries parsed"
                        : "Open in View Logs"
                    }
                  >
                    View in logs
                    <ChevronRightIcon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSource(src.id)}
                    className="grid size-8 place-items-center rounded-md border border-border bg-bg text-muted hover:text-error"
                    title="Remove source"
                    aria-label="Remove source"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </PageContainer>
  );
}
