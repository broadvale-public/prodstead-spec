import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { report } from "../src/report.js";
import { VERDICT_FORMAT, type VerdictFile } from "../src/types.js";
import { verdictFile, verify } from "../src/verify.js";
import { runCli } from "./cli-run.js";
import { removeCopy } from "./mutate.js";
import { junit, manyClaims, tap, writeBuildSpec, type MiniClaim } from "./spec-files.js";

function tempSpec(claims: MiniClaim[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-verify-"));
  writeBuildSpec(dir, claims);
  return dir;
}

function oneClaim(): MiniClaim[] {
  return [{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }, { id: "P1.2" }] }];
}

function row(file: VerdictFile, id: string) {
  return file.cases.find((item) => item.id === id);
}

function accept(dir: string, body: string): void {
  const folder = path.join(dir, "spec", "verify");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "accepted.yaml"), body);
}

test("P7.1 a passed JUnit test makes the build case proven", () => {
  const dir = tempSpec(oneClaim());
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "setup", status: "passed" },
      { name: "P1.1 the board shows the notice", status: "passed" },
      { name: "P1.1 was skipped", status: "skipped" },
    ]));
    const cli = runCli(["verify", file], dir);
    assert.equal(cli.code, 0);
    const saved = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    assert.equal(row(saved, "P1.1")?.verdict, "proven");
    assert.equal(row(saved, "P1.2")?.verdict, "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("P7.2 a failed test makes the build case refuted", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 first", status: "passed" },
      { name: "P1.1 second", status: "failed" },
    ]));
    const result = verify({ dir, results: [file] });
    assert.equal(row(result.verdict, "P1.1")?.verdict, "refuted");
    const cli = runCli(["verify", file], dir);
    assert.equal(cli.code, 1);
  } finally {
    removeCopy(dir);
  }
});

test("P7.3 no naming test leaves the build case not yet checked", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const absent = path.join(dir, "absent.xml");
    writeFileSync(absent, junit([{ name: "something else", status: "passed" }]));
    const skipped = path.join(dir, "skipped.xml");
    writeFileSync(skipped, junit([{ name: "P1.1 not run", status: "skipped" }]));
    const first = verify({ dir, results: [absent] });
    assert.equal(row(first.verdict, "P1.1")?.verdict, "not yet checked");
    const second = verify({ dir, results: [skipped] });
    assert.equal(row(second.verdict, "P1.1")?.verdict, "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("P7.4 a passed TAP test makes the build case proven", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const file = path.join(dir, "results.tap");
    const body = [
      "TAP version 14",
      "1..2",
      "ok 1 - P1.1 the board shows the notice",
      "  ---",
      "  name: nested",
      "  ...",
      "ok 2 - other",
      "",
    ].join("\n");
    writeFileSync(file, body);
    const result = verify({ dir, results: [file] });
    assert.equal(row(result.verdict, "P1.1")?.verdict, "proven");
    const plain = tap([{ name: "P1.1 the board shows the notice", status: "passed" }]);
    assert.match(plain, /TAP version 13/);
  } finally {
    removeCopy(dir);
  }
});

test("P7.5 a longer case id does not prove a shorter case id", () => {
  const dir = tempSpec([{
    id: "P1",
    title: "Lengths",
    cases: [{ id: "P1.1" }, { id: "P1.10" }],
  }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.10 the tenth case", status: "passed" },
      { name: "XP1.1 not a token", status: "passed" },
    ]));
    const result = verify({ dir, results: [file] });
    assert.equal(row(result.verdict, "P1.1")?.verdict, "not yet checked");
    assert.equal(row(result.verdict, "P1.10")?.verdict, "proven");
  } finally {
    removeCopy(dir);
  }
});

test("a verifier case stays not yet checked", () => {
  const dir = tempSpec([{
    id: "P1",
    title: "Mixed",
    cases: [{ id: "P1.1", checker: "verifier" }, { id: "P1.2", checker: "probe" }],
  }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 passed", status: "passed" },
      { name: "P1.2 passed", status: "passed" },
    ]));
    const result = verify({ dir, results: [file] });
    assert.equal(row(result.verdict, "P1.1")?.verdict, "not yet checked");
    assert.equal(row(result.verdict, "P1.2")?.verdict, "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("P8.1 a result that names a missing case id fails", () => {
  const claims = manyClaims(5, () => 1);
  const dir = tempSpec(claims);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P9.1 leftover", status: "passed" }]));
    const cli = runCli(["verify", file], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P9\.1/);
    assert.match(cli.err, /leftover/);
  } finally {
    removeCopy(dir);
  }
});

