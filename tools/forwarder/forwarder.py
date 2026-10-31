#!/usr/bin/env python3
"""Reference log forwarder for the log-geulis ingest endpoint.

Ships Standard Log Format lines from a host behind NAT to a central
log-geulis instance over HTTPS, with an on-disk buffer so a connectivity
gap doesn't lose lines.  Stdlib only — no third-party dependencies.

The forwarder is intentionally small and readable: it is *one* way to feed
``POST /api/ingest`` (see ``docs/INGEST.md``), not the only way.  Any HTTP
client that posts the same body works — ``curl``, Vector/Fluent Bit with an
HTTP sink, a shell loop, etc.

Pipeline:  source ``*.log`` files  ->  on-disk spool  ->  batched POST.

The valuable, well-tested core is :class:`DiskBuffer` (a crash-safe FIFO of
pending lines) and :class:`Forwarder` (batching + retry/backoff that honours
the endpoint's 429/413 signals).  Both take injectable collaborators so they
unit-test without a network or real sleeps.
"""

from __future__ import annotations

import argparse
import enum
import hashlib
import logging
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Callable, Iterable, Sequence

logger = logging.getLogger("forwarder")


class Outcome(enum.Enum):
    """How the server responded to a batch, normalised for the Forwarder."""

    OK = "ok"          # accepted — commit and move on
    RETRY = "retry"    # transient (429/5xx/network) — back off and retry
    SPLIT = "split"    # 413 — batch too big, halve and retry
    FATAL = "fatal"    # 401/403/4xx — misconfiguration, stop


class ForwarderError(RuntimeError):
    """Unrecoverable forwarder failure (e.g. bad token)."""


class DiskBuffer:
    """A crash-safe FIFO of pending log lines, backed by one spool file.

    Lines are appended as UTF-8 text, one per physical line.  ``peek`` reads
    the head without removing it; ``commit`` removes the first *n* lines only
    after they are durably delivered.  A crash mid-send simply re-delivers
    the uncommitted head on restart (at-least-once; the endpoint dedupes by
    batch id).
    """

    def __init__(self, path: Path) -> None:
        """Open (creating if needed) the spool file at *path*."""
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.touch(exist_ok=True)

    def append(self, lines: Iterable[str]) -> int:
        """Append *lines* to the tail of the spool.  Returns the count added."""
        count = 0
        with self.path.open("a", encoding="utf-8") as fh:
            for line in lines:
                fh.write(line.rstrip("\n") + "\n")
                count += 1
        return count

    def peek(self, max_lines: int) -> list[str]:
        """Return up to *max_lines* from the head without removing them."""
        out: list[str] = []
        with self.path.open("r", encoding="utf-8") as fh:
            for line in fh:
                out.append(line.rstrip("\n"))
                if len(out) >= max_lines:
                    break
        return out

    def commit(self, n: int) -> None:
        """Remove the first *n* lines (after a successful delivery)."""
        if n <= 0:
            return
        remaining = self.path.read_text(encoding="utf-8").split("\n")
        # split() on a trailing "\n" yields a final "" element; keep real lines.
        if remaining and remaining[-1] == "":
            remaining.pop()
        tail = remaining[n:]
        tmp = self.path.with_suffix(self.path.suffix + ".tmp")
        tmp.write_text("".join(line + "\n" for line in tail), encoding="utf-8")
        os.replace(tmp, self.path)

    def is_empty(self) -> bool:
        """True when no lines are pending."""
        return self.path.stat().st_size == 0


# A sender maps (lines, batch_id) -> (outcome, retry_after_seconds).
Sender = Callable[[Sequence[str], str], "tuple[Outcome, float]"]


