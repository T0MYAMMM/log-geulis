"use client";

import Link from "next/link";
import clsx from "clsx";

import { ADMIN_NAV } from "./nav-config";
import { NavLink } from "./NavLink";

/**
 * Persistent left rail, styled after the reference dashboard:
 *
 *   - Square brand tile (foreground fill) + name / sublabel.
 *   - Grouped nav (Monitor / Tools / System) with brand-tinted active items.
 *   - Footer status tile.
 *
 * Responsive behaviour is owned by {@link DashboardShell}: on desktop the
 * rail collapses to icons (`collapsed`); on mobile it slides in as an
 * overlay drawer (`mobileOpen`).
 */
export function AdminSidebar({
  brandName,
  collapsed,
  mobileOpen,
  onNavigate,
}: {
  brandName: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onNavigate: () => void;
}) {
  return (
    <aside
      className={clsx(
        // Mobile: off-canvas drawer pinned to the viewport edge.
        "fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col overflow-hidden border-r border-border bg-bg",
        "transition-[transform,width] duration-200 ease-out",
        // Desktop: a floating rounded panel inside the shell frame.
        "md:static md:z-auto md:translate-x-0 md:rounded-xl md:border md:border-border md:shadow-soft",
        collapsed ? "md:w-[60px]" : "md:w-[256px]",
        mobileOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full",
      )}
    >
      {/* Brand */}
      <Link
        href="/"
        onClick={onNavigate}
        className={clsx(
          "group/brand flex h-14 shrink-0 items-center gap-2.5 border-b border-border px-3",
          collapsed && "md:justify-center md:px-0",
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-fg text-sm font-bold text-bg transition-transform group-hover/brand:scale-105">
          {brandName.charAt(0).toUpperCase() || "L"}
        </span>
        <span
          className={clsx(
            "flex min-w-0 flex-col leading-tight",
            collapsed && "md:hidden",
          )}
        >
          <span className="truncate font-display text-[15px] font-semibold tracking-tight">
            {brandName}
          </span>
          <span className="truncate text-[10px] uppercase tracking-wider text-muted">
            Log Console
          </span>
        </span>
      </Link>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3">
        {ADMIN_NAV.map((group) => (
          <div key={group.id} className="mb-4 last:mb-0">
            <p
              className={clsx(
                "px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted",
                collapsed && "md:hidden",
              )}
            >
              {group.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.id}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div
        className={clsx(
          "flex shrink-0 items-center gap-2 border-t border-border px-4 py-3",
          collapsed && "md:justify-center md:px-0",
        )}
      >
        <span className="inline-block size-2 shrink-0 rounded-full bg-[color:var(--live-dot)]" />
        <span className={clsx("text-[11px] text-muted", collapsed && "md:hidden")}>
          Local instance · read-only
        </span>
      </div>
    </aside>
  );
}