test("P13.1 the verdict file holds the commit id, the target and the format", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    execFileSync("git", ["init"], { cwd: dir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "dev@example.com"], { cwd: dir });
    execFileSync("git", ["config", "user.name", "Dev"], { cwd: dir });
    execFileSync("git", ["add", "."], { cwd: dir, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "start"], { cwd: dir, stdio: "ignore" });
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const cli = runCli(["verify", "--target", "https://example.test", "--probe", "https://probe.test", file], dir);
    assert.equal(cli.code, 0);
    const saved = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    assert.equal(saved.format, VERDICT_FORMAT);
    assert.equal(saved.commit, commit);
    assert.equal(saved.target, "https://example.test");
    assert.equal(saved.probe, "https://probe.test");
  } finally {
    removeCopy(dir);
  }
});

test("verify leaves the commit id empty outside a git repo", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "other", status: "passed" }]));
    const result = verify({ dir, results: [file] });
    assert.equal(result.verdict.commit, "");
    assert.ok(result.notes.some((line) => line.includes("commit id is empty")));
  } finally {
    removeCopy(dir);
  }
});

test("P13.2 eighty case rows and twenty six claim rows are sorted", () => {
  const claims = manyClaims(26, (claim) => (claim <= 2 ? 4 : 3));
  const dir = tempSpec(claims);
  try {
    const named = ["P1.1", "P2.2", "P3.1", "P10.1", "P10.2", "P11.1", "P12.1", "P20.1", "P26.1", "P26.3"];
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit(named.map((id) => ({ name: `${id} covered`, status: "passed" as const }))));
    const result = verify({ dir, results: [file] });
    assert.equal(result.verdict.cases.length, 80);
    assert.equal(result.verdict.claims.length, 26);
    const ids = result.verdict.cases.map((item) => item.id);
    const sorted = [...ids].sort((a, b) => {
      const claim = Number(a.slice(1).split(".")[0]) - Number(b.slice(1).split(".")[0]);
      if (claim !== 0) return claim;
      return Number(a.split(".")[1]) - Number(b.split(".")[1]);
    });
    assert.deepEqual(ids, sorted);
    const p2 = ids.indexOf("P2.1");
    const p10 = ids.indexOf("P10.1");
    assert.ok(p2 >= 0 && p10 > p2);
  } finally {
    removeCopy(dir);
  }
});

test("P13.3 one refuted case makes the claim refuted", () => {
  const dir = tempSpec([{
    id: "P1",
    title: "Three",
    cases: [{ id: "P1.1" }, { id: "P1.2" }, { id: "P1.3" }],
  }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 ok", status: "passed" },
      { name: "P1.2 ok", status: "passed" },
      { name: "P1.3 bad", status: "failed" },
    ]));
    const result = verify({ dir, results: [file] });
    assert.equal(result.verdict.claims[0]?.verdict, "refuted");
  } finally {
    removeCopy(dir);
  }
});

test("P13.4 a case with no check keeps the claim from proven", () => {
  const dir = tempSpec([{
    id: "P1",
    title: "Three",
    cases: [{ id: "P1.1" }, { id: "P1.2" }, { id: "P1.3" }],
  }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 ok", status: "passed" },
      { name: "P1.2 ok", status: "passed" },
    ]));
    const result = verify({ dir, results: [file] });
    assert.equal(row(result.verdict, "P1.3")?.verdict, "not yet checked");
    assert.notEqual(result.verdict.claims[0]?.verdict, "proven");
    assert.equal(result.verdict.claims[0]?.verdict, "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("P14.1 a refuted case fails the run", () => {
  const dir = tempSpec(oneClaim());
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 bad", status: "failed" },
      { name: "P1.2 ok", status: "passed" },
    ]));
    const cli = runCli(["verify", file], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1\.1 is refuted/);
  } finally {
    removeCopy(dir);
  }
});

test("P14.2 an unchecked case does not fail when strict is off", () => {
  const dir = tempSpec(oneClaim());
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const cli = runCli(["verify", file], dir);
    assert.equal(cli.code, 0);
    const saved = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    assert.equal(row(saved, "P1.2")?.verdict, "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("P14.3 strict mode names an unchecked case", () => {
  const dir = tempSpec(oneClaim());
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const cli = runCli(["verify", "--strict", file], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1\.2 is not yet checked/);
  } finally {
    removeCopy(dir);
  }
});

test("P14.4 strict mode passes a case the accept file names", () => {
  const dir = tempSpec(oneClaim());
  try {
    accept(dir, [
      "cases:",
      "  - id: P1.2",
      "    person: ada",
      "    reason: The screen is not in this cut.",
      "",
    ].join("\n"));
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const cli = runCli(["verify", "--strict", file], dir);
    assert.equal(cli.code, 0);
    const saved = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    const open = row(saved, "P1.2");
    assert.equal(open?.verdict, "not yet checked");
    assert.equal(open?.person, "ada");
    assert.equal(open?.reason, "The screen is not in this cut.");
  } finally {
    removeCopy(dir);
  }
});

