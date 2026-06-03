"use client";

import { useEffect, useState } from "react";

import type { FileContentResponse, LogEntry } from "@/lib/types";

interface State {
  entries: LogEntry[];
  loading: boolean;
  error: string | null;
  startingLineNo: number;
  /** Bumps every time the parent calls `refresh()`. */
  reloadKey: number;
}

/**
 * Fetch the parsed tail of a file.  Triggers on filePath or root change
 * — call the returned `refresh` to re-fetch on demand (Phase 6 uses this
 * for auto-refresh).
 */
export function useFileContent(
  filePath: string | null,
  root: string,
): {
  entries: LogEntry[];
  loading: boolean;
  error: string | null;
  startingLineNo: number;
  refresh: () => void;
  /** Append entries directly — used by the SSE tail hook. */
  appendEntries: (more: LogEntry[]) => void;
} {
  const [state, setState] = useState<State>({
    entries: [],
    loading: false,
    error: null,
    startingLineNo: 1,
    reloadKey: 0,
  });

  useEffect(() => {
    if (!filePath) {
      setState((s) => ({ ...s, entries: [], loading: false, error: null }));
      return;
    }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    const url = root
      ? `/api/files/${encodePath(filePath)}?root=${encodeURIComponent(root)}`
      : `/api/files/${encodePath(filePath)}`;
    fetch(url)
      .then(async (r) => {
        if (cancelled) return;
        if (!r.ok) {
          const detail = await r.json().catch(() => ({ detail: r.statusText }));
          setState((s) => ({
            ...s,
            entries: [],
            loading: false,
            error: detail.detail ?? r.statusText,
          }));
          return;
        }
        const data: FileContentResponse = await r.json();
        setState((s) => ({
          ...s,
          entries: data.entries,
          startingLineNo: data.starting_line_no,
          loading: false,
          error: null,
        }));
      })
      .catch((e) => {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false, error: e.message }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filePath, root, state.reloadKey]);

  return {
    entries: state.entries,
    loading: state.loading,
    error: state.error,
    startingLineNo: state.startingLineNo,
    refresh: () => setState((s) => ({ ...s, reloadKey: s.reloadKey + 1 })),
    appendEntries: (more) =>
      setState((s) => ({ ...s, entries: [...s.entries, ...more] })),
  };
}

/** Encode a relative path keeping forward slashes intact for the API route. */
function encodePath(p: string): string {
  return p.split("/").map(encodeURIComponent).join("/");
}