class HttpSender:
    """Posts a batch to ``/api/ingest`` and normalises the response.

    Sends raw Standard Log Format text (``text/plain``); the endpoint
    auto-detects that shape, so the forwarder never has to wrap lines in
    JSON.  The batch id is content-derived and stable across retries, so a
    retried batch is deduped server-side rather than duplicated.
    """

    def __init__(self, url: str, token: str, *, source: str, stream: str,
                 timeout: float = 30.0) -> None:
        """Configure the sender for one (source, stream) target."""
        self.url = url.rstrip("/")
        self.token = token
        self.source = source
        self.stream = stream
        self.timeout = timeout

    def __call__(self, lines: Sequence[str], batch_id: str) -> tuple[Outcome, float]:
        """Send *lines* and return a normalised (outcome, retry_after)."""
        body = ("\n".join(lines) + "\n").encode("utf-8")
        request = urllib.request.Request(
            self.url,
            data=body,
            method="POST",
            headers={
                "Authorization": f"Bearer {self.token}",
                "Content-Type": "text/plain; charset=utf-8",
                "X-Ingest-Source": self.source,
                "X-Ingest-Stream": self.stream,
                "X-Ingest-Batch-Id": batch_id,
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as resp:
                if 200 <= resp.status < 300:
                    return Outcome.OK, 0.0
                return Outcome.RETRY, 0.0
        except urllib.error.HTTPError as exc:
            if exc.code == 413:
                return Outcome.SPLIT, 0.0
            if exc.code in (401, 403):
                return Outcome.FATAL, 0.0
            if exc.code == 429 or exc.code >= 500:
                retry_after = float(exc.headers.get("Retry-After", 0) or 0)
                return Outcome.RETRY, retry_after
            return Outcome.FATAL, 0.0
        except (urllib.error.URLError, TimeoutError):
            return Outcome.RETRY, 0.0


class Forwarder:
    """Drains a :class:`DiskBuffer` into a sender with retry/backoff.

    Honours the endpoint's backpressure: 429/5xx back off exponentially
    (respecting ``Retry-After``); 413 halves the batch size.  ``deliver``
    blocks until the buffer is drained or a fatal error is raised, so a
    daemon loop is just ``append new lines -> deliver -> sleep``.
    """

    def __init__(self, buffer: DiskBuffer, sender: Sender, *,
                 batch_max_lines: int = 1000,
                 base_backoff: float = 1.0,
                 max_backoff: float = 60.0,
                 sleep: Callable[[float], None] = time.sleep,
                 source: str = "host") -> None:
        """Wire the buffer and sender; collaborators are injectable for tests."""
        self.buffer = buffer
        self.sender = sender
        self.batch_max_lines = batch_max_lines
        self.base_backoff = base_backoff
        self.max_backoff = max_backoff
        self.sleep = sleep
        self.source = source
        self._backoff = base_backoff
        self._seq = 0  # increments per committed batch → unique batch ids

    def _batch_id(self, lines: Sequence[str]) -> str:
        """Content+sequence-derived id: stable across retries, unique per batch."""
        digest = hashlib.sha1("\n".join(lines).encode("utf-8")).hexdigest()[:12]
        return f"{self.source}-{self._seq}-{digest}"

    def deliver(self) -> int:
        """Drain the buffer.  Returns the number of lines delivered."""
        delivered = 0
        while True:
            batch = self.buffer.peek(self.batch_max_lines)
            if not batch:
                return delivered
            outcome, retry_after = self.sender(batch, self._batch_id(batch))
            if outcome is Outcome.OK:
                self.buffer.commit(len(batch))
                delivered += len(batch)
                self._seq += 1
                self._backoff = self.base_backoff
            elif outcome is Outcome.SPLIT:
                if self.batch_max_lines <= 1:
                    raise ForwarderError("single line rejected as too large")
                self.batch_max_lines = max(1, self.batch_max_lines // 2)
                logger.warning("batch too large; reducing to %d lines",
                               self.batch_max_lines)
            elif outcome is Outcome.RETRY:
                wait = min(retry_after or self._backoff, self.max_backoff)
                logger.info("transient failure; retrying in %.1fs", wait)
                self.sleep(wait)
                self._backoff = min(self._backoff * 2, self.max_backoff)
            else:  # FATAL
                raise ForwarderError("ingest rejected the request (auth/config?)")


def tail_new_lines(root: Path, offsets: dict[str, int]) -> list[str]:
    """Read lines appended to ``*.log`` files under *root* since last call.

    *offsets* maps a file path to the last byte offset read, and is updated
    in place.  A file that shrank (rotated/truncated) is re-read from zero.
    This is a simple poll-based tail; for high volume, prefer inotify.
    """
    new: list[str] = []
    for path in sorted(root.rglob("*.log")):
        key = str(path)
        try:
            size = path.stat().st_size
        except OSError:
            continue
        start = offsets.get(key, 0)
        if size < start:  # rotated/truncated
            start = 0
        if size == start:
            offsets[key] = size
            continue
        with path.open("r", encoding="utf-8", errors="replace") as fh:
            fh.seek(start)
            chunk = fh.read()
            offsets[key] = fh.tell()
        new.extend(line for line in chunk.split("\n") if line)
    return new


def run(args: argparse.Namespace) -> None:
    """Daemon loop: tail -> buffer -> deliver, forever."""
    buffer = DiskBuffer(Path(args.buffer))
    sender = HttpSender(args.url, args.token, source=args.source, stream=args.stream)
    forwarder = Forwarder(buffer, sender, batch_max_lines=args.batch,
                          source=args.source)
    offsets: dict[str, int] = {}
    root = Path(args.root)
    logger.info("forwarding %s -> %s as host=%s stream=%s",
                root, args.url, args.source, args.stream)
    while True:
        appended = buffer.append(tail_new_lines(root, offsets))
        if appended:
            logger.debug("spooled %d new lines", appended)
        forwarder.deliver()
        time.sleep(args.interval)


def build_parser() -> argparse.ArgumentParser:
    """CLI: flags fall back to INGEST_* / FORWARDER_* env vars."""
    p = argparse.ArgumentParser(description="log-geulis ingest forwarder")
    p.add_argument("--root", default=os.environ.get("FORWARDER_ROOT", "./logs"),
                   help="directory of *.log files to tail")
    p.add_argument("--url", default=os.environ.get("INGEST_URL"),
                   help="ingest endpoint, e.g. https://logs.example.com/api/ingest")
    p.add_argument("--token", default=os.environ.get("INGEST_TOKEN"),
                   help="bearer token bound to this host")
    p.add_argument("--source", default=os.environ.get("INGEST_SOURCE"),
                   help="host id to write as (must match the token's binding)")
    p.add_argument("--stream", default=os.environ.get("INGEST_STREAM", "-"),
                   help="stream/file id under the host")
    p.add_argument("--buffer", default=os.environ.get("FORWARDER_BUFFER", "./forwarder-spool.log"),
                   help="on-disk spool path")
    p.add_argument("--batch", type=int, default=int(os.environ.get("FORWARDER_BATCH", "1000")),
                   help="max lines per POST")
    p.add_argument("--interval", type=float, default=float(os.environ.get("FORWARDER_INTERVAL", "2.0")),
                   help="seconds between tail/flush passes")
    return p


def main(argv: Sequence[str] | None = None) -> int:
    """Entry point.  Returns a process exit code."""
    logging.basicConfig(level=logging.INFO,
                        format="%(asctime)s %(levelname)s %(name)s %(message)s")
    args = build_parser().parse_args(argv)
    missing = [n for n in ("url", "token", "source") if not getattr(args, n)]
    if missing:
        logger.error("missing required config: %s", ", ".join(missing))
        return 2
    try:
        run(args)
    except KeyboardInterrupt:
        return 0
    except ForwarderError as exc:
        logger.error("fatal: %s", exc)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
