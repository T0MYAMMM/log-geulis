"use client";

/**
 * Tiny cross-page UI store.
 *
 * Currently just the topbar's global file-name query — the reference
 * dashboard puts a search box in the topbar, and here it filters the file
 * lists on the Overview and the viewer's file tree.  Ephemeral by design.
 */

import { create } from "zustand";

interface UiState {
  query: string;
  setQuery: (q: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  query: "",
  setQuery: (q) => set({ query: q }),
}));
