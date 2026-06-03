import { AppShell } from "@/components/AppShell";

/**
 * Server Component entry — just mounts the client shell.  All dynamic UI
 * lives in `AppShell` since it consumes the Zustand store.
 */
export default function Page() {
  return <AppShell />;
}
