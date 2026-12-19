import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { removeCopy, repoRoot } from "./mutate.js";
import { junit } from "./spec-files.js";

const fixture = path.join(repoRoot, "app/test/fixtures/ci-app");
const script = path.join(repoRoot, ".github/actions/prodstead-spec/run.mjs");

function copyApp(): string {
  const parent = mkdtempSync(path.join(tmpdir(), "prodstead-spec-ci-"));
  const dir = path.join(parent, "app");
  cpSync(fixture, dir, { recursive: true });
  return parent;
}

function runStep(app: string, results: string, summary: string): { code: number; err: string } {
  const env = {
    ...process.env,
    INPUT_APP: app,
    INPUT_RESULTS: results,
    INPUT_TARGET: "",
    INPUT_PROBE: "",
    GITHUB_STEP_SUMMARY: summary,
    PRODSTEAD_CLI: path.join(repoRoot, "app/dist/src/cli.js"),
  };
  try {
    execFileSync(process.execPath, [script], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { code: 0, err: "" };
  } catch (error) {
    const failed = error as { status?: number; stderr?: string };
    return { code: failed.status ?? 1, err: failed.stderr ?? "" };
  }
}

test("P22.1 a failed test that names P1.1 fails the CI job", () => {
  const parent = copyApp();
  const app = path.join(parent, "app");
  try {
    const results = path.join(parent, "results.xml");
    writeFileSync(results, junit([
      { name: "P1.1 sample page", status: "failed" },
      { name: "P1.2 second page", status: "passed" },
    ]));
    const summary = path.join(parent, "summary.md");
    writeFileSync(summary, "");
    const job = runStep(app, results, summary);
    assert.equal(job.code, 1, job.err);
  } finally {
    removeCopy(parent);
  }
});

test("P22.2 a case with no test and no accept row fails the CI job", () => {
  const parent = copyApp();
  const app = path.join(parent, "app");
  try {
    const results = path.join(parent, "results.xml");
    writeFileSync(results, junit([{ name: "no case id here", status: "passed" }]));
    const summary = path.join(parent, "summary.md");
    writeFileSync(summary, "");
    const job = runStep(app, results, summary);
    assert.equal(job.code, 1, job.err);
  } finally {
    removeCopy(parent);
  }
});

test("P22.3 a job where every case is proven passes and the summary lists each case", () => {
  const parent = copyApp();
  const app = path.join(parent, "app");
  try {
    const results = path.join(parent, "results.xml");
    writeFileSync(results, junit([
      { name: "P1.1 sample page", status: "passed" },
      { name: "P1.2 second page", status: "passed" },
    ]));
    const summary = path.join(parent, "summary.md");
    writeFileSync(summary, "");
    const job = runStep(app, results, summary);
    assert.equal(job.code, 0, job.err);
    const text = readFileSync(summary, "utf8");
    assert.match(text, /\| P1\.1 \|/);
    assert.match(text, /\| P1\.2 \|/);
  } finally {
    removeCopy(parent);
  }
});

test("P22.4 the step passes in another repo and runs the package version of the release tag", () => {
  const parent = mkdtempSync(path.join(tmpdir(), "prodstead-spec-p224-"));
  const repo = path.join(parent, "repo");
  mkdirSync(repo);
  const packDir = path.join(parent, "pack");
  mkdirSync(packDir);
  try {
    cpSync(path.join(repoRoot, ".github/actions/prodstead-spec"), path.join(repo, ".github/actions/prodstead-spec"), { recursive: true });
    cpSync(path.join(repoRoot, "app/test/fixtures/ci-app/spec"), path.join(repo, "spec"), { recursive: true });
    assert.equal(existsSync(path.resolve(repo, "app/dist/src/cli.js")), false);
    const actionText = readFileSync(path.join(repo, ".github/actions/prodstead-spec/action.yml"), "utf8");
    const actionVersion = actionText.match(/PRODSTEAD_SPEC_VERSION:\s*"(\d+\.\d+\.\d+)"/)?.[1];
    if (actionVersion === undefined) throw new Error("action.yml has no version");
    const pkg = JSON.parse(readFileSync(path.join(repoRoot, "app/package.json"), "utf8")) as { version: string };
    assert.equal(actionVersion, pkg.version);
    const packedLine = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--offline", "--pack-destination", packDir], {
      cwd: path.join(repoRoot, "app"),
      encoding: "utf8",
    }).trim().split("\n").pop();
    if (packedLine === undefined || packedLine === "") throw new Error("npm pack wrote no tarball");
    const tarball = path.join(packDir, packedLine);
    const hold = path.join(parent, "unpacked");
    mkdirSync(hold);
    execFileSync("tar", ["-xzf", tarball, "-C", hold]);
    const packed = JSON.parse(readFileSync(path.join(hold, "package/package.json"), "utf8")) as { version: string };
    assert.equal(packed.version, actionVersion);
    const workflowPath = path.join(repo, ".github/workflows/prodstead-spec.yml");
    mkdirSync(path.dirname(workflowPath), { recursive: true });
    writeFileSync(workflowPath, [
      "name: prodstead-spec",
      "on: [push]",
      "jobs:",
      "  check:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      `      - uses: broadvale-public/prodstead-spec/.github/actions/prodstead-spec@v${actionVersion}`,
      "        with:",
      "          results: results.xml",
      "",
    ].join("\n"));
    const tag = readFileSync(workflowPath, "utf8").match(/prodstead-spec@v(\d+\.\d+\.\d+)/)?.[1];
    assert.equal(tag, actionVersion);
    const results = path.join(repo, "results.xml");
    writeFileSync(results, junit([
      { name: "P1.1 sample page", status: "passed" },
      { name: "P1.2 second page", status: "passed" },
    ]));
    const summary = path.join(repo, "summary.md");
    writeFileSync(summary, "");
    const log = path.join(parent, "npx.log");
    writeFileSync(log, "");
    const binDir = path.join(parent, "bin");
    mkdirSync(binDir);
    const helper = path.join(repoRoot, "app/test/npx-tarball.mjs");
    writeFileSync(path.join(binDir, "npx"), `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(helper)} "$@"\n`);
    chmodSync(path.join(binDir, "npx"), 0o755);
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env.PRODSTEAD_CLI;
    env.PATH = `${binDir}${path.delimiter}${process.env.PATH ?? ""}`;
    env.NPX_LOG = log;
    env.NPX_TARBALL = tarball;
    env.NPX_YAML = path.join(repoRoot, "app/node_modules/yaml");
    env.npm_config_offline = "true";
    env.INPUT_APP = repo;
    env.INPUT_RESULTS = results;
    env.INPUT_TARGET = "";
    env.INPUT_PROBE = "";
    env.GITHUB_STEP_SUMMARY = summary;
    let code = 0;
    let err = "";
    try {
      execFileSync(process.execPath, [path.join(repo, ".github/actions/prodstead-spec/run.mjs")], {
        cwd: repo,
        env,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      const failed = error as { status?: number; stderr?: string };
      code = failed.status ?? 1;
      err = failed.stderr ?? "";
    }
    assert.equal(code, 0, err);
    const lines = readFileSync(log, "utf8").trim().split("\n").filter((line) => line !== "");
    assert.ok(lines.length >= 2);
    for (const line of lines) assert.equal(line, `prodstead-spec@${tag}`);
    const text = readFileSync(summary, "utf8");
    assert.match(text, /\| P1\.1 \|/);
    assert.match(text, /\| P1\.2 \|/);
  } finally {
    removeCopy(parent);
  }
});

test("release steps set PRODSTEAD_SPEC_VERSION from package.json and tag vX.Y.Z", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-release-"));
  try {
    const pkg = path.join(dir, "package.json");
    const action = path.join(dir, "action.yml");
    writeFileSync(pkg, "{ \"version\": \"1.2.3\" }\n");
    writeFileSync(action, [
      "name: prodstead-spec",
      "runs:",
      "  using: composite",
      "  steps:",
      "    - env:",
      "        PRODSTEAD_SPEC_VERSION: \"0.0.1\"",
      "      run: node run.mjs",
      "",
    ].join("\n"));
    const out = execFileSync(process.execPath, [path.join(repoRoot, ".github/release/set-action-version.mjs"), pkg, action], { encoding: "utf8" });
    assert.equal(out.trim(), "1.2.3");
    const text = readFileSync(action, "utf8");
    assert.match(text, /PRODSTEAD_SPEC_VERSION: "1\.2\.3"/);
    assert.match(text, /run: node run\.mjs/);
    const workflow = readFileSync(path.join(repoRoot, ".github/workflows/release.yml"), "utf8");
    assert.match(workflow, /node \.github\/release\/set-action-version\.mjs/);
    assert.match(workflow, /app\/package\.json/);
    assert.match(workflow, /git tag "v\$version"/);
  } finally {
    removeCopy(dir);
  }
});
