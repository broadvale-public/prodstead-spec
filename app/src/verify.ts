import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { caseIdsIn, readSpec, specDirectory } from "./cases.js";
import { readYaml } from "./load.js";
import { verifyMessages } from "./messages.js";
import { looksLikeJunit, parseJunit } from "./results/junit.js";
import { looksLikeTap, parseTap } from "./results/tap.js";
import { replayBrowser } from "./scripts/browser.js";
import { scriptHash } from "./scripts/hash.js";
import { foreignHost, loadScript } from "./scripts/read.js";
import { replayHttp } from "./scripts/replay.js";
import { parseUtcDate, utcToday } from "./scripts/vars.js";
import { SpecToolError, VERDICT_FORMAT, type CaseVerdict, type ClaimVerdictRow, type SpecCase, type TestResult, type Verdict, type VerdictFile } from "./types.js";
import { embed, fill, isMap } from "./util.js";
import { caseNumber, claimNumber, claimVerdict } from "./verdict.js";

export type ResultSource = string | { name: string; text: string };

export type VerifyInput = {
  dir: string;
  results: ResultSource[];
  strict?: boolean;
  target?: string;
  probe?: string;
  today?: string;
  commit?: string;
};

export type VerifyResult = {
  verdict: VerdictFile;
  problems: string[];
  notes: string[];
  exitStatus: 0 | 1;
};

type Acceptance = { person: string; reason: string };

export function verify(input: VerifyInput): VerifyResult {
  const today = runDate(input.today);
  const dir = path.resolve(input.dir);
  const specDir = specDirectory(dir);
  const spec = readSpec(dir);
  const known = new Set(spec.cases.map((item) => item.id));
  const tests = input.results.flatMap((source) => readResult(source));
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

  const replayed = replayVerifiers(spec.cases, specDir, input.target, notes, problems, randomBytes(8).toString("hex"), today);
  const caseRows: CaseVerdict[] = spec.cases.map((item) => {
    const verdict = item.checked_by === "build"
      ? buildVerdict(item.id, tests)
      : item.checked_by === "verifier"
        ? (replayed.get(item.id) ?? "not yet checked")
        : "not yet checked";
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

  const commit = input.commit ?? "";
  if (commit === "") notes.push(verifyMessages.emptyCommit);
  const verdict: VerdictFile = {
    format: VERDICT_FORMAT,
    commit,
    target: input.target ?? "",
    probe: input.probe ?? "",
    today,
    cases: caseRows,
    claims: claimRows,
  };
  return { verdict, problems, notes, exitStatus: problems.length === 0 ? 0 : 1 };
}

export function verdictFile(result: VerifyResult): string {
  return serialize(result.verdict);
}

function runDate(value: string | undefined): string {
  if (value === undefined) return utcToday();
  const parsed = parseUtcDate(value);
  if (parsed === null) throw new SpecToolError("today is not a YYYY-MM-DD date");
  return parsed;
}

type Reach = { down: boolean; reached: boolean };

function replayVerifiers(
  specCases: SpecCase[],
  specDir: string,
  target: string | undefined,
  notes: string[],
  problems: string[],
  runId: string,
  today: string,
): Map<string, Verdict> {
  const found = new Map<string, Verdict>();
  const reach: Reach = { down: false, reached: false };
  const ordered = specCases
    .filter((item) => item.checked_by === "verifier")
    .sort((a, b) => claimNumber(a.claim) - claimNumber(b.claim) || caseNumber(a.id) - caseNumber(b.id) || a.id.localeCompare(b.id));
  for (const item of ordered) found.set(item.id, replayVerifier(item, specDir, target, notes, problems, runId, today, reach));
  return found;
}

function replayVerifier(
  item: SpecCase,
  specDir: string,
  target: string | undefined,
  notes: string[],
  problems: string[],
  runId: string,
  today: string,
  reach: Reach,
): Verdict {
  if (!/^P\d+\.\d+$/.test(item.id)) return "not yet checked";
  if (reach.down) return "not yet checked";
  const filePath = path.join(specDir, "verify", `${item.id}.yaml`);
  if (!existsSync(filePath)) return "not yet checked";
  const loaded = loadScript(filePath);
  if ("error" in loaded) {
    problems.push(fill(verifyMessages.scriptError, { id: item.id, detail: loaded.error }));
    return "not yet checked";
  }
  if (loaded.script.hash !== scriptHash(item)) {
    notes.push(fill(verifyMessages.scriptStale, { id: item.id }));
    return "not yet checked";
  }
  if (loaded.script.kind !== "http" && loaded.script.kind !== "browser") return "not yet checked";
  if (target === undefined || target === "") return "not yet checked";
  const host = foreignHost(loaded.script, target);
  if (host !== null) {
    problems.push(fill(verifyMessages.scriptError, { id: item.id, detail: host }));
    return "not yet checked";
  }
  const outcome = loaded.script.kind === "browser" ? replayBrowser(loaded.script, target, runId, today) : replayHttp(loaded.script, target, runId, today);
  if ("error" in outcome) {
    const answered = "answered" in outcome && outcome.answered === true;
    if (answered) reach.reached = true;
    if (outcome.error.includes("playwright-core is not installed")) {
      problems.push(fill(verifyMessages.scriptError, { id: item.id, detail: outcome.error }));
    } else if (!reach.reached && noAnswer(outcome.error)) {
      problems.push(fill(verifyMessages.targetDown, { url: target }));
      reach.down = true;
    } else {
      notes.push(fill(verifyMessages.scriptUnchecked, { id: item.id, reason: outcome.error }));
    }
    return "not yet checked";
  }
  reach.reached = true;
  return outcome.seen ? "refuted" : "proven";
}

// A response of any status counts as reached. A failed connection or a timeout does not.
function noAnswer(error: string): boolean {
  return /timed out|ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENOTFOUND|EHOSTUNREACH|ENETUNREACH|EAI_AGAIN|ECONNABORTED|ERR_CONNECTION_REFUSED|ERR_CONNECTION_TIMED_OUT|ERR_NAME_NOT_RESOLVED/i.test(error);
}

function buildVerdict(id: string, tests: TestResult[]): CaseVerdict["verdict"] {
  const named = tests.filter((test) => test.status !== "skipped" && caseIdsIn(test.name).includes(id));
  if (named.some((test) => test.status === "failed")) return "refuted";
  if (named.some((test) => test.status === "passed")) return "proven";
  return "not yet checked";
}

function readResult(source: ResultSource): TestResult[] {
  if (typeof source !== "string") return parseResult(source.name, source.text);
  const filePath = path.resolve(source);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    throw new SpecToolError(fill(verifyMessages.missingResult, { path: filePath }));
  }
  return parseResult(filePath, readFileSync(filePath, "utf8"));
}

function parseResult(name: string, text: string): TestResult[] {
  if (looksLikeJunit(text)) return parseJunit(text);
  if (looksLikeTap(text)) return parseTap(text);
  throw new SpecToolError(fill(verifyMessages.notResult, { path: name }));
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

function serialize(file: VerdictFile): string {
  const body = {
    format: file.format,
    commit: file.commit,
    target: file.target,
    probe: file.probe,
    today: file.today,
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
