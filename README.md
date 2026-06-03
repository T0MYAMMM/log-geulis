# log-geulis

> *geulis* (Sundanese): beautiful — because your logs deserve to be.

**log-geulis** is two things that work together:

1. **A language-agnostic standard log format** — a single, simple wire format
   (`<TIMESTAMP> | <LEVEL> | <MODULE> | <MESSAGE>`) that *any* project can emit,
   whatever its language or logging library (Python `logging`, Node `pino` /
   `winston`, Go `slog` / `zap`, bare `print` / `console.log`, …). See
   [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md).
2. **A viewer for it** — a small web app that watches a folder of these log
   files and gives you a Grafana-style view of the newest runs: structured rows,
   level badges, search, time-range picker, auto-refresh, live tail, and a
   draggable split view for two files side-by-side.

It exists to *beautify* an otherwise unreadable logging system — turning raw
text into something you can actually scan, search, and analyze visually.

The format is the contract; the viewer is one consumer of it. Any project that
emits the [standard log format](docs/LOG_FORMAT.md) becomes instantly
visualizable — no per-project configuration. Drop the format into your app (see
[CLAUDE.md](CLAUDE.md) for an agent-driven adoption playbook that works in any
codebase), point log-geulis at the log folder, and go. The viewer itself is
built with Next.js, but adopting the format requires none of that stack — only
that your logs are written in the standard shape.

