import type { TestResult, TestStatus } from "../types.js";

export function parseTap(text: string): TestResult[] {
  const results: TestResult[] = [];
  let inYaml = false;
  for (const line of text.split(/\r?\n/)) {
    if (inYaml) {
      if (line.trim() === "...") inYaml = false;
      continue;
    }
    const trimmed = line.trim();
    if (trimmed === "---") {
      inYaml = true;
      continue;
    }
    const match = /^(not )?ok\b(.*)$/.exec(trimmed);
    if (!match) continue;
    let rest = (match[2] ?? "").trim().replace(/^\d+\s+/, "").replace(/^-\s+/, "");
    let status: TestStatus = match[1] ? "failed" : "passed";
    const directive = /^(.*?)(?:\s+#\s*(SKIP|TODO)\b.*)?$/i.exec(rest);
    const name = (directive?.[1] ?? rest).trim();
    if (directive?.[2]) status = "skipped";
    results.push({ name, status });
  }
  return results;
}

export function looksLikeTap(text: string): boolean {
  const start = text.trimStart();
  return start.startsWith("TAP version") || start.startsWith("1..") || /^(not )?ok\b/m.test(start);
}
