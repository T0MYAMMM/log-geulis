/**
 * POST /api/ingest — receive standard-format log lines from remote hosts
 * and append them into the central partition layout.  All real logic lives
 * in lib/ingest/handler.ts (framework-light + unit-tested); this is a thin
 * adapter that wires in config and the bearer verifier.
 */

import type { NextRequest } from "next/server";

import { getIngestSettings, getSettings } from "@/lib/config";
import { loadBearerVerifier } from "@/lib/ingest/auth";
import { handleIngest } from "@/lib/ingest/handler";
import { maybeSweep } from "@/lib/ingest/retention";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest): Promise<Response> {
  const ingest = getIngestSettings();
  const root = getSettings().defaultLogDir;
  const response = await handleIngest(request, {
    verifier: loadBearerVerifier(),
    root,
    maxBatchBytes: ingest.maxBatchBytes,
    maxInFlight: ingest.maxInFlight,
  });

  // Keep central disk bounded without an external scheduler: a throttled,
  // fire-and-forget sweep that never blocks or fails the ingest response.
  maybeSweep(
    root,
    {
      maxAgeDays: ingest.retentionMaxAgeDays || null,
      maxTotalBytes: ingest.retentionMaxTotalBytes || null,
    },
    ingest.retentionSweepIntervalMs,
  );

  return response;
}
