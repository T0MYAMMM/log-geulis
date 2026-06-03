import { NextResponse } from "next/server";
import { existsSync } from "node:fs";

import { getSettings } from "@/lib/config";
import type { SettingsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse<SettingsResponse>> {
  const s = getSettings();
  return NextResponse.json({
    default_log_dir: s.defaultLogDir,
    default_log_dir_exists: existsSync(s.defaultLogDir),
    app_title: s.appTitle,
    initial_lines: s.initialLines,
    tail_poll_interval_ms: s.tailPollIntervalMs,
  });
}
