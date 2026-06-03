import { NextRequest, NextResponse } from "next/server";
import { stat, open } from "node:fs/promises";

import { countLines, safeResolve } from "@/lib/files";
import { parseLines } from "@/lib/parser";
import { getSettings } from "@/lib/config";

import { resolveRoot } from "../../_root";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events stream of new entries appended after the file was
 * opened.  Skips to end-of-file on connect so the client only sees
 * incremental updates — the initial backfill comes via /api/files/[path].
 *
 * Robust to:
 *   - partial UTF-8 sequences at chunk boundaries (decodes on the way)
 *   - lines that haven't finished writing yet (kept in a pending buffer)
 *   - the client closing the connection (AbortSignal stops the loop)
 */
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
    return NextResponse.json({ detail: (err as Error).message }, { status: 403 });
  }
  try {
    const s = await stat(abs);
    if (!s.isFile()) {
      return NextResponse.json({ detail: `not a file: ${relpath}` }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ detail: relpath }, { status: 404 });
  }

  const { tailPollIntervalMs } = getSettings();
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const encoder = new TextEncoder();
  const lineCountStart = await countLines(abs);

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const handle = await open(abs, "r");
      const stats = await handle.stat();
      let position = stats.size;            // start at end of file
      let lineNo = lineCountStart + 1;
      let pending = "";

      const aborted = () => request.signal.aborted;

      try {
        while (!aborted()) {
          const cur = await handle.stat();
          if (cur.size > position) {
            const bytesToRead = cur.size - position;
            const buf = Buffer.alloc(bytesToRead);
            const { bytesRead } = await handle.read(buf, 0, bytesToRead, position);
            position += bytesRead;
            pending += decoder.decode(buf.subarray(0, bytesRead), { stream: true });

            while (pending.includes("\n")) {
              const nl = pending.indexOf("\n");
              const raw = pending.slice(0, nl);
              pending = pending.slice(nl + 1);
              const [entry] = parseLines([raw], { startingLineNo: lineNo });
              lineNo += 1;
              if (entry) {
                const payload = JSON.stringify(entry);
                controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
              }
            }
          } else if (cur.size < position) {
            // File was truncated / rotated.  Reset position and continue.
            position = cur.size;
            pending = "";
          } else {
            await new Promise((r) => setTimeout(r, tailPollIntervalMs));
          }
        }
      } catch (err) {
        controller.error(err);
      } finally {
        await handle.close();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
