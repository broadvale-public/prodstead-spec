import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { repoRoot } from "./mutate.js";

type Verdict = "proven" | "refuted" | "not yet checked";

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-next-"));
}

function writeSpec(dir: string, delivery: boolean): void {
  const features = path.join(dir, "spec", "features");
  mkdirSync(features, { recursive: true });
  writeFileSync(path.join(features, "index.yaml"), [
    "kind: features",
    "order:",
    "  - file: app.yaml",
    "    id: app",
    "    title: App",
    "    items: 2",
    "",
  ].join("\n"));
  writeFileSync(path.join(features, "app.yaml"), [
    "kind: features",
    "group: app",
    "title: App",
    "items:",
    "  - id: P1",
    "    title: One",
    "    proposition: The first page shows 1 row.",
    "    reason: The page starts with one row.",
    "    cases:",
    "      - id: P1.1",
    "        given: The first page",
    "        do: Open the first page",
    "        refuted_when: The page shows 0 rows",
    "        checked_by: build",
    "      - id: P1.2",
    "        given: The first page",
    "        do: Open the first page again",
    "        refuted_when: The page shows 0 rows",
    "        checked_by: build",
    "  - id: P2",
    "    title: Two",
    "    proposition: The second page shows 2 rows.",
    "    reason: The page starts with two rows.",
    "    cases:",
    "      - id: P2.1",
    "        given: The second page",
    "        do: Open the second page",
    "        refuted_when: The page shows 0 rows",
    "        checked_by: build",
    "      - id: P2.2",
    "        given: The second page",
    "        do: Open the second page again",
    "        refuted_when: The page shows 0 rows",
    "        checked_by: build",
    "",
  ].join("\n"));
  if (!delivery) return;
  const milestones = path.join(dir, "spec", "milestones");
  mkdirSync(path.join(milestones, "M1", "epics"), { recursive: true });
  mkdirSync(path.join(milestones, "M1", "stories"), { recursive: true });
  mkdirSync(path.join(milestones, "M2", "epics"), { recursive: true });
  mkdirSync(path.join(milestones, "M2", "stories"), { recursive: true });
  writeFileSync(path.join(milestones, "index.yaml"), [
    "kind: milestones",
    "order:",
    "  - id: M1",
    "    title: First",
    "    file: M1/milestone.yaml",
    "  - id: M2",
    "    title: Second",
    "    file: M2/milestone.yaml",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M1", "milestone.yaml"), [
    "kind: milestone",
    "id: M1",
    "title: First",
    "delivers:",
    "  - id: P1",
    "epics:",
    "  - id: E1",
    "    title: One",
    "    file: epics/E1.yaml",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M2", "milestone.yaml"), [
    "kind: milestone",
    "id: M2",
    "title: Second",
    "delivers:",
    "  - id: P2",
    "epics:",
    "  - id: E1",
    "    title: Two",
    "    file: epics/E1.yaml",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M1", "epics", "E1.yaml"), [
    "kind: epic",
    "id: E1",
    "milestone: M1",
    "title: One",
    "goal: Ship the first story.",
    "stories:",
    "  - id: S1",
    "    file: ../stories/S1.yaml",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M2", "epics", "E1.yaml"), [
    "kind: epic",
    "id: E1",
    "milestone: M2",
    "title: Two",
    "goal: Ship the second story.",
    "stories:",
    "  - id: S2",
    "    file: ../stories/S2.yaml",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M1", "stories", "S1.yaml"), [
    "kind: story",
    "id: S1",
    "epic: E1",
    "milestone: M1",
    "title: First story",
    "claim: P1",
    "build:",
    "  - Build the first story",
    "how:",
    "  - Read P1",
    "refuted_if: S1 is skipped.",
    "",
  ].join("\n"));
  writeFileSync(path.join(milestones, "M2", "stories", "S2.yaml"), [
    "kind: story",
    "id: S2",
    "epic: E1",
    "milestone: M2",
    "title: Second story",
    "claim: P2",
    "build:",
    "  - Build the second story",
    "how:",
    "  - Read P2",
    "refuted_if: S2 is skipped.",
    "",
  ].join("\n"));
}

function gitHead(dir: string): string {
  execFileSync("git", ["init"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "dev@example.com"], { cwd: dir });
  execFileSync("git", ["config", "user.name", "Dev"], { cwd: dir });
  execFileSync("git", ["add", "."], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "start"], { cwd: dir, stdio: "ignore" });
  return execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
}

function writeVerdict(dir: string, commit: string, rows: Array<[string, string, Verdict]>): void {
  const cases = rows.map(([id, claim, verdict]) => ({ id, claim, title: "", checker: "build", verdict }));
  mkdirSync(path.join(dir, ".prodstead"), { recursive: true });
  writeFileSync(path.join(dir, ".prodstead", "verdicts.json"), JSON.stringify({
    format: "prodstead-verdicts/1",
    commit,
    target: "",
    probe: "",
    cases,
    claims: [],
  }));
}

