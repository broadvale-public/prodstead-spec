import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { caseIdsIn, readSpec, specDirectory } from "./cases.js";
import { readYaml } from "./load.js";
import { verifyMessages } from "./messages.js";
import { looksLikeJunit, parseJunit } from "./results/junit.js";
import { looksLikeTap, parseTap } from "./results/tap.js";
import { SpecToolError, VERDICT_FORMAT, type CaseVerdict, type ClaimVerdictRow, type TestResult, type VerdictFile } from "./types.js";
import { embed, fill, isMap } from "./util.js";
import { caseNumber, claimNumber, claimVerdict } from "./verdict.js";

export type VerifyInput = {
  dir: string;
  results: string[];
  strict?: boolean;
  target?: string;
  probe?: string;
};

export type VerifyResult = {
  verdict: VerdictFile;
  problems: string[];
  notes: string[];
  exitStatus: 0 | 1;
};

type Acceptance = { person: string; reason: string };

export function verify(input: VerifyInput): VerifyResult {
  const dir = path.resolve(input.dir);
  const specDir = specDirectory(dir);
  const spec = readSpec(dir);
  const known = new Set(spec.cases.map((item) => item.id));
  const tests = input.results.flatMap((file) => readResult(path.resolve(file)));
  const problems: string[] = [];
  const notes: string[] = [];
  const accepted = input.strict ? readAccept(specDir, known, problems) : new Map<string, Acceptance>();

  const unknowns: Array<{ test: string; id: string }> = [];
  for (const test of tests) {
    for (const id of caseIdsIn(test.name)) {
      if (!known.has(id)) unknowns.push({ test: test.name, id });
    }
  }
  unknowns.sort((a, b) => a.id.localeCompare(b.id) || a.test.localeCompare(b.test));
  for (const item of unknowns) {
    problems.push(fill(verifyMessages.unknownCase, { test: item.test, id: item.id }));
  }

  const caseRows: CaseVerdict[] = spec.cases.map((item) => {
    const verdict = item.checked_by === "build" ? buildVerdict(item.id, tests) : "not yet checked";
    const row: CaseVerdict = {
      id: item.id,
      claim: item.claim,
      title: item.title,
      checker: item.checked_by,
      verdict,
    };
    const acceptance = accepted.get(item.id);
    if (verdict === "not yet checked" && acceptance) {
      row.person = acceptance.person;
      row.reason = acceptance.reason;
    }
    return row;
  });
  caseRows.sort((a, b) => claimNumber(a.claim) - claimNumber(b.claim) || caseNumber(a.id) - caseNumber(b.id) || a.id.localeCompare(b.id));

  const byClaim = new Map<string, CaseVerdict["verdict"][]>();
  for (const row of caseRows) {
    const list = byClaim.get(row.claim) ?? [];
    list.push(row.verdict);
    byClaim.set(row.claim, list);
  }
  const claimRows: ClaimVerdictRow[] = spec.claims.map((claim) => ({
    id: claim.id,
    title: claim.title,
    verdict: claimVerdict(byClaim.get(claim.id) ?? []),
  }));
  claimRows.sort((a, b) => claimNumber(a.id) - claimNumber(b.id) || a.id.localeCompare(b.id));

  for (const row of caseRows) {
    if (row.verdict === "refuted") problems.push(fill(verifyMessages.refuted, { id: row.id }));
  }
  if (input.strict) {
    for (const row of caseRows) {
      if (row.verdict === "not yet checked" && !accepted.has(row.id)) {
        problems.push(fill(verifyMessages.notChecked, { id: row.id }));
      }
    }
  }

  const commit = gitCommit(dir);
  if (commit === "") notes.push(verifyMessages.emptyCommit);
  const verdict: VerdictFile = {
    format: VERDICT_FORMAT,
    commit,
    target: input.target ?? "",
    probe: input.probe ?? "",
    cases: caseRows,
    claims: claimRows,
  };
  const outDir = path.join(dir, ".prodstead");
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "verdicts.json"), serialize(verdict));
  return { verdict, problems, notes, exitStatus: problems.length === 0 ? 0 : 1 };
}

function buildVerdict(id: string, tests: TestResult[]): CaseVerdict["verdict"] {
  const named = tests.filter((test) => test.status !== "skipped" && caseIdsIn(test.name).includes(id));
  if (named.some((test) => test.status === "failed")) return "refuted";
  if (named.some((test) => test.status === "passed")) return "proven";
  return "not yet checked";
}

function readResult(filePath: string): TestResult[] {
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    throw new SpecToolError(fill(verifyMessages.missingResult, { path: filePath }));
  }
  const text = readFileSync(filePath, "utf8");
  if (looksLikeJunit(text)) return parseJunit(text);
  if (looksLikeTap(text)) return parseTap(text);
  throw new SpecToolError(fill(verifyMessages.notResult, { path: filePath }));
}

function readAccept(specDir: string, known: Set<string>, problems: string[]): Map<string, Acceptance> {
  const found = new Map<string, Acceptance>();
  const filePath = path.join(specDir, "verify", "accepted.yaml");
  if (!existsSync(filePath)) return found;
  let doc: unknown;
  try {
    doc = readYaml(filePath);
  } catch (error) {
    problems.push(fill(verifyMessages.acceptParse, { path: filePath, message: error instanceof Error ? error.message : String(error) }));
    return found;
  }
  if (!isMap(doc) || !Array.isArray(doc.cases)) {
    problems.push(verifyMessages.acceptNotList);
    return found;
  }
  for (const row of doc.cases) {
    if (!isMap(row)) {
      problems.push(fill(verifyMessages.acceptNoPerson, { id: "" }));
      continue;
    }
    const id = embed(row.id).trim();
    const person = embed(row.person).trim();
    const reason = embed(row.reason).trim();
    if (person === "") problems.push(fill(verifyMessages.acceptNoPerson, { id }));
    if (reason === "") problems.push(fill(verifyMessages.acceptNoReason, { id }));
    if (id !== "" && !known.has(id)) problems.push(fill(verifyMessages.acceptUnknown, { id }));
    if (person !== "" && reason !== "" && known.has(id)) found.set(id, { person, reason });
  }
  return found;
}

function gitCommit(dir: string): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function serialize(file: VerdictFile): string {
  const body = {
    format: file.format,
    commit: file.commit,
    target: file.target,
    probe: file.probe,
    cases: file.cases.map((row) => {
      const out: Record<string, string> = {
        id: row.id,
        claim: row.claim,
        title: row.title,
        checker: row.checker,
        verdict: row.verdict,
      };
      if (row.person !== undefined) out.person = row.person;
      if (row.reason !== undefined) out.reason = row.reason;
      return out;
    }),
    claims: file.claims.map((row) => ({ id: row.id, title: row.title, verdict: row.verdict })),
  };
  return JSON.stringify(body, null, 2) + "\n";
}
