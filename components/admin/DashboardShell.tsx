"use client";

import { useCallback, useEffect, useState } from "react";

import { useServerSettings } from "@/components/PathControl";
import { useAppStore } from "@/store/useAppStore";

import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";

const COLLAPSE_KEY = "lg-sidebar-collapsed";

/**
 * Admin chrome wrapper mounted by the route-group layout.
 *
 * Owns the two pieces of responsive sidebar state the reference dashboard
 * gets from shadcn's `SidebarProvider`, reimplemented natively so we keep
 * this repo's lean stack:
 *
 *   - `collapsed`  — desktop icon-rail toggle, persisted to localStorage,
 *                    also bound to ⌘/Ctrl+B.
 *   - `mobileOpen` — off-canvas drawer for narrow viewports.
 *
 * The single topbar trigger does the right thing per viewport.
 *
 * Layout is an *inset / floating shell*: the whole window is a muted frame
 * (`bg-bg-2`) with padding, and the sidebar + the topbar-plus-content panel
 * float inside it as rounded, bordered, shadowed surfaces — so no chrome is
 * glued to the viewport edge.
 */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const settings = useServerSettings();
  const brandName = settings?.app_title ?? "log-geulis";
  const uiZoom = useAppStore((s) => s.uiZoom);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Whole-website scale (Settings → Interface scale). CSS `zoom` keeps
  // layout math simple and scales the fixed mobile drawer correctly too.
  useEffect(() => {
    document.documentElement.style.zoom = String(uiZoom);
  }, [uiZoom]);

  // Restore the persisted desktop collapse preference after mount (avoids
  // an SSR/client mismatch — the server can't read localStorage).
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const setCollapsedPersist = useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleSidebar = useCallback(() => {
    const desktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 768px)").matches;
    if (desktop) setCollapsedPersist(!collapsed);
    else setMobileOpen((o) => !o);
  }, [collapsed, setCollapsedPersist]);

  // ⌘/Ctrl+B mirrors the reference dashboard's collapse shortcut.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  return (
    <div className="flex h-screen w-full gap-2.5 overflow-hidden bg-bg-2 p-2.5 md:gap-3 md:p-3">
      <AdminSidebar
        brandName={brandName}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onNavigate={() => setMobileOpen(false)}
      />

      {/* Mobile drawer backdrop */}
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      ) : null}

      {/* Floating content panel — topbar + page, rounded + shadowed. */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-bg shadow-soft">
        <AdminTopbar onToggleSidebar={toggleSidebar} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