| | |
| ---------------- | ----------------------------------------------------------- |
| **Name**         | log-geulis (*geulis* = "beautiful" in Sundanese)           |
| **What**         | A language-agnostic standard log format + a viewer that renders it |
| **Why**          | Beautify logging — readable, scannable, visually analyzable logs |
| **Format**       | `<TIMESTAMP> \| <LEVEL> \| <MODULE> \| <MESSAGE>` — see [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md) |
| **Works with**   | Any language / logging library — Python, Node, Go, … (the format is just text) |
| **Viewer stack** | Next.js 14 (App Router) · React 18 · TypeScript · Zustand · Tailwind · Vitest |
| **Viewer runs on** | <http://localhost:8989> (Docker or `npm run dev`)         |
| **Adoption**     | [CLAUDE.md](CLAUDE.md) — drop into any project to convert its logging |
| **Scope**        | Single-user dev tool — bind to localhost only               |

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  log-geulis                                                ─ 12px +  ☀      │
├──────────────┬───────────────────────────────────────────────────────────────┤
│ Files        │  A  -.log  ●live  ☑INFO ☑WARN ☑ERROR  [search…]              │
│              │     1 234 of 2 800   ⏱ Last 1 hour  🔗 Sync  ↻ 10s ▾         │
│ 2026-05-28   │  ───────────────────────────────────────────────────────────  │
│  17:00 -.log │  17:02:47.123  INFO   scraper.auth   Capturing fingerprint    │
│  ● newest    │  17:03:15.456  INFO   scraper.http   Sending POST → /v2/…     │
│  16:00 …     │  17:03:15.700  INFO   httpx          "HTTP/1.1 200 OK"        │
│              │  17:03:18.789  ERROR  scraper.http   Timeout                  │
│              │      Traceback (most recent call last): …                     │
│ Logs root    │  ──── drag handle ─────────────────────────────────────       │
│ [/app/data/  │  B  job123.log  ●live  ☑INFO ☑ERROR  [search…]                │
│ Apply Reset  │     421 of 800                                                │
│ status…      │  17:00:01.000  INFO   scraper.cat   Exported 7 record(s)     │
└──────────────┴───────────────────────────────────────────────────────────────┘

   POST / GET / PUT / DELETE   →  yellow / green / cyan / red
   2xx / 3xx / 4xx / 5xx       →  green / amber / orange / red
   URLs, paths, JSON keys, numbers, [job=…] tags  →  colored per theme
```

## Two ways to use this

- **Adopt the format in your project** (any language). You don't need this repo
  running, or Node, or Docker — you only need your logs written in the standard
  shape. Hand [CLAUDE.md](CLAUDE.md) to an agent in your codebase and it will
  inventory your current logging, centralize a formatter, and route output to
  the partitioned `{root}/{YYYY-MM-DD}/{HH}/{file}.log` layout. Full spec and
  per-language recipes (Python / Node / Go) live in
  [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md).
- **Run the viewer** to look at those logs — see below.

## Run the viewer

From this directory:

```bash
docker compose up
```

Then open <http://localhost:8989>.  By default the visualizer reads
`./data/logs` (a folder inside this sub-project — drop any log file in
there and it'll appear in the sidebar within ~500 ms).  To watch a
different folder:

```bash
LOG_DIR=../data/logs docker compose up
```

You can also override the path *at runtime* from the UI — the Logs root
input in the sidebar accepts any absolute path that exists inside the
container.  Mount additional folders if you want them reachable:

```yaml
volumes:
  - ./data/logs:/app/data/logs:ro
  - /var/log/myapp:/extra/myapp:ro
```

## Features

| Feature                | Notes                                                                       |
| ---------------------- | --------------------------------------------------------------------------- |
| **Light + Dark**       | Light is GitHub-neutral; dark is official Dracula.  Theme persists.         |
| **Standard parser**    | Pipe-separated `ts │ LEVEL │ module │ message` with multi-line traceback continuations.  See [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md). |
| **Inline colorization**| HTTP methods, status codes, URLs, paths, JSON keys/strings, numbers, booleans, and `[job=…]` tags are tokenized + colored per terminal conventions.  Matches the active theme. |
| **Time picker**        | Grafana-style: quick presets (5m / 1h / 24h / 7d) + custom absolute + relative expressions (`now-30m`, `now-2h`). |
| **Auto-refresh**       | Off / 5s / 10s / 30s / 1m / 5m, per pane.                                  |
| **Live tail (SSE)**    | New lines stream in via Server-Sent Events; auto-scrolls if pinned.        |
| **Filters**            | Level checkboxes + substring search across module + message.               |
| **Search highlight**   | `<mark>` composes *inside* color tokens — the token's color is preserved.  |
| **Sort direction**     | Per-pane ↑ Oldest first / ↓ Newest first toggle.  Auto-scroll target flips with it; sort doesn't sync via the lock (it's a viewing preference). |
| **Split view**         | Up to two vertically-stacked panes with a draggable divider.               |
| **Sync lock**          | Optional time-range + refresh-interval sync between the two panes.         |
| **Zoom**               | Ctrl+wheel or +/- buttons; 10-22 px range; persists.                       |
| **Path control**       | Default path placeholder + override input + Apply/Reset.                   |
| **Virtualized**        | `@tanstack/react-virtual` keeps huge logs (50 k+ lines) smooth.            |
| **No auth**            | Single-user dev tool — bind to localhost only.                             |

### Inline color palette

The message column is tokenized in [`lib/tokens.ts`](lib/tokens.ts) and
rendered with per-theme CSS variables in [`app/globals.css`](app/globals.css).
The palette mirrors common terminal conventions (httpie / curl / bat),
tuned for each theme.

| Token            | Light                | Dracula                |
| ---------------- | -------------------- | ---------------------- |
| `GET`            | green                | green                  |
| `POST`           | amber                | yellow                 |
| `PUT`            | blue                 | cyan                   |
| `DELETE`         | red                  | red                    |
| `PATCH`          | purple               | pink                   |
| `2xx` status     | green                | green                  |
| `3xx` status     | amber                | yellow                 |
| `4xx` status     | orange               | orange                 |
| `5xx` status     | red                  | red                    |
| URL              | blue, underlined     | cyan, underlined       |
| Path             | dark teal            | muted cyan             |
| `'key':`         | rust, bold           | pink, bold             |
| `'value'`        | purple               | yellow                 |
| Number           | violet               | purple                 |
| `True/False/None`| orange, bold         | orange, bold           |
| Keyword          | violet, bold         | pink, bold             |
| `[job=…]`        | grey on muted bg     | comment on muted bg    |

The "keyword" set is intentionally narrow — verbs that show up in
workflow logs (`Sending`, `Exported`, `Loaded`, `Saved`, `Refreshing`,
`Capturing`, `Workflow`, `complete`, `attempt`, `skipped`, `missing`,
`ready`, `set`, `Headers`).  Anything else stays in the default message
color.

## Configuration

All settings come from environment variables; defaults live in
`lib/config.ts`.

| Variable                | Default                | Purpose                                                       |
| ----------------------- | ---------------------- | ------------------------------------------------------------- |
| `LOG_DIR`               | `/app/data/logs`       | Where the server reads logs from (mounted into the container).|
| `APP_TITLE`             | `log-geulis`           | Title shown in the header.                                    |
| `INITIAL_LINES`         | `2000`                 | Lines fetched on file open.  Live tail picks up from EOF.     |
| `TAIL_POLL_INTERVAL_MS` | `500`                  | Filesystem-poll cadence for the SSE tail.                     |

## Architecture

This is the layout of the **viewer**. Adopting the standard format in your own
project requires none of it — only [docs/LOG_FORMAT.md](docs/LOG_FORMAT.md) and
[CLAUDE.md](CLAUDE.md).

```
log-geulis/
├── Dockerfile                 # multistage node:20-alpine → standalone
├── docker-compose.yml         # port 8989, ./data/logs:/app/data/logs:ro
├── package.json               # next, react, zustand, react-resizable-panels, …
├── tsconfig.json
├── next.config.mjs            # output: "standalone"
├── tailwind.config.ts         # CSS vars proxied as theme colors
├── postcss.config.mjs
├── vitest.config.ts
├── data/
│   └── logs/.gitkeep          # default mount target (drop files here)
├── docs/
│   └── LOG_FORMAT.md          # the standard
├── app/
│   ├── layout.tsx             # theme + zoom bootstrap (no FOUC)
│   ├── page.tsx               # Server Component → <AppShell />
│   ├── globals.css            # theme tokens + entry-row + syntax tokens
│   └── api/
│       ├── _root.ts           # shared ?root= resolver
│       ├── settings/route.ts
│       ├── files/route.ts
│       ├── files/[...path]/route.ts
│       └── tail/[...path]/route.ts
├── components/
│   ├── AppShell.tsx           # composes Header + Sidebar + viewer
│   ├── Header.tsx             # title + zoom + theme
│   ├── ThemeToggle.tsx
│   ├── ZoomControl.tsx        # buttons + Ctrl±/0 + Ctrl-wheel
│   ├── Sidebar.tsx            # split toggle + PathControl + FileTree
│   ├── PathControl.tsx
│   ├── FileTree.tsx           # grouped by date/hour, "→B" handoff
│   ├── SplitViewer.tsx        # 2-pane, draggable divider
│   ├── LogPane.tsx            # toolbar + viewer for one file
│   ├── PaneToolbar.tsx        # pane badge + filters + search + extras
│   ├── TimePicker.tsx         # quick + absolute + relative
│   ├── RefreshPicker.tsx      # auto-refresh dropdown + ↻
│   ├── SortToggle.tsx         # ↑ Oldest / ↓ Newest first
│   ├── LockToggle.tsx         # split-view time sync
│   ├── LogViewer.tsx          # virtualized list
│   └── LogEntry.tsx           # memo'd row + token-colored message
├── hooks/
│   ├── useFileContent.ts      # GET /api/files/{p} + appendEntries
│   ├── useTail.ts             # SSE consumer
│   └── useAutoRefresh.ts
├── lib/
│   ├── parser.ts              # standard-format parser
│   ├── tokens.ts              # message tokenizer (HTTP / status / paths / …)
│   ├── files.ts               # walk + tail + safe-resolve
│   ├── time.ts                # relative expressions (now-1h)
│   ├── filter.ts              # entry filter + applySort (asc/desc)
│   ├── config.ts              # env-driven Settings
│   └── types.ts
├── store/
│   └── useAppStore.ts         # zustand: theme/zoom/panes/range/lock
└── __tests__/
    ├── parser.test.ts
    ├── tokens.test.ts
    ├── time.test.ts
    └── filter.test.ts
```

## Develop the viewer without Docker

```bash
npm install
LOG_DIR=./data/logs npm run dev
# → http://localhost:8989
```

Tests:

```bash
npm test          # one-shot
npm run test:watch
```

