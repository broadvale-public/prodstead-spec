import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import type { VerdictFile } from "../src/types.js";
import { runCli } from "./cli-run.js";
import { repoRoot } from "./mutate.js";

const example = path.join(repoRoot, "skills/spec-from-app/example/existing-app");
const results = path.join(example, "app/test-results/junit.xml");

function startServer(): Promise<{ url: string; stop: () => void }> {
  const child = spawn(process.execPath, [path.join(example, "app/server.mjs")], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let buf = "";
    let err = "";
    let settled = false;
    child.stderr?.on("data", (chunk: Buffer) => {
      err += chunk.toString("utf8");
    });
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        reject(new Error(`lamp server did not start ${err}`));
      }
    }, 3000);
    child.stdout?.on("data", (chunk: Buffer) => {
      buf += chunk.toString("utf8");
      const line = buf.split("\n")[0]?.trim() ?? "";
      if (!settled && /^\d+$/.test(line)) {
        settled = true;
        clearTimeout(timer);
        resolve({
          url: `http://127.0.0.1:${line}`,
          stop: () => child.kill(),
        });
      }
    });
    child.on("error", (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    });
  });
}

test("P23.1 check on the existing-app example exits 0", () => {
  const cli = runCli(["check", example], repoRoot);
  assert.equal(cli.code, 0, cli.err);
  assert.match(cli.out, /ok /);
});

test("P23.2 strict verify on the existing-app example proves every case", async () => {
  const server = await startServer();
  const verdictDir = path.join(example, ".prodstead");
  try {
    const cli = runCli(["verify", "--strict", "--target", server.url, results], example);
    assert.equal(cli.code, 0, cli.err + cli.out);
    const verdict = JSON.parse(readFileSync(path.join(verdictDir, "verdicts.json"), "utf8")) as VerdictFile;
    assert.ok(verdict.cases.length > 0);
    for (const row of verdict.cases) assert.equal(row.verdict, "proven", row.id);
  } finally {
    server.stop();
    rmSync(verdictDir, { recursive: true, force: true });
  }
});

test("spec-from-app skill writes no claim for unseen behaviour and no milestones", () => {
  const text = readFileSync(path.join(repoRoot, "skills/spec-from-app/SKILL.md"), "utf8");
  assert.match(text, /only for behaviour you saw/);
  assert.match(text, /Do not write milestones, epics or stories unless the owner asks/);
  assert.match(text, /import-app/);
});