test("P14.5 an accept row does not save a refuted case", () => {
  const dir = tempSpec(oneClaim());
  try {
    accept(dir, [
      "cases:",
      "  - id: P1.2",
      "    person: ada",
      "    reason: Allowed.",
      "",
    ].join("\n"));
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 ok", status: "passed" },
      { name: "P1.2 bad", status: "failed" },
    ]));
    const cli = runCli(["verify", "--strict", file], dir);
    assert.equal(cli.code, 1);
    const saved = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    const hit = row(saved, "P1.2");
    assert.equal(hit?.verdict, "refuted");
    assert.equal(hit?.person, undefined);
  } finally {
    removeCopy(dir);
  }
});

test("P14.6 an accept row with no person fails", () => {
  const dir = tempSpec(oneClaim());
  try {
    accept(dir, [
      "cases:",
      "  - id: P1.2",
      "    reason: No name.",
      "",
    ].join("\n"));
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const cli = runCli(["verify", "--strict", file], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /has no person/);
  } finally {
    removeCopy(dir);
  }
});

test("an accept row with no reason fails", () => {
  const dir = tempSpec(oneClaim());
  try {
    accept(dir, [
      "cases:",
      "  - id: P1.2",
      "    person: ada",
      "",
    ].join("\n"));
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const result = verify({ dir, results: [file], strict: true });
    assert.equal(result.exitStatus, 1);
    assert.ok(result.problems.some((line) => line.includes("has no reason")));
  } finally {
    removeCopy(dir);
  }
});

test("an accept row for a case id that is not in the spec fails", () => {
  const dir = tempSpec(oneClaim());
  try {
    accept(dir, [
      "cases:",
      "  - id: P9.9",
      "    person: ada",
      "    reason: Gone.",
      "",
    ].join("\n"));
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([
      { name: "P1.1 ok", status: "passed" },
      { name: "P1.2 ok", status: "passed" },
    ]));
    const result = verify({ dir, results: [file], strict: true });
    assert.equal(result.exitStatus, 1);
    assert.ok(result.problems.some((line) => line.includes("P9.9")));
  } finally {
    removeCopy(dir);
  }
});

test("P15.1 twenty runs and both argument orders give the same verdicts", () => {
  const dir = tempSpec(oneClaim());
  try {
    const first = path.join(dir, "a.xml");
    const second = path.join(dir, "b.xml");
    writeFileSync(first, junit([{ name: "P1.1 from a", status: "passed" }]));
    writeFileSync(second, junit([{ name: "P1.2 from b", status: "failed" }]));
    const seen: string[] = [];
    for (let n = 0; n < 20; n += 1) {
      const result = verify({ dir, results: [first, second], target: "https://example.test", probe: "" });
      seen.push(JSON.stringify({ cases: result.verdict.cases, claims: result.verdict.claims }));
    }
    assert.equal(new Set(seen).size, 1);
    const reversed = verify({ dir, results: [second, first], target: "https://example.test", probe: "" });
    assert.equal(JSON.stringify({ cases: reversed.verdict.cases, claims: reversed.verdict.claims }), seen[0]);
  } finally {
    removeCopy(dir);
  }
});

function reportFile(): VerdictFile {
  const claims = manyClaims(26, (claim) => (claim <= 2 ? 4 : 3)).map((claim) => ({
    id: claim.id,
    title: claim.title,
    verdict: claim.id === "P4" ? "refuted" as const : claim.id === "P1" ? "not yet checked" as const : "proven" as const,
  }));
  const cases = manyClaims(26, (claim) => (claim <= 2 ? 4 : 3)).flatMap((claim) => claim.cases.map((item) => ({
    id: item.id,
    claim: claim.id,
    title: claim.title,
    checker: "build",
    verdict: item.id === "P4.2" ? "refuted" as const : item.id === "P1.1" ? "not yet checked" as const : "proven" as const,
  })));
  return { format: VERDICT_FORMAT, commit: "abc", target: "", probe: "", today: "2020-01-01", cases, claims };
}

