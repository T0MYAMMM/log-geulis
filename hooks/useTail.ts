"use client";

import { useEffect, useRef, useState } from "react";

import type { LogEntry } from "@/lib/types";

export type TailStatus = "idle" | "live" | "error" | "closed";

/**
 * Subscribe to /api/tail/[path] via SSE.
 *
 * The callback fires for every parsed entry that arrives after the
 * connection opens.  The hook handles reconnection automatically:
 * EventSource browsers retry on its own, but we also tear down + rebuild
 * when filePath or root changes.
 */
export function useTail(
  filePath: string | null,
  root: string,
  onEntry: (entry: LogEntry) => void,
  enabled: boolean = true,
): TailStatus {
  const [status, setStatus] = useState<TailStatus>("idle");
  const callbackRef = useRef(onEntry);
  callbackRef.current = onEntry;

  useEffect(() => {
    if (!enabled || !filePath) {
      setStatus("idle");
      return;
    }
    const url = root
      ? `/api/tail/${encodePath(filePath)}?root=${encodeURIComponent(root)}`
      : `/api/tail/${encodePath(filePath)}`;
    const es = new EventSource(url);
    setStatus("live");

    es.onmessage = (evt) => {
      try {
        const entry: LogEntry = JSON.parse(evt.data);
        callbackRef.current(entry);
      } catch {
        /* ignore — bad frame */
      }
    };
    es.onerror = () => {
      setStatus("error");
    };
    return () => {
      es.close();
      setStatus("closed");
    };
  }, [filePath, root, enabled]);

  return status;
}

function encodePath(p: string): string {
  return p.split("/").map(encodeURIComponent).join("/");
}
