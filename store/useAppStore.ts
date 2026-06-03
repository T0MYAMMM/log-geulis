"use client";

/**
 * Global UI store.
 *
 * Persistence policy (localStorage via zustand/persist):
 *   - PERSIST   : theme, logFontSize, logRoot, splitEnabled, timeLocked,
 *                 each pane's levelFilters / refreshIntervalMs / timeRange,
 *                 active file path (so a reload lands on the same view).
 *   - EPHEMERAL : activePane, search (these reset on each session).
 *
 * The lock semantics: when timeLocked is true, setPaneTimeRange and
 * setPaneRefreshInterval propagate to both panes regardless of which one
 * the caller targeted.  Level filters and search stay per-pane.
 */

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_TIME_RANGE } from "@/lib/time";
import {
  LOG_LEVELS,
  type LogLevel,
  type PaneState,
  type RefreshIntervalMs,
  type SortDirection,
  type TimeRange,
} from "@/lib/types";

type Theme = "light" | "dark";
type PaneId = "A" | "B";

const allLevels = (): Record<LogLevel, boolean> =>
  Object.fromEntries(LOG_LEVELS.map((l) => [l, l !== "DEBUG"])) as Record<LogLevel, boolean>;

const emptyPane = (id: PaneId): PaneState => ({
  id,
  filePath: null,
  levelFilters: allLevels(),
  search: "",
  timeRange: { ...DEFAULT_TIME_RANGE },
  refreshIntervalMs: 0,
  sortDirection: "asc",
});

interface AppState {
  // ── Chrome ──
  theme: Theme;
  logFontSize: number;
  // ── Path ──
  logRoot: string;             // "" = use server default
  // ── Split ──
  splitEnabled: boolean;
  activePane: PaneId;
  timeLocked: boolean;
  panes: Record<PaneId, PaneState>;
  // ── Actions ──
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setLogFontSize: (n: number) => void;
  bumpLogFontSize: (delta: number) => void;
  setLogRoot: (s: string) => void;
  setSplitEnabled: (b: boolean) => void;
  setActivePane: (p: PaneId) => void;
  setTimeLocked: (b: boolean) => void;
  setPaneFile: (pane: PaneId, file: string | null) => void;
  setPaneSearch: (pane: PaneId, search: string) => void;
  setPaneLevelFilter: (pane: PaneId, level: LogLevel, on: boolean) => void;
  setPaneTimeRange: (pane: PaneId, range: TimeRange) => void;
  setPaneRefreshInterval: (pane: PaneId, ms: RefreshIntervalMs) => void;
  setPaneSortDirection: (pane: PaneId, direction: SortDirection) => void;
}

const FONT_MIN = 10;
const FONT_MAX = 22;
const FONT_DEFAULT = 12;
const clampFont = (n: number) => Math.max(FONT_MIN, Math.min(FONT_MAX, Math.round(n)));

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      theme: "light",
      logFontSize: FONT_DEFAULT,
      logRoot: "",
      splitEnabled: false,
      activePane: "A",
      timeLocked: false,
      panes: { A: emptyPane("A"), B: emptyPane("B") },

      setTheme: (t) => set({ theme: t }),
      toggleTheme: () => set({ theme: get().theme === "dark" ? "light" : "dark" }),
      setLogFontSize: (n) => set({ logFontSize: clampFont(n) }),
      bumpLogFontSize: (delta) => set({ logFontSize: clampFont(get().logFontSize + delta) }),
      setLogRoot: (s) => set({ logRoot: s }),
      setSplitEnabled: (b) => set({ splitEnabled: b }),
      setActivePane: (p) => set({ activePane: p }),
      setTimeLocked: (b) =>
        set((state) => {
          if (!b) return { timeLocked: false };
          // On enable, sync pane B to pane A so they start aligned.
          const a = state.panes.A;
          return {
            timeLocked: true,
            panes: {
              ...state.panes,
              B: {
                ...state.panes.B,
                timeRange: { ...a.timeRange },
                refreshIntervalMs: a.refreshIntervalMs,
              },
            },
          };
        }),

      setPaneFile: (pane, file) =>
        set((state) => ({
          panes: { ...state.panes, [pane]: { ...state.panes[pane], filePath: file } },
        })),

      setPaneSearch: (pane, search) =>
        set((state) => ({
          panes: { ...state.panes, [pane]: { ...state.panes[pane], search } },
        })),

      setPaneLevelFilter: (pane, level, on) =>
        set((state) => ({
          panes: {
            ...state.panes,
            [pane]: {
              ...state.panes[pane],
              levelFilters: { ...state.panes[pane].levelFilters, [level]: on },
            },
          },
        })),

      setPaneTimeRange: (pane, range) =>
        set((state) =>
          state.timeLocked
            ? {
                panes: {
                  A: { ...state.panes.A, timeRange: range },
                  B: { ...state.panes.B, timeRange: range },
                },
              }
            : {
                panes: { ...state.panes, [pane]: { ...state.panes[pane], timeRange: range } },
              },
        ),

      setPaneRefreshInterval: (pane, ms) =>
        set((state) =>
          state.timeLocked
            ? {
                panes: {
                  A: { ...state.panes.A, refreshIntervalMs: ms },
                  B: { ...state.panes.B, refreshIntervalMs: ms },
                },
              }
            : {
                panes: {
                  ...state.panes,
                  [pane]: { ...state.panes[pane], refreshIntervalMs: ms },
                },
              },
        ),

      // Sort direction is a viewing preference rather than a time control,
      // so it stays per-pane even when the time-range lock is engaged.
      setPaneSortDirection: (pane, direction) =>
        set((state) => ({
          panes: {
            ...state.panes,
            [pane]: { ...state.panes[pane], sortDirection: direction },
          },
        })),
    }),
    {
      name: "log-visualizer",
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? noopStorage : window.localStorage,
      ),
      partialize: (state) => ({
        theme: state.theme,
        logFontSize: state.logFontSize,
        logRoot: state.logRoot,
        splitEnabled: state.splitEnabled,
        timeLocked: state.timeLocked,
        panes: {
          A: {
            ...state.panes.A,
            search: "",  // never persist live search input
          },
          B: {
            ...state.panes.B,
            search: "",
          },
        },
      }),
    },
  ),
);

// ── SSR-safe noop storage for the persist middleware ─────────────────────────

const noopStorage: Storage = {
  length: 0,
  clear() {},
  getItem() {
    return null;
  },
  key() {
    return null;
  },
  removeItem() {},
  setItem() {},
};
