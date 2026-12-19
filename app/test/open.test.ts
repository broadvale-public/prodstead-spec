import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { scriptHash } from "../src/scripts/hash.js";
import { cliPath } from "./cli-run.js";
import { removeCopy } from "./mutate.js";
import { junit, writeBuildSpec } from "./spec-files.js";

const OBSERVATION = "the row is missing";
const CASE_TEXT = {
  given: "given",
  do: "do the step",
  refuted_when: OBSERVATION,
  checked_by: "verifier",
};

const SERVER = `
const http = require("node:http");
const { workerData, parentPort } = require("node:worker_threads");
const server = http.createServer((req, res) => {
  res.end("hello");
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  parentPort.postMessage({ port: address.port });
});
`;

const TRACE = `import fs from "node:fs";
const log = process.env.TRACE_LOG;
const orig = {
  readFileSync: fs.readFileSync,
  existsSync: fs.existsSync,
  statSync: fs.statSync,
  lstatSync: fs.lstatSync,
  readdirSync: fs.readdirSync,
  openSync: fs.openSync,
  accessSync: fs.accessSync,
  readlinkSync: fs.readlinkSync,
  realpathSync: fs.realpathSync,
};
function note(file) {
  const text = typeof file === "string" ? file : file instanceof URL ? file.pathname : "";
  if (text !== "") fs.appendFileSync(log, text + "\\n");
}
for (const name of Object.keys(orig)) {
  fs[name] = function(file, ...rest) {
    note(file);
    return orig[name].call(fs, file, ...rest);
  };
}
`;

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-open-"));
}

function serve(): Promise<{ url: string; stop: () => Promise<number> }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(SERVER, { eval: true });
    const fail = (error: Error): void => reject(error);
    worker.once("error", fail);
    worker.once("message", (message: { port: number }) => {
      worker.off("error", fail);
      resolve({
        url: `http://127.0.0.1:${message.port}`,
        stop: () => worker.terminate(),
      });
    });
  });
}

function writeApp(dir: string): void {
  writeBuildSpec(dir, [{
    id: "P2",
    title: "Board",
    cases: [{ id: "P2.1", checker: "verifier" }],
  }]);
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
  const appDir = path.join(dir, "app");
  mkdirSync(appDir, { recursive: true });
  writeFileSync(path.join(appDir, "secret.txt"), "do not read");
  writeFileSync(path.join(appDir, "results.xml"), junit([{ name: "P2.1 hidden", status: "failed" }]));
  writeFileSync(path.join(dir, "results.xml"), junit([{ name: "setup", status: "passed" }]));
}

function run(args: string[], cwd: string, preload?: string, env?: NodeJS.ProcessEnv): { code: number; out: string; err: string } {
  const nodeArgs = preload === undefined ? [cliPath(), ...args] : ["--import", preload, cliPath(), ...args];
  try {
    const out = execFileSync(process.execPath, nodeArgs, {
      cwd,
      env: env ?? process.env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, out, err: "" };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string; stderr?: string };
    return { code: failed.status ?? 1, out: failed.stdout ?? "", err: failed.stderr ?? "" };
  }
}

function underApp(file: string, appDir: string): boolean {
  if (file === "") return false;
  const resolved = path.resolve(file);
  const rel = path.relative(appDir, resolved);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

test("P11.1 verify exits 0 when app/ cannot be read", async () => {
  const dir = fresh();
  const server = await serve();
  const appDir = path.join(dir, "app");
  try {
    writeApp(dir);
    chmodSync(appDir, 0o000);
    const cli = run(["verify", "--target", server.url, "results.xml"], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.doesNotMatch(cli.out + cli.err, /EACCES|EPERM|permission denied|not permitted/i);
  } finally {
    try {
      chmodSync(appDir, 0o755);
    } catch {
      // The directory was already removed.
    }
    await server.stop();
    removeCopy(dir);
  }
});

test("P11.2 a tracer lists no file under app/", async () => {
  const dir = fresh();
  const server = await serve();
  const appDir = path.join(dir, "app");
  try {
    writeApp(dir);
    const log = path.join(dir, "trace.log");
    writeFileSync(log, "");
    const preload = path.join(dir, "trace.mjs");
    writeFileSync(preload, TRACE);
    const cli = run(["verify", "--target", server.url, "results.xml"], dir, preload, {
      ...process.env,
      TRACE_LOG: log,
    });
    assert.equal(cli.code, 0, cli.err + cli.out);
    const opened = readFileSync(log, "utf8").split("\n").filter((line) => underApp(line, appDir));
    assert.deepEqual(opened, []);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});
