"""Unit tests for the reference forwarder's buffer and retry/backoff core.

Run with:  python -m pytest tools/forwarder/test_forwarder.py
(or:       python -m unittest tools.forwarder.test_forwarder)
"""

from __future__ import annotations

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from forwarder import DiskBuffer, Forwarder, ForwarderError, Outcome


class DiskBufferTest(unittest.TestCase):
    """A crash-safe FIFO: append at the tail, commit from the head."""

    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.buffer = DiskBuffer(Path(self._tmp.name) / "spool.log")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_append_peek_commit_fifo_order(self) -> None:
        self.buffer.append(["a", "b", "c"])
        self.assertEqual(self.buffer.peek(2), ["a", "b"])
        self.buffer.commit(2)
        self.assertEqual(self.buffer.peek(10), ["c"])
        self.buffer.commit(1)
        self.assertTrue(self.buffer.is_empty())

    def test_survives_reopen(self) -> None:
        self.buffer.append(["x", "y"])
        reopened = DiskBuffer(self.buffer.path)
        self.assertEqual(reopened.peek(10), ["x", "y"])

    def test_commit_zero_is_noop(self) -> None:
        self.buffer.append(["only"])
        self.buffer.commit(0)
        self.assertEqual(self.buffer.peek(10), ["only"])


class _ScriptedSender:
    """Returns a queued sequence of outcomes, recording every batch id seen."""

    def __init__(self, outcomes: list[tuple[Outcome, float]]) -> None:
        self._outcomes = outcomes
        self.calls: list[tuple[list[str], str]] = []

    def __call__(self, lines, batch_id):  # type: ignore[no-untyped-def]
        self.calls.append((list(lines), batch_id))
        return self._outcomes.pop(0)


class ForwarderTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.buffer = DiskBuffer(Path(self._tmp.name) / "spool.log")
        self.slept: list[float] = []

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def _forwarder(self, sender, **kw) -> Forwarder:  # type: ignore[no-untyped-def]
        return Forwarder(self.buffer, sender, sleep=self.slept.append,
                         base_backoff=1.0, max_backoff=8.0, source="h1", **kw)

    def test_delivers_then_commits(self) -> None:
        self.buffer.append(["l1", "l2"])
        sender = _ScriptedSender([(Outcome.OK, 0.0)])
        delivered = self._forwarder(sender).deliver()
        self.assertEqual(delivered, 2)
        self.assertTrue(self.buffer.is_empty())

    def test_retries_with_exponential_backoff_then_succeeds(self) -> None:
        self.buffer.append(["l1"])
        sender = _ScriptedSender([
            (Outcome.RETRY, 0.0),  # backoff 1
            (Outcome.RETRY, 0.0),  # backoff 2
            (Outcome.OK, 0.0),
        ])
        self._forwarder(sender).deliver()
        self.assertEqual(self.slept, [1.0, 2.0])  # exponential
        self.assertTrue(self.buffer.is_empty())

    def test_retry_after_overrides_backoff(self) -> None:
        self.buffer.append(["l1"])
        sender = _ScriptedSender([(Outcome.RETRY, 5.0), (Outcome.OK, 0.0)])
        self._forwarder(sender).deliver()
        self.assertEqual(self.slept, [5.0])  # honoured Retry-After

    def test_batch_id_stable_across_retries_unique_after_commit(self) -> None:
        self.buffer.append(["same"])
        self.buffer.append(["same"])  # identical content, distinct batch
        sender = _ScriptedSender([
            (Outcome.RETRY, 0.0),  # first batch, attempt 1
            (Outcome.OK, 0.0),     # first batch, attempt 2 (same id)
            (Outcome.OK, 0.0),     # second batch (different id)
        ])
        self._forwarder(sender, batch_max_lines=1).deliver()
        id_attempt1 = sender.calls[0][1]
        id_attempt2 = sender.calls[1][1]
        id_second = sender.calls[2][1]
        self.assertEqual(id_attempt1, id_attempt2)   # stable across retry
        self.assertNotEqual(id_attempt1, id_second)  # unique despite same text

    def test_split_halves_batch_size(self) -> None:
        self.buffer.append(["l1", "l2", "l3", "l4"])
        sender = _ScriptedSender([
            (Outcome.SPLIT, 0.0),  # 4 too big -> 2
            (Outcome.OK, 0.0),     # send 2
            (Outcome.OK, 0.0),     # send remaining 2
        ])
        fwd = self._forwarder(sender, batch_max_lines=4)
        fwd.deliver()
        self.assertEqual(fwd.batch_max_lines, 2)
        self.assertTrue(self.buffer.is_empty())

    def test_fatal_raises_and_leaves_buffer(self) -> None:
        self.buffer.append(["l1"])
        sender = _ScriptedSender([(Outcome.FATAL, 0.0)])
        with self.assertRaises(ForwarderError):
            self._forwarder(sender).deliver()
        self.assertFalse(self.buffer.is_empty())  # not lost


if __name__ == "__main__":
    unittest.main()
