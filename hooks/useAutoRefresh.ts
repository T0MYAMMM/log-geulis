"use client";

import { useEffect } from "react";

/**
 * Fire `tick` every `intervalMs` while `enabled` is true.  `intervalMs`
 * of 0 disables the loop entirely.
 */
export function useAutoRefresh(
  enabled: boolean,
  intervalMs: number,
  tick: () => void,
): void {
  useEffect(() => {
    if (!enabled || intervalMs <= 0) return;
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, tick]);
}
