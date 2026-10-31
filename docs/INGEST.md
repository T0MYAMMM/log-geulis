# Remote log ingest

log-geulis can receive logs **pushed** from other machines and render them
alongside local files. Remotes (typically behind NAT) dial out over HTTPS to
a single authenticated endpoint; the server writes the lines into its normal
partition layout, so the parser, viewer, live tail, and search all work
unchanged.

```
[remote behind NAT]                         [log-geulis host]
 project (Standard Log Format)                POST /api/ingest ─▶ {root}/{host}/{date}/{hour}/{stream}.log
   └─ forwarder ──dials out, HTTPS──▶         (bearer auth)            │
      (tails + buffers + retries)             retention sweeper ◀──────┘
                                              existing scanner / viewer (browse)
```

Logs are **centralized and retained** on the log-geulis host. Each remote is
namespaced by `host`, which becomes the top grouping in the sidebar.

---

## The endpoint — `POST /api/ingest`

### Auth

`Authorization: Bearer <token>` is required. Tokens are configured on the
server via `INGEST_TOKENS` (see [Server configuration](#server-configuration))
and each is **bound to one host**. A request may set `X-Ingest-Source`, but it
must equal the token's host — one remote cannot write as another. Terminate
TLS at a reverse proxy in front of the app.

### Envelope (headers)

| Header              | Required | Meaning |
| ------------------- | -------- | ------- |
| `Authorization`     | yes      | `Bearer <token>` |
| `X-Ingest-Source`   | no       | Host to write as. Defaults to the token's bound host; if set, must match it. |
| `X-Ingest-Stream`   | no       | Default stream/file id under the host (the `{stream}.log` leaf). Defaults to `-`. |
| `X-Ingest-Batch-Id` | no       | Opaque id. Re-sending the same id returns the prior result without re-writing (idempotent retry). |

### Body — two interchangeable shapes (auto-detected)

The server picks the shape from the first non-empty character: a `{` means
**NDJSON**, anything else is **raw text**. No `Content-Type` is needed
(a standard log line always starts with a timestamp digit, never `{`).

**1. Raw Standard Log Format text** — the simplest path. Pipe a log file
straight in; tracebacks (4-space–indented continuations) ride with their
entry:

```bash
cat app.log | curl -sS https://logs.example.com/api/ingest \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-Ingest-Source: api-prod-01" \
  -H "X-Ingest-Stream: run-42" \
  --data-binary @-
```

**2. NDJSON** — one JSON object per line, either a pre-rendered line or
structured fields the server renders into the canonical format:

```
{"line":"2026-06-05T14:23:01.123+07:00 | INFO    | app.boot | ready"}
{"ts":"2026-06-05T14:23:02.456+07:00","level":"error","module":"app.db","message":"boom","continuations":["Traceback (most recent call last):","NetworkError: timeout"]}
{"ts":"2026-06-05T14:23:03.000+07:00","level":"info","module":"app.web","message":"served","stream":"web"}
```

- `line` — a complete Standard Log Format line (validated, used as-is).
- `ts` + `level` + `module` + `message` (+ optional `continuations[]`) —
  the server uppercases/pads the level, sanitizes the module, and renders the
  pipe layout. `ts` must be ISO 8601 with a date/hour (it drives the
  partition).
- `stream` (per record, optional) — overrides `X-Ingest-Stream` for that line,
  so one batch can fan out to several files.

Records are partitioned by **their own timestamp**, not arrival time, so a
forwarder flushing a buffered backlog files late lines into the hour they
actually happened.

### Responses

`200` with a JSON summary:

```json
{
  "accepted": 128,
  "rejected": 2,
  "files": ["api-prod-01/2026-06-05/14/run-42.log"],
  "host": "api-prod-01",
  "batch_id": "abc123",
  "idempotent": false,
  "errors": [{ "index": 7, "detail": "`line` is not a standard-format log line" }]
}
```

Per-record failures are **soft**: malformed records are counted in `rejected`
(with a capped `errors` sample) and the good lines still land. Hard failures:

| Status | When | Forwarder should |
| ------ | ---- | ---------------- |
| `401`  | missing/invalid/revoked token | stop — fix the token |
| `403`  | `X-Ingest-Source` ≠ token's host | stop — fix the source |
| `413`  | batch exceeds `INGEST_MAX_BATCH_BYTES` | split the batch and retry |
| `429`  | too many concurrent ingests (`Retry-After` set) | back off and retry |

---

## Server configuration

Set on the log-geulis host (env vars). Tokens are read straight from the
environment and never pass through the client-facing settings response.

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `INGEST_TOKENS` | _(empty — ingest disabled)_ | Comma-separated `host=secret` pairs. `secret` is plaintext (hashed at load) or pre-hashed as `sha256:<hex>`. |
| `INGEST_MAX_BATCH_BYTES` | `5000000` | Max bytes per request (else `413`). |
| `INGEST_MAX_IN_FLIGHT` | `32` | Concurrent ingests before `429`. |
| `INGEST_RETENTION_MAX_AGE_DAYS` | `14` | Drop day-partitions older than this; `0` disables. |
| `INGEST_RETENTION_MAX_TOTAL_BYTES` | `10737418240` (10 GiB) | Evict oldest partitions past this total; `0` disables. |
| `INGEST_RETENTION_SWEEP_INTERVAL_MS` | `3600000` | Minimum gap between background retention sweeps. |

Generate a token and register it:

```bash
TOKEN=$(openssl rand -hex 24)
echo "give this to the remote: $TOKEN"
# server env — store only the hash if you prefer:
HASH=$(printf '%s' "$TOKEN" | sha256sum | cut -d' ' -f1)
export INGEST_TOKENS="api-prod-01=sha256:$HASH"
```

Retention runs opportunistically (throttled) after ingests, so no external
scheduler is required.

---

## The reference forwarder

`tools/forwarder/forwarder.py` is a dependency-free (stdlib-only) forwarder
that tails a directory of `*.log` files and ships them with an on-disk buffer
and retry/backoff. It is *one* convenient client — not required; anything that
posts the body above works.

```bash
INGEST_URL=https://logs.example.com/api/ingest \
INGEST_TOKEN=$TOKEN \
INGEST_SOURCE=api-prod-01 \
INGEST_STREAM=run-42 \
python3 tools/forwarder/forwarder.py --root /var/log/myapp
```

Key behaviour: lines are spooled to disk before sending (a connectivity gap
doesn't lose them), batches carry a content-stable `X-Ingest-Batch-Id` (so a
retried batch dedupes rather than duplicates), `429`/`5xx` back off
exponentially honouring `Retry-After`, and `413` halves the batch size.

Run it under systemd on the remote:

```ini
# /etc/systemd/system/log-forwarder.service
[Unit]
Description=log-geulis forwarder
After=network-online.target

[Service]
Environment=INGEST_URL=https://logs.example.com/api/ingest
Environment=INGEST_TOKEN=...      # or an EnvironmentFile=/etc/log-forwarder.env
Environment=INGEST_SOURCE=api-prod-01
Environment=INGEST_STREAM=-
ExecStart=/usr/bin/python3 /opt/log-geulis/tools/forwarder/forwarder.py --root /var/log/myapp
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Tests: `python3 -m unittest tools.forwarder.test_forwarder` (or `pytest`).

---

## Guardrails

- **No secrets/PII in log output** — the format change doesn't redact; do it
  at the source formatter (see [CLAUDE.md](../CLAUDE.md#guardrails)).
- **Keep the timestamp offset-local and sortable** — partitions and ordering
  depend on it (see [LOG_FORMAT.md](LOG_FORMAT.md)).
- **Terminate TLS at the edge** — the endpoint authenticates but does not
  itself do TLS.
