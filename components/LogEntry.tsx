"use client";

import { Fragment, memo } from "react";

import { statusClass, tokenize, type Token } from "@/lib/tokens";
import type { LogEntry } from "@/lib/types";

interface RowProps {
  entry: LogEntry;
  search: string;
}

/**
 * One log row.
 *
 *   ts (110px) │ lvl (70px) │ module (250px) │ message + continuations (1fr)
 *
 * The message column is tokenized for inline color cues (HTTP method,
 * status, paths, numbers, strings, …).  Search hits are wrapped with
 * `<mark>` *inside* each token so the highlight composes with the token
 * color rather than fighting it.
 *
 * Memo'd so the virtualizer doesn't repaint untouched rows when new
 * entries stream in.  Re-render is keyed off `entry` identity and the
 * `search` string.
 */
function LogEntryRow({ entry, search }: RowProps) {
  const lvlClass = `lvl lvl-${entry.level}`;
  return (
    <div className="entry-row">
      <div className="ts" title={entry.timestamp}>
        {formatTs(entry.timestamp)}
      </div>
      <div className={lvlClass}>{entry.level}</div>
      <div className="mod" title={entry.module}>
        {entry.module}
      </div>
      <div className="msg">
        <TokenizedText text={entry.message} search={search} />
        {entry.continuations.map((c, i) => (
          <span key={i} className="cont">
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

export const LogEntryRowMemo = memo(LogEntryRow, (a, b) => {
  return a.entry === b.entry && a.search === b.search;
});

// ── Renderer ────────────────────────────────────────────────────────────────

function TokenizedText({ text, search }: { text: string; search: string }) {
  const tokens = tokenize(text);
  return (
    <>
      {tokens.map((tok, i) => (
        <TokenSpan key={i} token={tok} search={search} />
      ))}
    </>
  );
}

function TokenSpan({ token, search }: { token: Token; search: string }) {
  const className = token.type === "text" ? undefined : `tok-${token.type}`;
  // Status tokens carry a data-status attribute so CSS picks the bucket color.
  const status = token.type === "status" ? statusClass(token) : null;
  const highlighted = highlight(token.text, search);
  if (!className && !status) {
    return <>{highlighted}</>;
  }
  return (
    <span className={className} data-status={status ?? undefined}>
      {highlighted}
    </span>
  );
}

function highlight(text: string, search: string): React.ReactNode {
  const q = search.trim();
  if (!q) return text;
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${safe})`, "ig");
  const parts = text.split(re);
  return parts.map((p, i) =>
    re.test(p) ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>,
  );
}

function formatTs(ts: string): string {
  const m = ts.match(/T(\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?)/);
  return m ? m[1] : ts;
}
