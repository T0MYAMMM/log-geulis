"use client";

import { ThemeToggle } from "./ThemeToggle";
import { ZoomControl } from "./ZoomControl";

interface HeaderProps {
  title: string;
}

/**
 * Persistent top chrome.
 *
 * Holds branding on the left, controls on the right.  Split + lock toggles
 * live inside the viewer (next to each pane's TimePicker) rather than up
 * here — they're per-pane affordances, not global ones.
 */
export function Header({ title }: HeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-bg-2 px-4">
      <h1 className="text-sm font-semibold tracking-tight">{title}</h1>
      <div className="flex items-center gap-3">
        <ZoomControl />
        <ThemeToggle />
      </div>
    </header>
  );
}
