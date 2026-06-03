/**
 * Lightweight tokenizer for log messages.
 *
 * The goal is "readable at a glance" colorization that matches the
 * conventions tools like httpie / curl / bat use:
 *
 *   - HTTP methods get distinct hues (GET green, POST yellow, etc.)
 *   - HTTP status codes are bucketed by class (2xx green … 5xx red)
 *   - URLs and paths stand out from prose
 *   - Quoted strings, numbers, booleans, and JSON keys read as code
 *   - The `[job=...]` tag stays muted but distinct
 *
 * Anything that doesn't match a pattern is emitted as a `text` token so
 * the consumer renders it with the default message color.
 *
 * The tokenizer makes a single linear pass via one composite regex — O(n)
 * over the input — so it stays cheap on the multi-KB Headers dumps.
 */

export type TokenType =
  | "text"
  | "url"
  | "status"        // "HTTP/1.1 200 OK" — we color the whole phrase by class
  | "method-get"
  | "method-post"
  | "method-put"
  | "method-delete"
  | "method-patch"
  | "method-head"
  | "method-options"
  | "path"
  | "jobtag"
  | "string"
  | "key"           // JSON-ish 'key': prefix
  | "number"
  | "bool"
  | "keyword";

export interface Token {
  type: TokenType;
  text: string;
}

// Ordered alternatives — the first one to match at each position wins.
// Keep URL before path; status before method/number; key before string;
// keyword last so it doesn't poach matches from the structural patterns.
const PATTERNS: Array<{ type: TokenType | "method" | "status-class"; re: string }> = [
  { type: "jobtag", re: /\[job=[^\]]+\]/.source },
  { type: "url", re: /https?:\/\/[^\s'"<>)]+/.source },
  {
    type: "status-class",
    // "HTTP/1.1 200 OK" or just the bare "HTTP/1.1 200"
    re: /HTTP\/[\d.]+\s+\d{3}(?:\s+[A-Z][A-Za-z ]*)?/.source,
  },
  { type: "method", re: /\b(?:GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\b/.source },
  { type: "key", re: /'[\w.-]+'(?=\s*:)/.source },
  { type: "string", re: /'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/.source },
  { type: "path", re: /\/[A-Za-z0-9_\-./]*[A-Za-z0-9_\-]/.source },
  { type: "bool", re: /\b(?:True|False|None|null|true|false)\b/.source },
  { type: "number", re: /\b\d+(?:\.\d+)?\b/.source },
  {
    type: "keyword",
    re: /\b(?:Sending|Exported|Loaded|Saved|Workflow|complete|completed|attempt|skipped|missing|ready|set|Headers|Refreshing|Capturing)\b/.source,
  },
];

const COMPOSITE = new RegExp(
  PATTERNS.map((p, i) => `(?<g${i}>${p.re})`).join("|"),
  "g",
);

/**
 * Bucket a 3-digit HTTP status into our 4 color classes.
 *
 * `100`-`199` falls into 2xx visually (rare, informational) — we don't
 * waste a token type on 1xx since they almost never appear in scraper
 * logs.
 */
function statusToken(text: string): Token {
  // text is something like "HTTP/1.1 200 OK" — find the 3-digit code.
  const m = text.match(/\b(\d{3})\b/);
  const code = m ? Number.parseInt(m[1], 10) : 0;
  if (code >= 500) return { type: "status", text };
  if (code >= 400) return { type: "status", text };  // colored via attribute
  if (code >= 300) return { type: "status", text };
  return { type: "status", text };
}

/** Identify which method we matched and return the appropriate token type. */
function methodToken(text: string): Token {
  switch (text) {
    case "GET":     return { type: "method-get",     text };
    case "POST":    return { type: "method-post",    text };
    case "PUT":     return { type: "method-put",     text };
    case "DELETE":  return { type: "method-delete",  text };
    case "PATCH":   return { type: "method-patch",   text };
    case "HEAD":    return { type: "method-head",    text };
    case "OPTIONS": return { type: "method-options", text };
    default:        return { type: "text",           text };
  }
}

/**
 * Tokenize *text* — returns a flat list with `text` tokens for the
 * uncolored bits between matches.  Adjacent text tokens are merged.
 */
export function tokenize(text: string): Token[] {
  if (!text) return [];
  const out: Token[] = [];
  let cursor = 0;

  function push(t: Token) {
    if (t.text.length === 0) return;
    const last = out[out.length - 1];
    if (last && last.type === "text" && t.type === "text") {
      last.text += t.text;
    } else {
      out.push(t);
    }
  }

  // Reset lastIndex — composite is a module-level singleton.
  COMPOSITE.lastIndex = 0;
  for (const m of text.matchAll(COMPOSITE)) {
    const start = m.index ?? 0;
    if (start > cursor) {
      push({ type: "text", text: text.slice(cursor, start) });
    }
    const matched = m[0];
    const groups = m.groups ?? {};
    let tok: Token = { type: "text", text: matched };
    for (let i = 0; i < PATTERNS.length; i++) {
      if (groups[`g${i}`] !== undefined) {
        const p = PATTERNS[i];
        if (p.type === "method") tok = methodToken(matched);
        else if (p.type === "status-class") tok = statusToken(matched);
        else tok = { type: p.type, text: matched };
        break;
      }
    }
    push(tok);
    cursor = start + matched.length;
  }
  if (cursor < text.length) {
    push({ type: "text", text: text.slice(cursor) });
  }
  return out;
}

/**
 * Extract the status-class bucket from a "HTTP/1.1 200 OK"–shape token
 * so the renderer can pick a color via a `data-status` attribute.
 */
export function statusClass(token: Token): "2xx" | "3xx" | "4xx" | "5xx" | null {
  if (token.type !== "status") return null;
  const m = token.text.match(/\b(\d{3})\b/);
  if (!m) return null;
  const code = Number.parseInt(m[1], 10);
  if (code >= 500) return "5xx";
  if (code >= 400) return "4xx";
  if (code >= 300) return "3xx";
  return "2xx";
}
