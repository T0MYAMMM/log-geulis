"use client";

/**
 * Ad-hoc log analysis store.
 *
 * Holds logs the user pastes or uploads on the /analyze page so they
 * survive in-app navigation without a server round-trip — parsing happens
 * entirely in the browser via {@link parseText}.  Deliberately NOT
 * persisted to localStorage: pasted dumps can be large and may contain
 * sensitive payloads, so they live for the session only.
 */

import { create } from "zustand";

import { parseText } from "@/lib/parser";
import type { LogEntry } from "@/lib/types";

export interface AnalyzeSource {
  id: string;
  name: string;
  /** Origin label shown as a small chip. */
  kind: "paste" | "upload";
  entries: LogEntry[];
  /** Raw physical line count (pre-parse), for the "N entries / M lines" hint. */
  lineCount: number;
}

interface AnalyzeState {
  sources: AnalyzeSource[];
  activeId: string | null;
  /** Parse `text` and add it as a source; returns the new source id. */
  addSource: (input: { name: string; kind: AnalyzeSource["kind"]; text: string }) => string;
  removeSource: (id: string) => void;
  setActive: (id: string) => void;
  clear: () => void;
}

let counter = 0;
function nextId(): string {
  counter += 1;
  return `src-${counter}`;
}

export const useAnalyzeStore = create<AnalyzeState>((set) => ({
  sources: [],
  activeId: null,

  addSource: ({ name, kind, text }) => {
    const id = nextId();
    const normalized = text.replace(/\r\n/g, "\n");
    const lineCount = normalized === "" ? 0 : normalized.replace(/\n$/, "").split("\n").length;
    const entries = parseText(normalized);
    const source: AnalyzeSource = { id, name, kind, entries, lineCount };
    set((s) => ({ sources: [...s.sources, source], activeId: id }));
    return id;
  },

  removeSource: (id) =>
    set((s) => {
      const sources = s.sources.filter((src) => src.id !== id);
      const activeId =
        s.activeId === id ? (sources[sources.length - 1]?.id ?? null) : s.activeId;
      return { sources, activeId };
    }),

  setActive: (id) => set({ activeId: id }),
  clear: () => set({ sources: [], activeId: null }),
}));
