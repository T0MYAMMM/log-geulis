import { NextRequest, NextResponse } from "next/server";
import { stat } from "node:fs/promises";

import { readTail, safeResolve } from "@/lib/files";
import { parseLines } from "@/lib/parser";
import { getSettings } from "@/lib/config";
import type { FileContentResponse } from "@/lib/types";

import { resolveRoot } from "../../_root";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: { path: string[] } },
) {
  const resolved = await resolveRoot(request.nextUrl.searchParams);
  if (resolved.kind === "err") return resolved.response;

  const relpath = context.params.path.join("/");

  let abs: string;
  try {
    abs = safeResolve(resolved.root, relpath);
  } catch (err) {
    return NextResponse.json(
      { detail: (err as Error).message },
      { status: 403 },
    );
  }

  let st: import("node:fs").Stats;
  try {
    st = await stat(abs);
  } catch {
    return NextResponse.json({ detail: relpath }, { status: 404 });
  }
  if (!st.isFile()) {
    return NextResponse.json(
      { detail: `not a file: ${relpath}` },
      { status: 400 },
    );
  }

  const { initialLines } = getSettings();
  const { lines, startingLineNo } = await readTail(abs, initialLines);
  const entries = parseLines(lines, { startingLineNo });

  const body: FileContentResponse = {
    path: relpath,
    size: st.size,
    mtime: st.mtimeMs / 1000,
    starting_line_no: startingLineNo,
    entries,
  };
  return NextResponse.json(body);
}
