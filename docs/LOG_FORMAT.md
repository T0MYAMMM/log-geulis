# Standard Log Format

A small, language-agnostic line format that any project can adopt. The
goal: every log line is unambiguous to parse, sortable by timestamp, and
visually scannable without tooling.

## The format

```
<TIMESTAMP> | <LEVEL> | <MODULE> | <MESSAGE>
```

Four fields, separated by ` | ` (space-pipe-space). Pipes are uncommon
inside human-written messages, which makes the format robust to splitting
without resorting to JSON.

### Example

```
2026-05-28T17:02:47.123+07:00 | INFO    | alfagift_scraper.services.auth_service | Capturing browser fingerprint via Playwright
2026-05-28T17:03:15.456+07:00 | WARNING | alfagift_scraper.services.auth_service | Could not extract fingerprint from page
2026-05-28T17:03:18.789+07:00 | ERROR   | alfagift_scraper.clients.http_client   | Request failed
    Traceback (most recent call last):
      File "client.py", line 42, in request
        raise NetworkError("timeout")
    NetworkError: timeout
```

## Field rules

### TIMESTAMP

ISO 8601 with millisecond precision and explicit UTC offset:

```
YYYY-MM-DDTHH:MM:SS.sss±HH:MM
```

- 29 characters, fixed width.
- `T` separator (not space) — matches RFC 3339.
- Milliseconds (`.sss`) are **required** — three digits.
- Offset is `±HH:MM` (with the colon) or the literal `Z` for UTC. The
  visualizer accepts both `±HHMM` and `±HH:MM` to ease migration.

Why this shape? It sorts lexicographically, is human-readable, parses
trivially in every standard library, and survives copy-paste into
spreadsheets / SQL.

### LEVEL

One of `DEBUG`, `INFO`, `WARNING`, `ERROR`, `CRITICAL`. Uppercase.
Right-padded to **7 characters** (length of `WARNING`) for visual
alignment, e.g. `INFO   `, `ERROR  `. The padding is cosmetic; the
visualizer trims it before display.

### MODULE

Hierarchical name identifying the source. Convention is the project's
own dotted import path:

- Python: the module's `__name__` — `alfagift_scraper.clients.http_client`.
- Node: package / file path — `services/auth.js` or `@scope/pkg`.
- Go: package import path — `github.com/acme/scraper/auth`.

**No spaces, no pipes.** Replace any forbidden characters with `_`.

### MESSAGE

The actual log message. Anything goes — single line, multi-line, key=value
pairs, JSON fragments. The first line of the message follows the third
pipe; subsequent lines (e.g. tracebacks) are indented with **4 spaces**
and treated as a continuation of the preceding entry.

```
2026-05-28T17:03:18.789+07:00 | ERROR   | scraper.http | Request failed
    Traceback (most recent call last):
      File "client.py", line 42, in request
    NetworkError: timeout
```

## Snippets

### Python (stdlib `logging`)

```python
import logging
import sys

class ISOFormatter(logging.Formatter):
    def formatTime(self, record, datefmt=None):
        import datetime
        ts = datetime.datetime.fromtimestamp(
            record.created, datetime.datetime.now().astimezone().tzinfo,
        )
        return ts.isoformat(timespec="milliseconds")

handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(ISOFormatter(
    fmt="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
))
logging.basicConfig(level=logging.INFO, handlers=[handler])
```

### Node (pino / custom)

```js
import { createWriteStream } from "node:fs";

function fmt(level, module, msg) {
  const ts = new Date().toISOString().replace("Z", "+00:00");
  const lvl = level.toUpperCase().padEnd(7);
  return `${ts} | ${lvl} | ${module} | ${msg}\n`;
}

process.stdout.write(fmt("info", "services/auth", "ready"));
```

### Go (`log/slog` handler)

```go
type StdHandler struct{ w io.Writer }

func (h *StdHandler) Handle(_ context.Context, r slog.Record) error {
    ts := r.Time.Format("2006-01-02T15:04:05.000-07:00")
    lvl := fmt.Sprintf("%-7s", strings.ToUpper(r.Level.String()))
    mod := r.Attrs["module"] // your convention
    _, err := fmt.Fprintf(h.w, "%s | %s | %s | %s\n", ts, lvl, mod, r.Message)
    return err
}
```

## File layout convention

The visualizer assumes logs are partitioned on disk:

```
{root}/{YYYY-MM-DD}/{HH}/{file}.log
```

- One directory per day, one sub-directory per hour.
- File name is free-form. Use `-.log` for the catch-all run, or include
  the `job_id` for per-run files.
- The visualizer will still surface files that aren't in this layout, but
  the date/hour grouping in the sidebar relies on it.

## Anti-patterns

- ❌ Embedding ` | ` in a message without escaping — splits on the wrong
  pipe. Use `||` or full sentences instead.
- ❌ Variable-width timestamps (some lines with ms, some without) — break
  alignment and sort ordering.
- ❌ Using `time.monotonic()` or millis-since-boot — not sortable across
  reboots.
- ❌ Embedding raw newlines inside a single entry without the 4-space
  continuation indent — the parser merges them incorrectly.
