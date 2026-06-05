"use client";

import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";

import { FileTree } from "@/components/FileTree";
import { PathControl } from "@/components/PathControl";
import { useAppStore } from "@/store/useAppStore";
import { useAnalyzeStore } from "@/store/useAnalyzeStore";

import { ClipboardPasteIcon } from "./icons";

type Mode = "live" | "pasted";

/**
 * Right-hand source panel for View Logs.
 *
 * "Live" is just one kind of source, so this panel lets the user switch
 * between **server files** (live, tailed) and **pasted / uploaded** logs
 * (ingested on the Paste & Upload page). Whatever is picked here drives the
 * active viewer pane. Sitting on the right balances the layout against the
 * app sidebar on the left.
 */
export function ViewerSourcePanel({ defaultLogDir }: { defaultLogDir: string }) {
  const splitEnabled = useAppStore((s) => s.splitEnabled);
  const setSplitEnabled = useAppStore((s) => s.setSplitEnabled);
  const activePane = useAppStore((s) => s.activePane);
  const activePastedId = useAppStore((s) => s.panes[activePane].pastedSourceId);
  const setPanePastedSource = useAppStore((s) => s.setPanePastedSource);

  const sources = useAnalyzeStore((s) => s.sources);

  // Default the tab to whatever the active pane is currently showing.
  const [mode, setMode] = useState<Mode>(activePastedId ? "pasted" : "live");

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-border bg-bg-2">
      {/* Header: title + split toggle */}
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
          Source
        </h2>
        <button
          type="button"
          onClick={() => setSplitEnabled(!splitEnabled)}
          className={clsx(
            "rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            splitEnabled
              ? "border-accent bg-accent-soft text-accent"
              : "border-border text-muted hover:bg-bg-3",
          )}
          title={splitEnabled ? "Disable split view" : "Enable split view (2 panes)"}
        >
          {splitEnabled ? "Split ▣" : "Split ▢"}
        </button>
      </div>

      {/* Segmented source-type control */}
      <div className="flex gap-1 border-b border-border p-2">
        <SegButton active={mode === "live"} onClick={() => setMode("live")}>
          Live files
        </SegButton>
        <SegButton active={mode === "pasted"} onClick={() => setMode("pasted")}>
          Pasted / Uploaded
        </SegButton>
      </div>

      {mode === "live" ? (
        <>
          <PathControl defaultLogDir={defaultLogDir} />
          <FileTree />
        </>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto py-1">
          {sources.length === 0 ? (
            <div className="px-3.5 py-6 text-center">
              <ClipboardPasteIcon className="mx-auto h-6 w-6 text-muted" />
              <p className="mt-2 text-[12px] text-muted">No pasted or uploaded logs yet.</p>
              <Link
                href="/analyze"
                className="mt-2 inline-block rounded-md border border-accent bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-brand-foreground hover:brightness-105"
              >
                Go to Paste &amp; Upload
              </Link>
            </div>
          ) : (
            sources.map((src) => {
              const active = src.id === activePastedId;
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setPanePastedSource(activePane, src.id)}
                  className={clsx(
                    "flex w-full items-center justify-between gap-2 border-l-2 px-3.5 py-2 text-left",
                    active
                      ? "border-accent bg-accent-soft"
                      : "border-transparent hover:bg-bg-3",
                  )}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-[12px] text-fg">{src.name}</span>
                    <span className="text-[10px] text-muted">
                      {src.kind} · {src.entries.length} entries
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}

function SegButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors",
        active ? "bg-accent text-brand-foreground" : "text-muted hover:bg-bg-3",
      )}
    >
      {children}
    </button>
  );
}
