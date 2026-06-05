/**
 * Standard content-page wrapper for the scrollable admin pages
 * (Overview, Settings).
 *
 * Provides the dashboard's outer layout contract:
 *   - a single scroll container that fills the shell's main area,
 *   - generous, responsive page gutters (so content never hugs the chrome),
 *   - a centered max-width column so content stays readable and balanced on
 *     wide monitors instead of stretching edge-to-edge.
 *
 * Full-bleed workspaces (the viewer + analyze split layouts) deliberately
 * opt out of this — they manage their own dense, IDE-style chrome.
 */
export function PageContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="mx-auto w-full max-w-7xl px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
        {children}
      </div>
    </div>
  );
}