test("P27.7 verify takes a commit id and writes no file in a read-only folder that is not a git repo", () => {
  const root = mkdtempSync(path.join(tmpdir(), "prodstead-spec-readonly-"));
  const dir = path.join(root, "app");
  try {
    writeBuildSpec(dir, [{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "P1.1 ok", status: "passed" }]));
    const runner = path.join(root, "run.mjs");
    const preload = path.join(root, "preload.mjs");
    const verifyModule = repoModule();
    writeFileSync(preload, preloadText());
    writeFileSync(runner, runnerText(verifyModule));
    lockTree(dir);
    const before = tree(dir);
    const out = execFileSync(process.execPath, ["--import", preload, runner, dir, results, "given-commit-id"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.equal(out.trim(), "given-commit-id");
    assert.deepEqual(tree(dir), before);
  } finally {
    unlockTree(dir);
    removeCopy(root);
  }
});

test("P27.8 verify proves P1.1 from a TAP result held in memory", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const text = tap([{ name: "P1.1 the row is present", status: "passed" }]);
    const result = verify({
      dir,
      commit: "memory",
      results: [{ name: "held in memory", text }],
    });
    assert.equal(row(result.verdict, "P1.1")?.verdict, "proven");
  } finally {
    removeCopy(dir);
  }
});

test("P27.9 verdictFile matches the file the verify command writes", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    execFileSync("git", ["init"], { cwd: dir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "dev@example.com"], { cwd: dir });
    execFileSync("git", ["config", "user.name", "Dev"], { cwd: dir });
    execFileSync("git", ["add", "."], { cwd: dir, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "start"], { cwd: dir, stdio: "ignore" });
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const result = verify({
      dir,
      results: [file],
      commit,
      target: "https://example.test",
      probe: "https://probe.test",
    });
    const text = verdictFile(result);
    const cli = runCli(["verify", "--target", "https://example.test", "--probe", "https://probe.test", file], dir);
    assert.equal(cli.code, 0, cli.err);
    const written = readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8");
    assert.equal(text, written);
  } finally {
    removeCopy(dir);
  }
});

function repoModule(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/verify.js");
}

function runnerText(verifyModule: string): string {
  return `const { verify } = await import(${JSON.stringify(verifyModule)});
globalThis.__arm = true;
const result = verify({ dir: process.argv[2], results: [process.argv[3]], commit: process.argv[4] });
if (result.verdict.commit !== process.argv[4]) process.exit(2);
process.stdout.write(result.verdict.commit + "\\n");
`;
}

function preloadText(): string {
  return `import child_process from "node:child_process";
import fs from "node:fs";
globalThis.__arm = false;
const wrap = (orig, label) => function(...args) {
  if (globalThis.__arm) throw new Error(label);
  return orig.apply(this, args);
};
for (const name of ["execFile", "execFileSync", "exec", "execSync", "spawn", "spawnSync", "fork"]) {
  child_process[name] = wrap(child_process[name], "ran a program");
}
for (const name of ["writeFileSync", "mkdirSync", "appendFileSync", "rmSync", "copyFileSync", "renameSync"]) {
  fs[name] = wrap(fs[name], "wrote a file");
}
`;
}

function tree(dir: string): string[] {
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder).sort()) {
      const full = path.join(folder, name);
      const rel = path.relative(dir, full);
      out.push(rel);
      if (statSync(full).isDirectory()) walk(full);
    }
  };
  walk(dir);
  return out;
}

function lockTree(dir: string): void {
  const mark = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) mark(full);
      else chmodSync(full, 0o444);
    }
    chmodSync(folder, 0o555);
  };
  mark(dir);
}

function unlockTree(dir: string): void {
  const mark = (folder: string): void => {
    try {
      chmodSync(folder, 0o755);
    } catch {
      return;
    }
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) mark(full);
      else chmodSync(full, 0o644);
    }
  };
  mark(dir);
}

test("P16.1 report prints 106 lines that start with an id", () => {
  const text = report(reportFile(), "text");
  const lines = text.split("\n").filter((line) => /^P\d+(\.\d+)?\t/.test(line));
  assert.equal(lines.length, 106);
});

test("P16.2 the refuted case line comes before the unchecked case line", () => {
  const text = report(reportFile(), "text");
  const caseLines = text.split("\n").filter((line) => /^P\d+\.\d+\t/.test(line));
  assert.match(caseLines[0] ?? "", /^P4\.2\t/);
  assert.match(caseLines[1] ?? "", /^P1\.1\t/);
});

test("P16.3 markdown report changes no file", () => {
  const dir = tempSpec([{ id: "P1", title: "One claim", cases: [{ id: "P1.1" }] }]);
  try {
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const made = runCli(["verify", file], dir);
    assert.equal(made.code, 0, made.err);
    const verdictPath = path.join(dir, ".prodstead", "verdicts.json");
    const before = readFileSync(verdictPath, "utf8");
    const cli = runCli(["report", "--markdown", verdictPath], dir);
    assert.equal(cli.code, 0);
    assert.match(cli.out, /\| id \|/);
    assert.equal(readFileSync(verdictPath, "utf8"), before);
    assert.equal(cli.err, "");
  } finally {
    removeCopy(dir);
  }
});
