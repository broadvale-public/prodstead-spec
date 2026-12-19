import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type MiniCase = {
  id: string;
  checker?: string;
};

export type MiniClaim = {
  id: string;
  title: string;
  cases: MiniCase[];
};

export function writeBuildSpec(dir: string, claims: MiniClaim[]): void {
  const features = path.join(dir, "spec", "features");
  mkdirSync(features, { recursive: true });
  const items = claims.map((claim) => {
    const cases = claim.cases.map((row) => [
      `      - id: ${row.id}`,
      "        given: given",
      "        do: do the step",
      "        refuted_when: the row is missing",
      `        checked_by: ${row.checker ?? "build"}`,
    ].join("\n")).join("\n");
    return [
      `  - id: ${claim.id}`,
      `    title: ${claim.title}`,
      "    cases:",
      cases,
    ].join("\n");
  }).join("\n");
  writeFileSync(path.join(features, "claims.yaml"), `items:\n${items}\n`);
  const order = claims.length === 0 ? "order: []\n" : "order:\n  - file: claims.yaml\n    items: " + claims.length + "\n";
  writeFileSync(path.join(features, "index.yaml"), order);
}

export function manyClaims(claimCount: number, casesFor: (claim: number) => number): MiniClaim[] {
  const claims: MiniClaim[] = [];
  for (let claim = 1; claim <= claimCount; claim += 1) {
    const count = casesFor(claim);
    const cases: MiniCase[] = [];
    for (let n = 1; n <= count; n += 1) cases.push({ id: `P${claim}.${n}` });
    claims.push({ id: `P${claim}`, title: `Claim ${claim}`, cases });
  }
  return claims;
}

export function junit(tests: Array<{ name: string; status: "passed" | "failed" | "skipped" }>): string {
  const rows = tests.map((row) => {
    const name = row.name.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    if (row.status === "failed") return `  <testcase name="${name}"><failure message="failed"/></testcase>`;
    if (row.status === "skipped") return `  <testcase name="${name}"><skipped/></testcase>`;
    return `  <testcase name="${name}"/>`;
  });
  return `<?xml version="1.0"?>\n<testsuite>\n${rows.join("\n")}\n</testsuite>\n`;
}

export function tap(tests: Array<{ name: string; status: "passed" | "failed" | "skipped" }>): string {
  const lines = ["TAP version 13", `1..${tests.length}`];
  tests.forEach((row, index) => {
    const word = row.status === "failed" ? "not ok" : "ok";
    const skip = row.status === "skipped" ? " # SKIP later" : "";
    lines.push(`${word} ${index + 1} - ${row.name}${skip}`);
  });
  return lines.join("\n") + "\n";
}
