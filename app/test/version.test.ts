import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { copyExample, edit, removeCopy, repoRoot } from "./mutate.js";

test("P5.1 format prodstead-spec/99 fails check and names 99", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/99\n");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /99/);
    assert.match(cli.err, /prodstead-spec\/99/);
  } finally {
    removeCopy(dir);
  }
});

test("P5.2 the notice-board example at commit 6587d74 passes check", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-6587d74-"));
  try {
    const archive = execFileSync("git", ["archive", "6587d74", "skills/write-spec/example/notice-board"], {
      cwd: repoRoot,
    });
    execFileSync("tar", ["-x", "-C", dir], { input: archive });
    const example = path.join(dir, "skills/write-spec/example/notice-board");
    const cli = runCli(["check", example], example);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /ok /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("format prodstead-spec/2 is a known version", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/2\n");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.doesNotMatch(cli.err + cli.out, /does not know/);
  } finally {
    removeCopy(dir);
  }
});
