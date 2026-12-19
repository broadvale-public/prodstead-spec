import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { removeCopy } from "./mutate.js";

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-init-"));
}

function files(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      let isDir = false;
      try {
        readdirSync(full);
        isDir = true;
      } catch {
        isDir = false;
      }
      if (isDir) walk(full);
      else out[path.relative(dir, full)] = readFileSync(full, "utf8");
    }
  };
  walk(dir);
  return out;
}

test("P20.1 init then check exits 0 on an empty folder", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    assert.match(readFileSync(path.join(dir, "spec/idea.yaml"), "utf8"), /prodstead-spec\/2/);
    assert.match(readFileSync(path.join(dir, "spec/features/sample.yaml"), "utf8"), /Sample claim to replace/);
    assert.match(readFileSync(path.join(dir, "spec/features/index.yaml"), "utf8"), /Sample group to replace/);
    assert.equal(readFileSync(path.join(dir, "spec/verify/accepted.yaml"), "utf8"), "cases: []\n");
    assert.match(readFileSync(path.join(dir, ".gitignore"), "utf8"), /\.prodstead\//);
    const checked = runCli(["check", dir], dir);
    assert.equal(checked.code, 0, checked.err + checked.out);
  } finally {
    removeCopy(dir);
  }
});

test("P20.3 init refuses a folder that already holds spec/", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, "spec"));
    writeFileSync(path.join(dir, "spec/keep.txt"), "keep");
    writeFileSync(path.join(dir, ".gitignore"), "node_modules/\n");
    const before = files(dir);
    const made = runCli(["init", dir], dir);
    assert.notEqual(made.code, 0);
    assert.match(made.err, /spec/);
    assert.deepEqual(files(dir), before);
  } finally {
    removeCopy(dir);
  }
});
