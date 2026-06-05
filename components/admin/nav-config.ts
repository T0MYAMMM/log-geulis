/**
 * Admin navigation model.
 *
 * Mirrors the reference dashboard's grouped-sidebar shape (label + items)
 * but trimmed to the four surfaces this tool actually has.  The topbar
 * derives the page title from the same data, so a route and its label
 * never drift apart.
 */

import type { ComponentType, SVGProps } from "react";

import {
  ClipboardPasteIcon,
  LayoutDashboardIcon,
  ScrollTextIcon,
  SettingsIcon,
} from "./icons";

export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Short blurb used on the overview quick-links, not in the sidebar. */
  description: string;
}

export interface AdminNavGroup {
  id: string;
  label: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    id: "monitor",
    label: "Monitor",
    items: [
      {
        id: "overview",
        label: "Overview",
        href: "/",
        icon: LayoutDashboardIcon,
        description: "Fleet-wide log stats and recent activity.",
      },
      {
        id: "viewer",
        label: "View Logs",
        href: "/viewer",
        icon: ScrollTextIcon,
        description: "Browse server files (live) or pasted/uploaded sources.",
      },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    items: [
      {
        id: "analyze",
        label: "Paste & Upload",
        href: "/analyze",
        icon: ClipboardPasteIcon,
        description: "Drop or paste raw logs and analyze them in-browser.",
      },
    ],
  },
  {
    id: "system",
    label: "System",
    items: [
      {
        id: "settings",
        label: "Settings",
        href: "/settings",
        icon: SettingsIcon,
        description: "Server configuration and viewer preferences.",
      },
    ],
  },
];

/** Flat list — used to resolve the active page title from a pathname. */
export const ALL_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV.flatMap((g) => g.items);

/** Longest-prefix match so `/viewer/...` still resolves to "Live Viewer". */
export function navItemForPath(pathname: string): AdminNavItem | undefined {
  let best: AdminNavItem | undefined;
  for (const item of ALL_NAV_ITEMS) {
    if (item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)) {
      if (!best || item.href.length > best.href.length) best = item;
    }
  }
  return best;
}
