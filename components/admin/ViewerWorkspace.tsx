"use client";

import { useServerSettings } from "@/components/PathControl";
import { LogPane } from "@/components/LogPane";
import { SplitViewer } from "@/components/SplitViewer";
import { useAppStore } from "@/store/useAppStore";

import { ViewerSourcePanel } from "./ViewerSourcePanel";

/**
 * View Logs — the log viewer mounted inside the admin shell.
 *
 * Layout is balanced: the viewer fills the left, and the source panel sits
 * on the right (mirroring the app sidebar on the far left). The source
 * panel lets the user pick a live server file or a pasted/uploaded source.
 */
export function ViewerWorkspace() {
  const settings = useServerSettings();
  const splitEnabled = useAppStore((s) => s.splitEnabled);
  const defaultLogDir = settings?.default_log_dir ?? "/app/data/logs";

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg">
        {splitEnabled ? <SplitViewer /> : <LogPane paneId="A" />}
      </main>
      <ViewerSourcePanel defaultLogDir={defaultLogDir} />
    </div>
  );
}