const CURRENT: Array<[string, string, Verdict]> = [
  ["P1.1", "P1", "proven"],
  ["P1.2", "P1", "proven"],
  ["P2.1", "P2", "proven"],
  ["P2.2", "P2", "not yet checked"],
];

function filesOf(dir: string): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(path.relative(dir, full), readFileSync(full));
    }
  };
  walk(dir);
  return out;
}

test("P30.1 next names the story whose claim is not all proven", () => {
  const dir = fresh();
  try {
    writeSpec(dir, true);
    const head = gitHead(dir);
    writeVerdict(dir, head, CURRENT);
    const cli = runCli(["next", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /^next: S2$/m);
    assert.doesNotMatch(cli.out, /^next: S1$/m);
    assert.match(cli.out, /P2\.1 proven/);
    assert.match(cli.out, /P2\.2 not yet checked/);
    assert.match(cli.out, /Build the second story/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P30.2 next names S1 when no verdict file was found", () => {
  const dir = fresh();
  try {
    writeSpec(dir, true);
    gitHead(dir);
    const cli = runCli(["next", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /no verdict file was found/);
    assert.match(cli.out, /^next: S1$/m);
    assert.equal(statSync(dir).isDirectory(), true);
    assert.equal(exists(path.join(dir, ".prodstead")), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P30.3 next says the verdicts are from another commit", () => {
  const dir = fresh();
  try {
    writeSpec(dir, true);
    gitHead(dir);
    writeVerdict(dir, "1111111111111111111111111111111111111111", CURRENT);
    const cli = runCli(["next", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /verdicts are from another commit/);
    assert.match(cli.out, /^next: S1$/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P30.4 next names the claim that is not proven when there is no delivery part", () => {
  const dir = fresh();
  try {
    writeSpec(dir, false);
    const head = gitHead(dir);
    writeVerdict(dir, head, CURRENT);
    const cli = runCli(["next", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /^next: P2$/m);
    assert.match(cli.out, /P2\.2 not yet checked/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P30.5 status counts done stories by the claim verdicts", () => {
  const dir = fresh();
  try {
    writeSpec(dir, true);
    const head = gitHead(dir);
    writeVerdict(dir, head, CURRENT);
    const cli = runCli(["status", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /^M1: 1 of 1 stories done$/m);
    assert.match(cli.out, /^M2: 0 of 1 stories done$/m);
    assert.match(cli.out, /claims: 1 proven, 0 refuted, 1 not yet checked/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P30.6 next and status write nothing", () => {
  const dir = fresh();
  try {
    writeSpec(dir, true);
    const head = gitHead(dir);
    writeVerdict(dir, head, CURRENT);
    const before = filesOf(dir);
    const next = runCli(["next", dir], dir);
    const status = runCli(["status", dir], dir);
    assert.equal(next.code, 0, next.err);
    assert.equal(status.code, 0, status.err);
    const after = filesOf(dir);
    assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort());
    for (const [file, text] of before) assert.deepEqual(after.get(file), text, file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const AGENT_FILES = [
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

test("P30.7 the package has build-story and init agent files name next and status", () => {
  const skill = path.join(repoRoot, "skills/build-story/SKILL.md");
  const text = readFileSync(skill, "utf8");
  assert.match(text, /never marked done by hand/);
  assert.match(text, /cases are proven/);
  assert.match(text, /every story is done/);
  assert.match(text, /Never change a case/);
  assert.match(text, /prodstead-spec next/);
  assert.match(text, /prodstead-spec status/);
  const work = mkdtempSync(path.join(tmpdir(), "prodstead-spec-pack-"));
  const dir = fresh();
  try {
    const packedName = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", work], {
      cwd: path.join(repoRoot, "app"),
      encoding: "utf8",
    }).trim().split("\n").pop();
    execFileSync("tar", ["-xzf", path.join(work, packedName ?? ""), "-C", work]);
    const packed = readFileSync(path.join(work, "package", "skills", "build-story", "SKILL.md"), "utf8");
    assert.equal(packed, text);
    const made = runCli(["init", dir, "--agents", "all"], dir);
    assert.equal(made.code, 0, made.err);
    for (const file of AGENT_FILES) {
      const body = readFileSync(path.join(dir, file), "utf8");
      assert.match(body, /prodstead-spec next/, file);
      assert.match(body, /prodstead-spec status/, file);
      assert.match(body, /\.prodstead-spec\/skills\/build-story\/SKILL\.md/, file);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

function exists(file: string): boolean {
  try {
    statSync(file);
    return true;
  } catch {
    return false;
  }
}
