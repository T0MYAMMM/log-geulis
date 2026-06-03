"use client";

import { useAppStore } from "@/store/useAppStore";

import { Header } from "./Header";
import { LogPane } from "./LogPane";
import { Sidebar } from "./Sidebar";
import { SplitViewer } from "./SplitViewer";
import { useServerSettings } from "./PathControl";

/**
 * Top-level client shell.  Renders the persistent chrome (Header + Sidebar)
 * and the main viewer area.  The split renderer arrives in Phase 7 and
 * replaces the single LogPane below.
 */
export function AppShell() {
  const settings = useServerSettings();
  const splitEnabled = useAppStore((s) => s.splitEnabled);
  const title = settings?.app_title ?? "Log Visualizer";
  const defaultLogDir = settings?.default_log_dir ?? "/app/data/logs";

  return (
    <div className="flex h-screen flex-col">
      <Header title={title} />
      <div className="flex min-h-0 flex-1">
        <Sidebar defaultLogDir={defaultLogDir} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg">
          {splitEnabled ? <SplitViewer /> : <LogPane paneId="A" />}
        </main>
      </div>
    </div>
  );
}
