import type { TestResult, TestStatus } from "../types.js";

export function parseJunit(text: string): TestResult[] {
  const results: TestResult[] = [];
  const pattern = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const match of text.matchAll(pattern)) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    results.push({ name: attr(attrs, "name"), status: statusOf(attrs, body) });
  }
  return results;
}

export function looksLikeJunit(text: string): boolean {
  const start = text.trimStart();
  return start.startsWith("<") && /<testsuites?\b|<testcase\b/.test(text);
}

function statusOf(attrs: string, body: string): TestStatus {
  const status = attr(attrs, "status").toLowerCase();
  if (status === "skipped" || /<skipped\b/i.test(body)) return "skipped";
  if (status === "failed" || status === "error" || /<failure\b/i.test(body) || /<error\b/i.test(body)) return "failed";
  return "passed";
}

function attr(raw: string, name: string): string {
  const match = new RegExp(String.raw`(?:^|\s)${name}\s*=\s*"([^"]*)"`).exec(raw)
    ?? new RegExp(String.raw`(?:^|\s)${name}\s*=\s*'([^']*)'`).exec(raw);
  if (!match) return "";
  return decodeXml(match[1] ?? "");
}

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}
