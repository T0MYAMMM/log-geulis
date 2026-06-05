"use client";

import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/ThemeToggle";
import { ZoomControl } from "@/components/ZoomControl";
import { useUiStore } from "@/store/useUiStore";

import { navItemForPath } from "./nav-config";
import { AlertTriangleIcon, PanelLeftIcon } from "./icons";

/**
 * Top chrome, modeled on the reference dashboard's topbar:
 *
 *   - Sidebar trigger (collapses the rail on desktop, opens the drawer on
 *     mobile — the shell decides which based on viewport width).
 *   - Global file search (filters Overview + the viewer file tree).
 *   - Page title derived from the active route.
 *   - Right slot: zoom + theme utilities, then a notifications bell.
 */
export function AdminTopbar({
  onToggleSidebar,
  actions,
}: {
  onToggleSidebar: () => void;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const current = navItemForPath(pathname);
  const query = useUiStore((s) => s.query);
  const setQuery = useUiStore((s) => s.setQuery);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="grid size-9 shrink-0 place-items-center rounded-md border border-border text-fg hover:bg-bg-3"
        title="Toggle sidebar (⌘/Ctrl + B)"
        aria-label="Toggle sidebar"
      >
        <PanelLeftIcon className="h-4 w-4" />
      </button>

      <h1 className="hidden shrink-0 font-display text-base font-semibold tracking-tight sm:block">
        {current?.label ?? "log-geulis"}
      </h1>

      <div className="relative ml-1 hidden max-w-xs flex-1 sm:block">
        <SearchIcon />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search files…"
          spellCheck={false}
          className="w-full rounded-md border border-border bg-bg py-1.5 pl-8 pr-2.5 text-[12px] text-fg outline-none transition-colors focus:border-accent"
        />
      </div>

      <div className="ml-auto flex items-center gap-2">
        {actions}
        <ZoomControl />
        <ThemeToggle />
        <button
          type="button"
          className="grid size-9 place-items-center rounded-md border border-border text-fg hover:bg-bg-3"
          title="Notifications"
          aria-label="Notifications"
        >
          <AlertTriangleIcon className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      aria-hidden
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
