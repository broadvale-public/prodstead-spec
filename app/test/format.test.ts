import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { check } from "../src/check/run.js";
import { runCli } from "./cli-run.js";
import { copyExample, edit, removeCopy } from "./mutate.js";

test("P1.1 P1.3 a spec with no milestones passes and says they were not checked", () => {
  const dir = copyExample();
  try {
    rmSync(`${dir}/spec/milestones`, { recursive: true });
    const result = check(dir);
    assert.deepEqual(result.errors, []);
    assert.ok(result.notes.some((line) => line.includes("milestones, epics and stories were not checked")));
    const cli = runCli(["check", "--verbose", dir], dir);
    assert.equal(cli.code, 0);
    assert.match(cli.out, /ok /);
    assert.match(cli.out, /^note/m);
    assert.match(cli.out, /were not checked/);
  } finally {
    removeCopy(dir);
  }
});

test("P1.4 check passes with no research folder and says research was not checked", () => {
  const dir = copyExample();
  try {
    rmSync(`${dir}/spec/research`, { recursive: true });
    const cli = runCli(["check", "--verbose", dir], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.match(cli.out, /research was not checked/);
    const kept = copyExample();
    try {
      const present = runCli(["check", "--verbose", kept], kept);
      assert.equal(present.code, 0, present.err);
      assert.doesNotMatch(present.out, /research was not checked/);
    } finally {
      removeCopy(kept);
    }
    const empty = mkdtempSync(path.join(tmpdir(), "prodstead-spec-research-"));
    try {
      const made = runCli(["init", empty], empty);
      assert.equal(made.code, 0, made.err);
      assert.equal(existsSync(path.join(empty, "spec", "research", "note.md")), false);
      const checked = runCli(["check", "--verbose", empty], empty);
      assert.equal(checked.code, 0, checked.err + checked.out);
      assert.match(checked.out, /^note/m);
      assert.match(checked.out, /research was not checked/);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  } finally {
    removeCopy(dir);
  }
});

test("P34.1 a clean check prints one line that starts with ok", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-quiet-"));
  try {
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    const lines = cli.out.split("\n").filter((line) => line !== "");
    assert.deepEqual(lines, [`ok ${dir}`]);
    assert.equal(cli.err, "");
    const result = check(dir);
    assert.equal(result.errors.length, 0);
    assert.ok(result.notes.length > 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P34.2 check --verbose prints lines that start with note", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-verbose-"));
  try {
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const cli = runCli(["check", "--verbose", dir], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.match(cli.out, /^note/m);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P1.2 a claim in no milestone fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/milestones/M1/milestone.yaml", "  - id: P1\n", "  - id: P8\n");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1 is in no milestone/);
  } finally {
    removeCopy(dir);
  }
});

test("P2.1 a claim with no cases fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/features/notices.yaml", "    cases:\n      - id: P1.1", "    cases: []\n    old:\n      - id: P1.1");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1 has no cases/);
  } finally {
    removeCopy(dir);
  }
});

test("P2.2 a case with no refuted_when fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/features/notices.yaml", '        refuted_when: The member\'s board does not show "Office closed Friday"', "        refuted_when:");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /missing refuted_when/);
  } finally {
    removeCopy(dir);
  }
});

test("P2.3 the word slow in refuted_when fails and names the case", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/features/notices.yaml", 'refuted_when: The member\'s board does not show "Office closed Friday"', "refuted_when: The page is slow");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1\.1 refuted_when uses slow/);
  } finally {
    removeCopy(dir);
  }
});

test("P2.4 a threshold with no digit fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/features/notices.yaml", "        threshold: p95 at most 500 ms over 300 requests", "        threshold: under the limit");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /threshold holds no number/);
  } finally {
    removeCopy(dir);
  }
});

test("P3.1 an idea with no bet fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "bets:\n  - id: B1", "bets: []\nunused:\n  - id: B1");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /has no bets/);
  } finally {
    removeCopy(dir);
  }
});

test("P3.2 a bet whose kill_if holds no digit fails check", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.", "    kill_if: too few people use it");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /kill_if holds no number/);
  } finally {
    removeCopy(dir);
  }
});
