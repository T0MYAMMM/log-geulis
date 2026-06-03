"use client";

import { useEffect, useState } from "react";

import { useAppStore } from "@/store/useAppStore";
import type { SettingsResponse } from "@/lib/types";

/**
 * Logs-root override.
 *
 * Default value (placeholder) is fetched from /api/settings so the UI
 * always tells the user *which* path will be used when the input is blank.
 * Apply just writes to the store — the FileTree subscribes to logRoot
 * and re-fetches automatically.
 */
export function PathControl({ defaultLogDir }: { defaultLogDir: string }) {
  const logRoot = useAppStore((s) => s.logRoot);
  const setLogRoot = useAppStore((s) => s.setLogRoot);
  const [draft, setDraft] = useState(logRoot);
  const [status, setStatus] = useState<{ text: string; kind: "ok" | "err" | "" }>({
    text: "",
    kind: "",
  });

  // Keep the input in sync if the store changes externally (e.g. localStorage hydration).
  useEffect(() => {
    setDraft(logRoot);
  }, [logRoot]);

  function apply() {
    setLogRoot(draft.trim());
  }
  function reset() {
    setDraft("");
    setLogRoot("");
  }

  return (
    <div className="flex flex-col gap-1.5 border-b border-border px-3.5 py-3">
      <label
        htmlFor="log-root"
        className="text-[10px] font-semibold uppercase tracking-wider text-muted"
      >
        Logs root
      </label>
      <input
        id="log-root"
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") apply();
        }}
        placeholder={defaultLogDir}
        spellCheck={false}
        className="w-full rounded border border-border bg-bg px-2 py-1 font-mono text-[11px] text-fg outline-none focus:border-accent"
      />
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={apply}
          className="rounded border border-accent bg-accent px-2.5 py-1 text-[11px] font-semibold text-white hover:brightness-95"
        >
          Apply
        </button>
        <button
          type="button"
          onClick={reset}
          className="rounded border border-border bg-bg px-2.5 py-1 text-[11px] font-semibold text-fg hover:bg-bg-3"
        >
          Reset
        </button>
      </div>
      <PathStatus
        defaultLogDir={defaultLogDir}
        active={logRoot || defaultLogDir}
        status={status}
        setStatus={setStatus}
      />
    </div>
  );
}

/**
 * Status line directly under the apply/reset row.
 *
 * Listens to the same /api/files call the tree makes (debounced via the
 * store) so we can surface "path does not exist" cleanly without
 * duplicating the fetch — we just hit settings + a HEAD-like ping.
 */
function PathStatus({
  defaultLogDir,
  active,
  status,
  setStatus,
}: {
  defaultLogDir: string;
  active: string;
  status: { text: string; kind: "ok" | "err" | "" };
  setStatus: (s: { text: string; kind: "ok" | "err" | "" }) => void;
}) {
  const logRoot = useAppStore((s) => s.logRoot);

  useEffect(() => {
    let cancelled = false;
    const url = logRoot
      ? `/api/files?root=${encodeURIComponent(logRoot)}`
      : "/api/files";
    fetch(url)
      .then(async (r) => {
        if (cancelled) return;
        if (r.ok) {
          setStatus({ text: `Reading from ${active}`, kind: "ok" });
        } else {
          const detail = await r.json().catch(() => ({ detail: r.statusText }));
          setStatus({ text: detail.detail ?? r.statusText, kind: "err" });
        }
      })
      .catch((e) => {
        if (!cancelled) setStatus({ text: `Network: ${e.message}`, kind: "err" });
      });
    return () => {
      cancelled = true;
    };
  }, [logRoot, active, setStatus]);

  const cls =
    status.kind === "err"
      ? "text-error"
      : status.kind === "ok"
        ? "text-[color:var(--live-dot)]"
        : "text-muted";

  return <p className={`min-h-[14px] font-mono text-[10px] ${cls}`}>{status.text}</p>;
}

/** Hook that fetches /api/settings once on mount. */
export function useServerSettings(): SettingsResponse | null {
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then(setSettings)
      .catch(() => setSettings(null));
  }, []);
  return settings;
}
