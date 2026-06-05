import { DashboardShell } from "@/components/admin/DashboardShell";

/**
 * Admin route-group layout.
 *
 * Wraps every page (`/`, `/viewer`, `/analyze`, `/settings`) in the
 * persistent dashboard chrome — collapsible sidebar + topbar — adopting
 * the reference project's admin structure on this repo's own stack.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
