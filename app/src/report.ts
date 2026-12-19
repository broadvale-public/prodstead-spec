import type { Verdict, VerdictFile } from "./types.js";

type Line = {
  id: string;
  title: string;
  checker: string;
  verdict: Verdict;
  claim: number;
  n: number;
};

const RANK: Record<Verdict, number> = {
  refuted: 0,
  "not yet checked": 1,
  proven: 2,
};

export function report(file: VerdictFile, form: "text" | "markdown" = "text"): string {
  const rows = rowsOf(file);
  if (form === "markdown") return markdown(rows);
  if (rows.length === 0) return "";
  return rows.map((row) => `${row.id}\t${row.title}\t${row.checker}\t${row.verdict}`).join("\n") + "\n";
}

function rowsOf(file: VerdictFile): Line[] {
  const rows: Line[] = [];
  for (const claim of file.claims ?? []) {
    rows.push({
      id: claim.id,
      title: oneLine(claim.title),
      checker: "",
      verdict: claim.verdict,
      claim: claimNumber(claim.id),
      n: 0,
    });
  }
  for (const row of file.cases ?? []) {
    rows.push({
      id: row.id,
      title: oneLine(row.title),
      checker: row.checker,
      verdict: row.verdict,
      claim: claimNumber(row.claim || row.id),
      n: caseNumber(row.id),
    });
  }
  rows.sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || a.claim - b.claim || a.n - b.n || a.id.localeCompare(b.id));
  return rows;
}

function markdown(rows: Line[]): string {
  const lines = ["| id | title | checker | verdict |", "| --- | --- | --- | --- |"];
  for (const row of rows) {
    lines.push(`| ${cell(row.id)} | ${cell(row.title)} | ${cell(row.checker)} | ${cell(row.verdict)} |`);
  }
  return lines.join("\n") + "\n";
}

function cell(value: string): string {
  return oneLine(value).replace(/\|/g, "\\|");
}

function oneLine(value: string): string {
  return value.replace(/[\t\r\n]+/g, " ").trim();
}

function claimNumber(id: string): number {
  const match = /^P(\d+)/.exec(id);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function caseNumber(id: string): number {
  const match = /\.(\d+)$/.exec(id);
  return match ? Number(match[1]) : 0;
}
