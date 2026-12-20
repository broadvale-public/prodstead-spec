import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { caseIdsIn } from "../src/cases.js";
import type { VerdictFile } from "../src/types.js";
import { writeTests } from "../src/tests/write.js";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";
import { writeV2App } from "./v2-spec.js";

const REFUTED = "The row is missing from the page";

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-tests-"));
}

function specWithBuildCase(dir: string): void {
  writeV2App(dir, [{
    id: "P1",
    cases: [
      {
        id: "P1.1",
        given: "The sample page is open",
        do: "Open the sample page",
        refuted_when: REFUTED,
        checked_by: "build",
        threshold: "1 row",
      },
      {
        id: "P1.2",
        refuted_when: "The page shows the old row",
        checked_by: "verifier",
      },
    ],
  }]);
}

const NAME: Record<string, RegExp> = {
  vitest: /it\.todo\("P1\.1 /,
  jest: /it\.todo\("P1\.1 /,
  node: /test\("P1\.1 /,
  pytest: /reason="P1\.1 /,
  go: /t\.Skip\("P1\.1 /,
};

test("P29.1 tests writes a pending test for P1.1 for each runner", () => {
  for (const runner of ["vitest", "jest", "node", "pytest", "go"]) {
    const dir = fresh();
    try {
      specWithBuildCase(dir);
      const out = path.join(dir, "out");
      const planned = writeTests(dir, runner, out);
      assert.equal(existsSync(out), false);
      assert.equal(planned.length, 1);
      assert.match(planned[0]?.text ?? "", NAME[runner] ?? /$/);
      assert.match(planned[0]?.text ?? "", new RegExp(REFUTED));
      assert.match(planned[0]?.text ?? "", /threshold: 1 row/);
      assert.equal((planned[0]?.text ?? "").includes("P1.2"), false);
      const cli = runCli(["tests", "--runner", runner, "--out", out, dir], dir);
      assert.equal(cli.code, 0, cli.err);
      const file = path.join(out, planned[0]?.path ?? "");
      assert.equal(readFileSync(file, "utf8"), planned[0]?.text);
    } finally {
      removeCopy(dir);
    }
  }
});

test("P29.1 a case already named under the out folder is not written", () => {
  const dir = fresh();
  try {
    specWithBuildCase(dir);
    const out = path.join(dir, "out");
    mkdirSync(out);
    writeFileSync(path.join(out, "have.txt"), "already P1.1\n");
    const cli = runCli(["tests", "--runner", "vitest", "--out", out, dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(existsSync(path.join(out, "app.test.ts")), false);
  } finally {
    removeCopy(dir);
  }
});

test("P29.2 a vitest pending test leaves P1.1 not yet checked", () => {
  const dir = fresh();
  try {
    specWithBuildCase(dir);
    const out = path.join(repoRoot, "app/test-results/p29-vitest");
    const junit = path.join(repoRoot, "app/test-results/p29-junit.xml");
    rmSync(out, { recursive: true, force: true });
    rmSync(junit, { force: true });
    const cli = runCli(["tests", "--runner", "vitest", "--out", out, dir], dir);
    assert.equal(cli.code, 0, cli.err);
    const file = path.join(out, "app.test.ts");
    const vitest = path.join(repoRoot, "app/node_modules/.bin/vitest");
    try {
      execFileSync(vitest, ["run", file, "--reporter=junit", "--outputFile", junit], {
        cwd: path.join(repoRoot, "app"),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      const failed = error as { status?: number; stdout?: string; stderr?: string };
      if (!existsSync(junit)) {
        throw new Error(`vitest ${failed.status ?? 1}\n${failed.stdout ?? ""}\n${failed.stderr ?? ""}`);
      }
    }
    const xml = readFileSync(junit, "utf8");
    assert.match(xml, /P1\.1/, xml);
    assert.equal(/<failure[\s>]/.test(xml), false, xml);
    const verified = runCli(["verify", junit], dir);
    assert.equal(verified.code, 0, verified.err + verified.out);
    const verdict = JSON.parse(readFileSync(path.join(dir, ".prodstead/verdicts.json"), "utf8")) as VerdictFile;
    const row = verdict.cases.find((item) => item.id === "P1.1");
    assert.equal(row?.verdict, "not yet checked");
  } finally {
    rmSync(path.join(repoRoot, "app/test-results/p29-vitest"), { recursive: true, force: true });
    rmSync(path.join(repoRoot, "app/test-results/p29-junit.xml"), { force: true });
    removeCopy(dir);
  }
});

test("P29.3 a second tests run does not change an edited file", () => {
  const dir = fresh();
  try {
    specWithBuildCase(dir);
    const out = path.join(dir, "out");
    const first = runCli(["tests", "--runner", "vitest", "--out", out, dir], dir);
    assert.equal(first.code, 0, first.err);
    const file = path.join(out, "app.test.ts");
    const edited = `${readFileSync(file, "utf8")}// person edited\n`;
    writeFileSync(file, edited);
    const second = runCli(["tests", "--runner", "vitest", "--out", out, dir], dir);
    assert.equal(second.code, 0, second.err);
    assert.equal(readFileSync(file, "utf8"), edited);
  } finally {
    removeCopy(dir);
  }
});

test("P29.4 the package has write-tests and init agent files name tests", () => {
  const skill = path.join(repoRoot, "skills/write-tests/SKILL.md");
  assert.equal(existsSync(skill), true);
  const pkg = JSON.parse(readFileSync(path.join(repoRoot, "app/package.json"), "utf8")) as { files?: string[] };
  assert.equal(pkg.files?.includes("skills"), true);
  const dir = fresh();
  try {
    const made = runCli(["init", dir, "--agents", "all"], dir);
    assert.equal(made.code, 0, made.err);
    const agents = [
      "AGENTS.md",
      ".claude/commands/prodstead-spec.md",
      ".cursor/rules/prodstead-spec.mdc",
      ".gemini/commands/prodstead-spec.toml",
      ".github/prompts/prodstead-spec.prompt.md",
      ".windsurf/workflows/prodstead-spec.md",
      ".clinerules/prodstead-spec.md",
      ".kiro/steering/prodstead-spec.md",
      ".roo/commands/prodstead-spec.md",
      ".opencode/command/prodstead-spec.md",
      ".opencode/commands/prodstead-spec.md",
    ];
    for (const file of agents) {
      const text = readFileSync(path.join(dir, file), "utf8");
      assert.match(text, /tests/, file);
      assert.match(text, /\.prodstead-spec\/skills\/write-tests\/SKILL\.md/, file);
    }
  } finally {
    removeCopy(dir);
  }
});

function writtenName(runner: string, text: string): string {
  if (runner === "pytest") return text.match(/^def (test_P\d+_\d+)/m)?.[1] ?? "";
  if (runner === "go") return text.match(/^func (TestP\d+_\d+)/m)?.[1] ?? "";
  return text.match(/"(P\d+\.\d+ [^"]*)"/)?.[1] ?? "";
}

function junitPassed(name: string): string {
  const safe = name.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<?xml version="1.0"?>\n<testsuite>\n  <testcase name="${safe}"/>\n</testsuite>\n`;
}

test("P29.5 a passed test in the name that tests writes proves P1.1 for each runner", () => {
  const usage = runCli(["tests"], repoRoot);
  assert.equal(usage.code, 2);
  assert.match(usage.err, /\[--out <folder>\]/);
  assert.match(usage.err, /--out is optional/);
  assert.match(usage.err, /defaults to <app folder>\/tests/);
  for (const runner of ["vitest", "jest", "node", "pytest", "go"]) {
    const dir = fresh();
    try {
      specWithBuildCase(dir);
      const out = path.join(dir, "out");
      const cli = runCli(["tests", "--runner", runner, "--out", out, dir], dir);
      assert.equal(cli.code, 0, cli.err);
      const names = readdirSync(out);
      assert.equal(names.length, 1);
      const name = writtenName(runner, readFileSync(path.join(out, names[0] ?? ""), "utf8"));
      assert.notEqual(name, "", runner);
      const results = path.join(dir, "junit.xml");
      writeFileSync(results, junitPassed(name));
      const verified = runCli(["verify", results], dir);
      assert.equal(verified.code, 0, `${runner} ${name}\n${verified.err}\n${verified.out}`);
      const verdict = JSON.parse(readFileSync(path.join(dir, ".prodstead/verdicts.json"), "utf8")) as VerdictFile;
      assert.equal(verdict.cases.find((item) => item.id === "P1.1")?.verdict, "proven", `${runner} ${name}`);
    } finally {
      removeCopy(dir);
    }
  }
  assert.deepEqual(caseIdsIn("test_P1_1"), ["P1.1"]);
  assert.deepEqual(caseIdsIn("TestP1_1"), ["P1.1"]);
  assert.deepEqual(caseIdsIn("test_P1_10"), ["P1.10"]);
  assert.deepEqual(caseIdsIn("TestP1_10"), ["P1.10"]);
  assert.deepEqual(caseIdsIn("fooP1_1"), []);
  assert.deepEqual(caseIdsIn("P1_1extra"), []);
});

test("tests rejects a runner that is not in names.test_runners", () => {
  const dir = fresh();
  try {
    specWithBuildCase(dir);
    const cli = runCli(["tests", "--runner", "rspec", "--out", path.join(dir, "out"), dir], dir);
    assert.equal(cli.code, 2);
  } finally {
    removeCopy(dir);
  }
});
