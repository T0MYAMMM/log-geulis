# CLAUDE.md — Standard Logging Adoption Playbook

This repo is **log-geulis**: a generic Next.js app that watches a folder of
log files and renders them Grafana-style (level badges, search, time-range,
live tail, split view). It reads exactly one wire format — the
[Standard Log Format](docs/LOG_FORMAT.md).

This file has two audiences:

1. **An agent working *inside this repo*** — see [Working on the visualizer](#working-on-the-visualizer).
2. **An agent dropped into *another project* to make its logs visualizable** —
   see [The adoption mission](#the-adoption-mission). This is the primary use
   case. Copy this file (or its mission section) into the target project and
   follow it.

---

## The adoption mission

> Goal: make any project emit logs that this visualizer can render — without
> changing what the project *says*, only how it *writes* it.

You are an agent in a codebase that already logs something (stdlib `logging`,
`pino`, `winston`, `slog`, `zap`, `log.Printf`, bare `print`/`console.log`, …).
Your job is to converge all of its log output onto the
[Standard Log Format](docs/LOG_FORMAT.md):

```
<TIMESTAMP> | <LEVEL> | <MODULE> | <MESSAGE>
```

…and write those lines to the partitioned file layout the visualizer expects:

```
{root}/{YYYY-MM-DD}/{HH}/{file}.log
```

Do this as **incremental, testable steps**. Centralize the format in one place
(a formatter / handler), don't hand-edit thousands of call sites.

### Phase 1 — Deep dive (understand before you touch)

Produce a short written inventory before changing anything. Find:

1. **Logging entry points.** Grep for how the project logs today:
   - Python: `logging.getLogger`, `logging.basicConfig`, `dictConfig`,
     `logging.config`, `structlog`, raw `print(`.
   - Node/TS: `pino(`, `winston.createLogger`, `console.log/error/warn`,
     `debug(`.
   - Go: `slog.`, `log.New`, `zap.`, `logrus.`, `fmt.Print`.
   - Other: search for the words `logger`, `log`, `handler`, `formatter`.
2. **Where config lives.** Is there a central logging setup module, a
   `logging.yaml`/`logging.conf`, a factory function, or is it ad-hoc per file?
   The central spot is where you'll make the change.
3. **The current shape.** Capture 5–10 real sample lines. Note timestamp
   format, whether levels exist, whether a logger/module name is present, and
   how multi-line output (stack traces) is emitted.
4. **The module/source convention.** What identifies a log's origin today?
   (Python `__name__`, file path, package path, a service tag.) You'll map this
   to the `<MODULE>` field.
5. **Sinks.** Where do logs go now — stdout, a file, a rotating handler, a
   service? You'll add or redirect a sink to the partitioned file layout.

Report the inventory and the proposed change to the user **before** editing.
(Per repo philosophy: draft the plan, confirm, then code.)

### Phase 2 — Implement the formatter

Make the format change in **one** place. Map fields:

| Field         | Source                                          | Rule |
| ------------- | ----------------------------------------------- | ---- |
| `<TIMESTAMP>` | the record's creation time                      | ISO 8601, ms precision, explicit offset: `YYYY-MM-DDTHH:MM:SS.sss±HH:MM` |
| `<LEVEL>`     | the record's level                              | One of `DEBUG INFO WARNING ERROR CRITICAL`, uppercase, right-pad to 7 |
| `<MODULE>`    | the logger / source name                        | Dotted/path identifier, **no spaces, no pipes** (replace with `_`) |
| `<MESSAGE>`   | the rendered message + any exception/stack info | Continuations indented 4 spaces |

Separator is ` | ` — space-pipe-space. See language recipes in
[docs/LOG_FORMAT.md](docs/LOG_FORMAT.md#snippets) and the expanded ones below.

### Phase 3 — Route output to the partitioned layout

The visualizer groups the sidebar by `{root}/{YYYY-MM-DD}/{HH}/{file}.log`.
Add a file sink that writes there:

- One directory per day, one sub-directory per hour (use the **local** date/hour
  consistent with the timestamp offset).
- File name is free-form: `-.log` for a catch-all run, or embed a `job_id` /
  run id for per-run files.
- Keep stdout logging too if the project relies on it — just add the file sink
  alongside; don't break existing behavior.

### Phase 4 — Verify against the visualizer

1. Point the visualizer at the project's log root:
   ```bash
   LOG_DIR=/abs/path/to/your/logs docker compose up   # in this repo
   ```
   Then open <http://localhost:8989> and confirm rows parse: timestamps sort,
   levels badge correctly, modules show, tracebacks fold into their entry.
2. Add/extend a **unit test** for the formatter asserting a known record
   produces an exact expected line (lock the format down so it can't drift).
3. Run the project's own test + lint suite; fix fallout.

> **Shipping from another machine?** If the project runs on a different host
> (often behind NAT) than the visualizer, don't share a filesystem — **push**
> the lines to the visualizer's ingest endpoint instead. Point a file sink at
> the partitioned layout *and* a forwarder at `POST /api/ingest`; the server
> writes them under `{root}/{host}/{date}/{hour}/…` and everything renders the
> same. See [docs/INGEST.md](docs/INGEST.md) for the protocol, server config,
> and a ready-to-run reference forwarder (`tools/forwarder/`).

### Definition of done

- [ ] Inventory written and change confirmed with the user.
- [ ] A single central formatter emits the standard format.
- [ ] A file sink writes to `{root}/{YYYY-MM-DD}/{HH}/{file}.log`.
- [ ] Multi-line/exception output uses 4-space continuation indent.
- [ ] A formatter unit test pins the exact line shape.
- [ ] Lines render correctly in the visualizer.
- [ ] No secrets/PII in log output (see [guardrails](#guardrails)).

---

## Format quick reference

Full spec: [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md). The essentials:

```
2026-05-28T17:02:47.123+07:00 | INFO    | scraper.services.auth | Capturing fingerprint
2026-05-28T17:03:18.789+07:00 | ERROR   | scraper.clients.http  | Request failed
    Traceback (most recent call last):
      File "client.py", line 42, in request
    NetworkError: timeout
```

- **TIMESTAMP**: 29-char ISO 8601, `T` separator, **required** ms, `±HH:MM`
  offset (or `Z`). Sorts lexicographically.
- **LEVEL**: `DEBUG INFO WARNING ERROR CRITICAL`, padded to 7 (cosmetic; the
  parser trims it).
- **MODULE**: hierarchical source id, no spaces/pipes.
- **MESSAGE**: anything; continuation lines indented 4 spaces attach to the
  entry above. The parser ([lib/parser.ts](lib/parser.ts)) tolerates `±HHMM`
  offsets and missing ms to ease migration, but emit the canonical shape.

---

## Implementation recipes

### Python (stdlib `logging`)

Centralize in your logging setup module. A `Formatter` subclass gives the right
timestamp; the level pad and field layout come from the format string.

```python
import datetime as dt
import logging
from pathlib import Path

class StandardFormatter(logging.Formatter):
    """Emit `<ISO_TS> | <LEVEL> | <MODULE> | <MESSAGE>` with 4-space tracebacks."""

    def formatTime(self, record: logging.LogRecord, datefmt: str | None = None) -> str:
        tz = dt.datetime.now().astimezone().tzinfo
        ts = dt.datetime.fromtimestamp(record.created, tz)
        return ts.isoformat(timespec="milliseconds")

    def formatException(self, ei) -> str:
        text = super().formatException(ei)
        return "\n".join("    " + line for line in text.splitlines())

def configure_logging(log_root: Path, level: int = logging.INFO) -> None:
    now = dt.datetime.now().astimezone()
    log_dir = log_root / now.strftime("%Y-%m-%d") / now.strftime("%H")
    log_dir.mkdir(parents=True, exist_ok=True)

    fmt = StandardFormatter("%(asctime)s | %(levelname)-7s | %(name)s | %(message)s")
    file_handler = logging.FileHandler(log_dir / "-.log", encoding="utf-8")
    file_handler.setFormatter(fmt)

    logging.basicConfig(level=level, handlers=[file_handler])
```

Use module loggers everywhere: `logger = logging.getLogger(__name__)` →
`<MODULE>` becomes the dotted import path for free.

### Node / TypeScript (custom or pino)

```ts
import { createWriteStream } from "node:fs";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const LEVELS = ["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] as const;
type Level = (typeof LEVELS)[number];

function isoTs(d = new Date()): string {
  // toISOString() is UTC ("Z"); convert to ±HH:MM if you log in local time.
  return d.toISOString().replace("Z", "+00:00"); // YYYY-MM-DDTHH:MM:SS.sssZ → +00:00
}

function sink(root: string, d = new Date()) {
  const day = d.toISOString().slice(0, 10);
  const hour = String(d.getUTCHours()).padStart(2, "0");
  const dir = join(root, day, hour);
  mkdirSync(dir, { recursive: true });
  return createWriteStream(join(dir, "-.log"), { flags: "a" });
}

export function logLine(stream: NodeJS.WritableStream, level: Level, mod: string, msg: string) {
  const lvl = level.padEnd(7);
  const safeMod = mod.replace(/[\s|]/g, "_");
  stream.write(`${isoTs()} | ${lvl} | ${safeMod} | ${msg}\n`);
}
```

With **pino**, write a custom transport/formatter that maps `level` → the
five-level set and emits the pipe layout; route it to the partitioned file.

### Go (`log/slog`)

```go
type StdHandler struct{ w io.Writer }

func (h *StdHandler) Handle(_ context.Context, r slog.Record) error {
    ts := r.Time.Format("2006-01-02T15:04:05.000-07:00")
    lvl := fmt.Sprintf("%-7s", strings.ToUpper(r.Level.String()))
    mod := "app" // pull from a record attr by your convention
    _, err := fmt.Fprintf(h.w, "%s | %s | %s | %s\n", ts, lvl, mod, r.Message)
    return err
}
```

---

## Guardrails

Carried from the global engineering guidelines — apply them while adopting:

- **Never log secrets/PII** — passwords, tokens, API keys, personal data. Redact
  at the formatter if the project tends to log request bodies/headers.
- **One change, one place.** Convert at the formatter/handler, not per call site.
- **Don't break existing sinks.** Add the file sink; keep stdout if relied on.
- **Validate inputs at boundaries**, and never build SQL with f-strings if you
  touch query-logging code.
- **Tests alongside code** — pin the format with a unit test before moving on.

### Anti-patterns (from the spec)

- ❌ ` | ` inside a message (splits on the wrong pipe) — use `||` or rephrase.
- ❌ Variable-width timestamps (ms on some lines, not others).
- ❌ Monotonic / since-boot timestamps — not sortable across reboots.
- ❌ Raw newlines in an entry without the 4-space continuation indent.

---

## Working on the visualizer

If you're editing *this* repo (not adopting the format elsewhere):

```bash
npm install
LOG_DIR=./data/logs npm run dev   # → http://localhost:8989
npm test                          # vitest, one-shot
npm run test:watch
npm run lint
docker compose up                 # port 8989, mounts ./data/logs:ro
```

**Stack:** Next.js 14 (App Router) · React 18 · TypeScript · Zustand · Tailwind
· `@tanstack/react-virtual` · `react-resizable-panels` · Vitest.

**Where things live** (full map in [README.md](README.md#architecture)):

- `lib/parser.ts` — the standard-format parser (the contract). Changing the
  format means changing this **and** `docs/LOG_FORMAT.md` **and** the parser
  test together.
- `lib/tokens.ts` — message tokenizer (HTTP methods, status, URLs, paths…).
- `lib/{files,time,filter,config,types}.ts` — fs walk/tail, relative time,
  entry filter+sort, env settings, shared types.
- `app/api/**` — `files`, `files/[...path]`, `tail/[...path]` (SSE), `settings`.
- `components/**` — `AppShell` → `Header`/`Sidebar`/`SplitViewer`/`LogPane`/…
- `store/useAppStore.ts` — theme/zoom/panes/range/lock.
- `__tests__/**` — parser, tokens, time, filter.

**Conventions:** TypeScript with explicit types on exported functions; keep the
parser, the format doc, and the parser test in lockstep; pure logic in `lib/`
stays framework-free and unit-tested. Use **Conventional Commits**
(`feat:`, `fix:`, `docs:`, `test:`, `build:`, `chore:`, `refactor:`).
