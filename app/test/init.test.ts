import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";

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

test("P22.5 init --ci writes a workflow that names the step with a release tag and a test command", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", "--ci", dir], dir);
    assert.equal(made.code, 0, made.err);
    assert.match(made.out, /placeholders/);
    assert.equal(existsSync(path.join(dir, "spec")), false);
    const workflow = readFileSync(path.join(dir, ".github/workflows/prodstead-spec.yml"), "utf8");
    const action = readFileSync(path.join(repoRoot, ".github/actions/prodstead-spec/action.yml"), "utf8");
    const version = action.match(/PRODSTEAD_SPEC_VERSION:\s*"(\d+\.\d+\.\d+)"/)?.[1];
    const pkg = JSON.parse(readFileSync(path.join(repoRoot, "app/package.json"), "utf8")) as { version: string };
    assert.equal(version, pkg.version);
    assert.match(workflow, new RegExp(`uses: broadvale-public/prodstead-spec/\\.github/actions/prodstead-spec@v${pkg.version.replaceAll(".", "\\.")}`));
    assert.match(workflow, /run: npm test/);
    assert.match(workflow, /actions\/checkout@v4/);
    assert.match(workflow, /actions\/setup-node@v4/);
    assert.match(workflow, /node-version: 22/);
    assert.match(workflow, /results: test-results\/junit\.xml/);
    assert.match(workflow, /placeholder:/);
    const again = runCli(["init", "--ci", dir], dir);
    assert.notEqual(again.code, 0);
    assert.match(again.err, /already exists/);
    assert.equal(readFileSync(path.join(dir, ".github/workflows/prodstead-spec.yml"), "utf8"), workflow);
  } finally {
    removeCopy(dir);
  }
});

test("init --ci writes the workflow when spec/ already exists", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, "spec"));
    writeFileSync(path.join(dir, "spec/keep.txt"), "keep");
    const made = runCli(["init", "--ci", dir], dir);
    assert.equal(made.code, 0, made.err);
    assert.equal(readFileSync(path.join(dir, "spec/keep.txt"), "utf8"), "keep");
    assert.equal(existsSync(path.join(dir, ".github/workflows/prodstead-spec.yml")), true);
  } finally {
    removeCopy(dir);
  }
});

test("init --ci with --editor or --agents is usage", () => {
  const dir = fresh();
  try {
    const editor = runCli(["init", "--ci", "--editor", dir], dir);
    assert.equal(editor.code, 2);
    const agents = runCli(["init", dir, "--ci", "--agents", "all"], dir);
    assert.equal(agents.code, 2);
    assert.equal(existsSync(path.join(dir, ".github/workflows/prodstead-spec.yml")), false);
    assert.equal(existsSync(path.join(dir, "spec")), false);
  } finally {
    removeCopy(dir);
  }
});
