import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { scriptHash } from "../src/scripts/hash.js";
import type { VerdictFile } from "../src/types.js";
import { cliPath, runCli } from "./cli-run.js";
import { removeCopy } from "./mutate.js";
import { junit, writeBuildSpec } from "./spec-files.js";

const OBSERVATION = "the row is missing";
const CASE_TEXT = {
  given: "given",
  do: "do the step",
  refuted_when: OBSERVATION,
  checked_by: "verifier",
};

const PAGE = `<!doctype html>
<meta charset="utf-8">
<title>Board</title>
<input aria-label="Note">
<button type="button">Show</button>
<p id="out"></p>
<script>
document.querySelector("button").addEventListener("click", () => {
  const note = document.querySelector("input").value;
  document.querySelector("#out").textContent = ${JSON.stringify(OBSERVATION)} + " " + note;
});
</script>
`;

const SERVER = `
const http = require("node:http");
const fs = require("node:fs");
const { workerData, parentPort } = require("node:worker_threads");
const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  fs.appendFileSync(workerData.log, req.method + " " + url + "\\n");
  const body = workerData.routes[url];
  if (body === undefined) {
    res.statusCode = 404;
    res.end("no route");
    return;
  }
  res.setHeader("content-type", "text/html; charset=utf-8");
  res.end(body);
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  parentPort.postMessage({ port: address.port });
});
`;

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-browser-"));
}

function serve(dir: string, routes: Record<string, string>): Promise<{ url: string; log: string; stop: () => Promise<number> }> {
  const log = path.join(dir, "requests.log");
  writeFileSync(log, "");
  return new Promise((resolve, reject) => {
    const worker = new Worker(SERVER, { eval: true, workerData: { routes, log } });
    const fail = (error: Error): void => reject(error);
    worker.once("error", fail);
    worker.once("message", (message: { port: number }) => {
      worker.off("error", fail);
      resolve({
        url: `http://127.0.0.1:${message.port}`,
        log,
        stop: () => worker.terminate(),
      });
    });
  });
}

function writeCases(dir: string, ids: string[]): void {
  writeBuildSpec(dir, [{
    id: "P2",
    title: "Board",
    cases: ids.map((id) => ({ id, checker: "verifier" })),
  }]);
}

function writeBrowserScript(dir: string, id: string, steps: string, contains = OBSERVATION): void {
  mkdirSync(path.join(dir, "spec", "verify"), { recursive: true });
  writeFileSync(path.join(dir, "spec", "verify", `${id}.yaml`), [
    `case: ${id}`,
    `hash: ${scriptHash({ ...CASE_TEXT, refuted_when: contains })}`,
    "kind: browser",
    "steps:",
    steps,
    "assert:",
    `  contains: ${JSON.stringify(contains)}`,
    "",
  ].join("\n"));
}

function resultsFile(dir: string): string {
  const file = path.join(dir, "results.xml");
  writeFileSync(file, junit([{ name: "setup", status: "passed" }]));
  return file;
}

function verdict(dir: string, id: string): string {
  const file = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
  return file.cases.find((row) => row.id === id)?.verdict ?? "";
}

function runImported(preload: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): { code: number; out: string; err: string } {
  try {
    const out = execFileSync(process.execPath, ["--import", preload, cliPath(), ...args], {
      cwd,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, out, err: "" };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string; stderr?: string };
    return { code: failed.status ?? 1, out: failed.stdout ?? "", err: failed.stderr ?? "" };
  }
}

const PRELOAD = `import { appendFileSync } from "node:fs";
import { registerHooks } from "node:module";
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "playwright-core") {
      if (process.env.BLOCK_PLAYWRIGHT === "1") {
        return { url: "file:///prodstead-missing/playwright-core.js", shortCircuit: true };
      }
      if (process.env.LOAD_LOG) appendFileSync(process.env.LOAD_LOG, specifier + "\\n");
    }
    return nextResolve(specifier, context);
  },
});
`;

test("P9.3 a browser script whose page shows the observation refutes P2.1", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/": PAGE });
  try {
    writeCases(dir, ["P2.1"]);
    writeBrowserScript(dir, "P2.1", [
      "  - action: open",
      "    path: /",
      "  - action: type",
      "    into: Note",
      "    text: now",
      "  - action: click",
      "    text: Show",
      "  - action: wait",
      "    text: the row is missing",
    ].join("\n"));
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.err + cli.out);
    assert.equal(verdict(dir, "P2.1"), "refuted");
    assert.match(readFileSync(server.log, "utf8"), /GET \//);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("a browser case keeps no stored state from the case before it", async () => {
  const dir = fresh();
  const server = await serve(dir, {
    "/set": "<body><script>localStorage.setItem('k','secret');document.body.textContent='saved';</script></body>",
    "/read": "<body><script>document.body.textContent=localStorage.getItem('k')||'empty';</script></body>",
  });
  try {
    writeCases(dir, ["P2.1", "P2.2"]);
    writeBrowserScript(dir, "P2.1", "  - action: open\n    path: /set", "saved");
    writeBrowserScript(dir, "P2.2", "  - action: open\n    path: /read", "secret");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(verdict(dir, "P2.2"), "proven", cli.out + cli.err);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("a browser script names playwright-core when the package is not installed", () => {
  const dir = fresh();
  try {
    writeCases(dir, ["P2.1"]);
    writeBrowserScript(dir, "P2.1", "  - action: open\n    path: /");
    const preload = path.join(dir, "block-playwright.mjs");
    writeFileSync(preload, PRELOAD);
    const cli = runImported(preload, ["verify", "--target", "http://127.0.0.1:9", resultsFile(dir)], dir, {
      ...process.env,
      BLOCK_PLAYWRIGHT: "1",
    });
    assert.equal(cli.code, 1, cli.out);
    assert.match(cli.err, /playwright-core/);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("a spec with no browser script does not load playwright-core", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": "ok" });
  try {
    writeCases(dir, ["P2.1"]);
    mkdirSync(path.join(dir, "spec", "verify"), { recursive: true });
    writeFileSync(path.join(dir, "spec", "verify", "P2.1.yaml"), [
      "case: P2.1",
      `hash: ${scriptHash(CASE_TEXT)}`,
      "kind: http",
      "steps:",
      "  - method: GET",
      "    path: /board",
      "assert:",
      `  contains: ${JSON.stringify(OBSERVATION)}`,
      "",
    ].join("\n"));
    const log = path.join(dir, "loads.log");
    writeFileSync(log, "");
    const preload = path.join(dir, "watch-playwright.mjs");
    writeFileSync(preload, PRELOAD);
    const cli = runImported(preload, ["verify", "--target", server.url, resultsFile(dir)], dir, {
      ...process.env,
      LOAD_LOG: log,
    });
    assert.equal(cli.code, 0, cli.err);
    assert.equal(readFileSync(log, "utf8"), "");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});
