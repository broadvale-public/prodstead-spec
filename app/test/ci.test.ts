import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
