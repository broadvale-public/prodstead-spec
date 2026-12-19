import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { readSpec } from "../src/cases.js";
import type { VerdictFile } from "../src/types.js";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";
import { junit } from "./spec-files.js";

const example = path.join(repoRoot, "skills/write-spec/example/notice-board");
const serverPath = path.join(example, "app/server.mjs");

const PROXY = `
const net = require("node:net");
const fs = require("node:fs");
const { workerData, parentPort } = require("node:worker_threads");
const server = net.createServer((socket) => {
  socket.once("data", (buf) => {
    const line = buf.toString("utf8").split("\\r\\n")[0] || "";
    fs.appendFileSync(workerData.log, line + "\\n");
    socket.end("HTTP/1.1 502 no\\r\\ncontent-length: 0\\r\\n\\r\\n");
  });
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  parentPort.postMessage({ port: address.port });
});
`;

function startServer(log: string): Promise<{ url: string; stop: () => Promise<void> }> {
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, REQUEST_LOG: log },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let buf = "";
    let settled = false;
    child.stdout?.on("data", (chunk: Buffer) => {
      buf += chunk.toString("utf8");
      const line = buf.split("\n")[0]?.trim() ?? "";
      if (!settled && /^\d+$/.test(line)) {
        settled = true;
        resolve({
          url: `http://127.0.0.1:${line}`,
          stop: () => new Promise((done) => {
            child.once("exit", () => done());
            child.kill();
          }),
        });
      }
    });
    child.once("error", (error) => {
      if (!settled) reject(error);
    });
  });
}

function startProxy(log: string): Promise<{ url: string; stop: () => Promise<number> }> {
  writeFileSync(log, "");
  return new Promise((resolve, reject) => {
    const worker = new Worker(PROXY, { eval: true, workerData: { log } });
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

test("notice-board verifier scripts request only the test server", async () => {
  const spec = readSpec(example);
  const verifier = spec.cases.filter((item) => item.checked_by === "verifier");
  assert.ok(verifier.length >= 6);
  for (const item of verifier) {
    const file = path.join(example, "spec", "verify", `${item.id}.yaml`);
    assert.equal(readFileSync(file, "utf8").includes(`case: ${item.id}`), true, item.id);
  }
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-board-"));
  const requestLog = path.join(dir, "requests.log");
  const proxyLog = path.join(dir, "proxy.log");
  writeFileSync(requestLog, "");
  const server = await startServer(requestLog);
  const gate = await startProxy(proxyLog);
  try {
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "setup", status: "passed" }]));
    const cli = runCli(["verify", "--target", server.url, results], example, {
      ...process.env,
      HTTP_PROXY: gate.url,
      http_proxy: gate.url,
      HTTPS_PROXY: gate.url,
      https_proxy: gate.url,
      ALL_PROXY: gate.url,
      all_proxy: gate.url,
      NODE_USE_ENV_PROXY: "1",
    });
    assert.equal(cli.code, 0, cli.err + cli.out);
    const verdict = JSON.parse(readFileSync(path.join(example, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    for (const item of verifier) {
      assert.equal(verdict.cases.find((row) => row.id === item.id)?.verdict, "proven", item.id);
    }
    const seen = readFileSync(requestLog, "utf8");
    assert.match(seen, /POST \/notices/);
    assert.match(seen, /GET \//);
    const recorded = readFileSync(proxyLog, "utf8").split("\n").filter((line) => line !== "");
    for (const line of recorded) assert.match(line, /127\.0\.0\.1/);
  } finally {
    await server.stop();
    await gate.stop();
    removeCopy(path.join(example, ".prodstead"));
    removeCopy(dir);
  }
});
