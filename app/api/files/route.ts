import { NextRequest, NextResponse } from "next/server";

import { scanLogFiles } from "@/lib/files";
import type { FilesResponse } from "@/lib/types";

import { resolveRoot } from "../_root";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const resolved = await resolveRoot(request.nextUrl.searchParams);
  if (resolved.kind === "err") return resolved.response;
  const files = await scanLogFiles(resolved.root);
  const body: FilesResponse = { root: resolved.root, files };
  return NextResponse.json(body);
}
