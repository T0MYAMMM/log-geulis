import { describe, expect, it } from "vitest";

import { statusClass, tokenize, type Token } from "@/lib/tokens";

function types(tokens: Token[]): string[] {
  return tokens.map((t) => t.type);
}

describe("tokenize", () => {
  it("returns a single text token when nothing matches", () => {
    const out = tokenize("plain prose with no syntax");
    expect(out).toHaveLength(1);
    expect(out[0].type).toBe("text");
  });

  it("classifies HTTP methods individually", () => {
    expect(tokenize("Sending POST request")
      .find((t) => t.text === "POST")?.type).toBe("method-post");
    expect(tokenize("Sending GET request")
      .find((t) => t.text === "GET")?.type).toBe("method-get");
    expect(tokenize("Sending DELETE request")
      .find((t) => t.text === "DELETE")?.type).toBe("method-delete");
  });

  it("recognises the HTTP/x.y NNN status phrase", () => {
    const out = tokenize(`HTTP Request: POST https://x/y "HTTP/1.1 200 OK"`);
    const status = out.find((t) => t.text.startsWith("HTTP/1.1"));
    expect(status?.type).toBe("status");
    expect(statusClass(status!)).toBe("2xx");
  });

  it("buckets status codes by class", () => {
    expect(statusClass(tokenize('"HTTP/1.1 301 Moved"').find((t) => t.type === "status")!)).toBe("3xx");
    expect(statusClass(tokenize('"HTTP/1.1 404 Not Found"').find((t) => t.type === "status")!)).toBe("4xx");
    expect(statusClass(tokenize('"HTTP/1.1 502 Bad Gateway"').find((t) => t.type === "status")!)).toBe("5xx");
  });

  it("captures URLs and paths distinctly", () => {
    const out = tokenize("Sending POST request to /v2/products");
    expect(out.find((t) => t.text === "POST")?.type).toBe("method-post");
    expect(out.find((t) => t.text === "/v2/products")?.type).toBe("path");

    const urlOut = tokenize("URL is https://webcommerce-gw.alfagift.id/v2/x");
    expect(urlOut.find((t) => t.type === "url")?.text).toContain("alfagift.id");
  });

  it("colors numbers and booleans", () => {
    const out = tokenize("Exported 1 record(s) ok=True err=None size=12.5");
    expect(out.filter((t) => t.type === "number").map((t) => t.text))
      .toEqual(["1", "12.5"]);
    expect(out.filter((t) => t.type === "bool").map((t) => t.text))
      .toEqual(["True", "None"]);
  });

  it("identifies single-quoted JSON-ish keys vs values", () => {
    const out = tokenize(
      "Headers: {'Accept': 'application/json', 'fingerprint': 'abc'}",
    );
    const kinds = types(out).filter((k) => k === "key" || k === "string");
    expect(kinds).toEqual([
      "key",
      "string",
      "key",
      "string",
    ]);
  });

  it("recognises the [job=…] tag", () => {
    const out = tokenize("[job=fetch_brands_xyz] starting");
    expect(out[0].type).toBe("jobtag");
    expect(out[0].text).toBe("[job=fetch_brands_xyz]");
  });

  it("merges adjacent text segments", () => {
    // Two non-matching runs separated by a match should produce text-match-text,
    // not text-text-match-text.
    const out = tokenize("prefix and suffix");
    expect(types(out)).toEqual(["text"]);
  });

  it("keeps the matched substring's exact text", () => {
    const out = tokenize("Sending POST request to /v2/x");
    expect(out.map((t) => t.text).join("")).toBe("Sending POST request to /v2/x");
  });
});
