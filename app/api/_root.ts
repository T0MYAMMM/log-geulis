/**
 * Resolve the effective log root for one request.
 *
 * `?root=` lets the client switch the directory without restarting the
 * container.  The value must be an absolute path that already exists as
 * a directory; otherwise we return a 4xx with a useful detail.
 */

import { stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

import { getSettings } from "@/lib/config";

export type RootResult =
  | { kind: "ok"; root: string }
  | { kind: "err"; response: NextResponse };

export async function resolveRoot(searchParams: URLSearchParams): Promise<RootResult> {
  const override = searchParams.get("root");
  if (!override) {
    return { kind: "ok", root: getSettings().defaultLogDir };
  }
  if (!path.isAbsolute(override)) {
    return {
      kind: "err",
      response: NextResponse.json(
        { detail: "root must be an absolute path" },
        { status: 400 },
      ),
    };
  }
  try {
    const s = await stat(override);
    if (!s.isDirectory()) {
      return {
        kind: "err",
        response: NextResponse.json(
          { detail: `path is not a directory: ${override}` },
          { status: 400 },
        ),
      };
    }
  } catch {
    return {
      kind: "err",
      response: NextResponse.json(
        { detail: `path does not exist inside the container: ${override}` },
        { status: 404 },
      ),
    };
  }
  return { kind: "ok", root: override };
}
