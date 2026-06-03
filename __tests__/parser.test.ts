import { describe, expect, it } from "vitest";
import { parseLine, parseLines, parseText } from "@/lib/parser";

describe("parseLine", () => {
  it("matches the canonical ms+colon-offset shape", () => {
    const out = parseLine(
      "2026-05-28T17:02:47.123+07:00 | INFO    | scraper.auth | ready",
    );
    expect(out).not.toBeNull();
    expect(out!.level).toBe("INFO");
    expect(out!.module).toBe("scraper.auth");
    expect(out!.message).toBe("ready");
  });

  it("accepts the Z offset", () => {
    const out = parseLine(
      "2026-05-28T17:02:47.123Z | ERROR | scraper.http | boom",
    );
    expect(out).not.toBeNull();
    expect(out!.level).toBe("ERROR");
  });

  it("tolerates the migration shape with no milliseconds and ±HHMM offset", () => {
    const out = parseLine(
      "2026-05-28T17:02:47+0700 | WARNING | scraper.auth | older format",
    );
    expect(out).not.toBeNull();
    expect(out!.level).toBe("WARNING");
  });

  it("returns null for a non-log line", () => {
    expect(parseLine("not a log line at all")).toBeNull();
  });
});

describe("parseLines / parseText", () => {
  it("attaches continuation lines to the parent entry", () => {
    const text = [
      "2026-05-28T17:00:00.000+07:00 | ERROR   | x.y | boom",
      "    Traceback (most recent call last):",
      "      File 'x.py', line 42, in <module>",
      "    RuntimeError: kaboom",
      "2026-05-28T17:00:01.000+07:00 | INFO    | x.y | recovered",
    ].join("\n");

    const entries = parseText(text);
    expect(entries).toHaveLength(2);
    expect(entries[0].continuations).toHaveLength(3);
    expect(entries[1].message).toBe("recovered");
  });

  it("drops orphan continuations before the first entry", () => {
    const text = [
      "    leading garbage",
      "another orphan",
      "2026-05-28T17:00:00.000+07:00 | INFO | x.y | first",
    ].join("\n");

    const entries = parseText(text);
    expect(entries).toHaveLength(1);
    expect(entries[0].continuations).toHaveLength(0);
  });

  it("honours startingLineNo for live-tail numbering", () => {
    const text = [
      "2026-05-28T17:00:00.000+07:00 | INFO | x.y | a",
      "2026-05-28T17:00:01.000+07:00 | INFO | x.y | b",
    ].join("\n");

    const entries = parseText(text, 100);
    expect(entries[0].line_no).toBe(100);
    expect(entries[1].line_no).toBe(101);
  });

  it("preserves pipe characters that appear inside the message", () => {
    const out = parseLine(
      "2026-05-28T17:00:00.000+07:00 | INFO | x.y | a || b | c",
    );
    // First three pipe separators bind to the fixed fields; the rest is
    // the message verbatim.
    expect(out!.message).toBe("a || b | c");
  });
});
