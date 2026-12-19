import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { readSpec } from "../src/cases.js";
import { scriptHash } from "../src/scripts/hash.js";
import type { VerdictFile } from "../src/types.js";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";
import { junit } from "./spec-files.js";
import { writeV2App } from "./v2-spec.js";

const SENTENCE = "The board shows the notice";
const EXAMPLE = path.join(repoRoot, "skills/write-spec/example/notice-board");
const CASE = {
  given: "The sample page",
  do: "Open the sample page",
  refuted_when: "The sample claim is false",
  checked_by: "verifier",
};

const ANSWER = `
const http = require("node:http");
const { workerData, parentPort } = require("node:worker_threads");
const server = http.createServer((req, res) => {
  req.resume();
  const send = () => {
    res.statusCode = workerData.status || 200;
    res.setHeader("content-type", workerData.type || "text/plain");
    res.end(workerData.body || "");
  };
  if (workerData.delay) setTimeout(send, workerData.delay);
  else send();
});
server.listen(0, "127.0.0.1", () => {
  parentPort.postMessage({ port: server.address().port });
});
`;

const ITEMS = `
const http = require("node:http");
const fs = require("node:fs");
const { workerData, parentPort } = require("node:worker_threads");
const items = [];
const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    const body = Buffer.concat(chunks).toString("utf8");
    const url = (req.url || "/").split("?")[0];
    fs.appendFileSync(workerData.log, req.method + " " + url + " " + body + "\\n");
    if (req.method === "POST" && url === "/items") {
      const title = JSON.parse(body).title;
      items.push(title);
      res.statusCode = 201;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ title }));
      return;
    }
    if (req.method === "GET" && url === "/items") {
      res.statusCode = 200;
      res.end(items.join("\\n"));
      return;
    }
    res.statusCode = 404;
    res.end("no route");
  });
});
server.listen(0, "127.0.0.1", () => {
  parentPort.postMessage({ port: server.address().port });
});
`;

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-values-"));
}

function listen(source: string, workerData: Record<string, unknown>): Promise<{ url: string; stop: () => Promise<number> }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(source, { eval: true, workerData });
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

function startApp(serverPath: string): Promise<{ url: string; stop: () => Promise<void> }> {
  const child = spawn(process.execPath, [serverPath], { stdio: ["ignore", "pipe", "pipe"] });
  return new Promise((resolve, reject) => {
    let out = "";
    let err = "";
    let settled = false;
    child.stderr?.on("data", (chunk: Buffer) => {
      err += chunk.toString("utf8");
    });
    child.stdout?.on("data", (chunk: Buffer) => {
      out += chunk.toString("utf8");
      const line = out.split("\n")[0]?.trim() ?? "";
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
    child.once("exit", (code) => {
      if (!settled) reject(new Error(`server exited ${code}: ${err || out}`));
    });
  });
}

function sample(dir: string, refutedWhen: string): void {
  writeV2App(dir, [
    {
      id: "P1",
      cases: [{ id: "P1.1", refuted_when: "The page shows 0 rows", checked_by: "build" }],
    },
    {
      id: "P2",
      cases: [{
        id: "P2.1",
        given: "The sample page",
        do: "Open the sample page",
        refuted_when: refutedWhen,
        checked_by: "verifier",
      }],
    },
  ]);
}

function writeScript(dir: string, refutedWhen: string, steps: string, assertBlock: string): void {
  const folder = path.join(dir, "spec", "verify");
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, "P2.1.yaml");
  writeFileSync(file, [
    "case: P2.1",
    `hash: "${scriptHash({ ...CASE, refuted_when: refutedWhen })}"`,
    "kind: http",
    "steps:",
    steps,
    "assert:",
    assertBlock,
    "",
  ].join("\n"));
}

function results(dir: string): string {
  const file = path.join(dir, "results.xml");
  writeFileSync(file, junit([{ name: "setup", status: "passed" }]));
  return file;
}

function verdictOf(dir: string): string {
  const file = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
  return file.cases.find((row) => row.id === "P2.1")?.verdict ?? "";
}

function copyBoard(): string {
  const dir = fresh();
  cpSync(EXAMPLE, dir, {
    recursive: true,
    filter: (src) => path.basename(src) !== ".prodstead",
  });
  return dir;
}

test("P33.1 check refuses a script whose assertion holds the refuted_when sentence", () => {
  const dir = fresh();
  try {
    sample(dir, SENTENCE);
    writeScript(dir, SENTENCE, "  - method: GET\n    path: /", `  contains: ${JSON.stringify(SENTENCE)}`);
    const refused = runCli(["check", dir], dir);
    assert.notEqual(refused.code, 0);
    assert.match(refused.err, /P2\.1 assertion holds the refuted_when sentence/);

    writeScript(dir, SENTENCE, "  - method: GET\n    path: /", "  contains: \"the board shows the notice.\"");
    const folded = runCli(["check", dir], dir);
    assert.notEqual(folded.code, 0);
    assert.match(folded.err, /P2\.1/);

    writeScript(dir, SENTENCE, "  - method: GET\n    path: /", "  contains: \"ended title\"");
    const kept = runCli(["check", dir], dir);
    assert.equal(kept.code, 0, kept.err + kept.out);
  } finally {
    removeCopy(dir);
  }
});

test("P33.2 the notice-board app proves P2.1 and a copy that keeps ended notices refutes it", { timeout: 180_000 }, async () => {
  const working = copyBoard();
  const broken = copyBoard();
  const serverFile = path.join(broken, "app", "server.mjs");
  const source = readFileSync(serverFile, "utf8");
  const needle = "return notice.end >= day;";
  assert.equal(source.includes(needle), true);
  writeFileSync(serverFile, source.replace(needle, "return true;"));
  const resultsFile = results(working);
  writeFileSync(path.join(broken, "results.xml"), readFileSync(resultsFile));
  const good = await startApp(path.join(working, "app", "server.mjs"));
  const bad = await startApp(serverFile);
  try {
    const checked = runCli(["check", working], working);
    assert.equal(checked.code, 0, checked.err + checked.out);
    const proven = runCli(["verify", "--target", good.url, resultsFile], working);
    assert.equal(proven.code, 0, proven.err + proven.out);
    const spec = readSpec(working);
    const verdict = JSON.parse(readFileSync(path.join(working, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    for (const item of spec.cases.filter((row) => row.checked_by === "verifier")) {
      assert.equal(verdict.cases.find((row) => row.id === item.id)?.verdict, "proven", item.id);
    }
    const refuted = runCli(["verify", "--target", bad.url, path.join(broken, "results.xml")], broken);
    assert.equal(verdictOf(broken), "refuted");
    assert.equal(refuted.code, 1);
  } finally {
    await good.stop();
    await bad.stop();
    removeCopy(working);
    removeCopy(broken);
  }
});

test("P33.3 each assertion is refuted only when the server shows it", async () => {
  const dir = fresh();
  sample(dir, CASE.refuted_when);
  const file = results(dir);
  const step = "  - method: GET\n    path: /";
  const pairs: Array<{ assertBlock: string; show: Record<string, unknown>; hide: Record<string, unknown> }> = [
    {
      assertBlock: "  contains: \"row-9\"",
      show: { body: "see row-9 here" },
      hide: { body: "kept" },
    },
    {
      assertBlock: "  lacks: \"row-9\"",
      show: { body: "kept" },
      hide: { body: "see row-9 here" },
    },
    {
      assertBlock: "  status:\n    - 200\n    - 201",
      show: { status: 201, body: "made" },
      hide: { status: 403, body: "no" },
    },
    {
      assertBlock: "  json:\n    path: title\n    equals: row-9",
      show: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      hide: { type: "application/json", body: "{\"title\":\"kept\",\"count\":10,\"extra\":null}" },
    },
    {
      assertBlock: "  duration:\n    sends: 4\n    percentile: 95\n    over_ms: 100",
      show: { delay: 250, body: "slow" },
      hide: { body: "fast" },
    },
  ];
  const extra: Array<{ assertBlock: string; answer: Record<string, unknown>; want: string }> = [
    {
      assertBlock: "  json:\n    path: count\n    over: 5",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "refuted",
    },
    {
      assertBlock: "  json:\n    path: count\n    over: 10",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "proven",
    },
    {
      assertBlock: "  json:\n    path: count\n    under: 20",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "refuted",
    },
    {
      assertBlock: "  json:\n    path: count\n    under: 5",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "proven",
    },
    {
      assertBlock: "  json:\n    path: absent\n    missing: true",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "refuted",
    },
    {
      assertBlock: "  json:\n    path: title\n    missing: true",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "proven",
    },
    {
      assertBlock: "  json:\n    path: extra\n    exists: true",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "refuted",
    },
    {
      assertBlock: "  json:\n    path: absent\n    exists: true",
      answer: { type: "application/json", body: "{\"title\":\"row-9\",\"count\":10,\"extra\":null}" },
      want: "proven",
    },
  ];
  try {
    for (const pair of pairs) {
      writeScript(dir, CASE.refuted_when, step, pair.assertBlock);
      const shown = await listen(ANSWER, pair.show);
      try {
        const cli = runCli(["verify", "--target", shown.url, file], dir);
        assert.equal(verdictOf(dir), "refuted", pair.assertBlock);
        assert.equal(cli.code, 1);
      } finally {
        await shown.stop();
      }
      const hidden = await listen(ANSWER, pair.hide);
      try {
        const cli = runCli(["verify", "--target", hidden.url, file], dir);
        assert.equal(verdictOf(dir), "proven", pair.assertBlock);
        assert.equal(cli.code, 0, cli.err + cli.out);
      } finally {
        await hidden.stop();
      }
    }
    for (const row of extra) {
      writeScript(dir, CASE.refuted_when, step, row.assertBlock);
      const server = await listen(ANSWER, row.answer);
      try {
        runCli(["verify", "--target", server.url, file], dir);
        assert.equal(verdictOf(dir), row.want, row.assertBlock);
      } finally {
        await server.stop();
      }
    }
  } finally {
    removeCopy(dir);
  }
});

test("P33.4 two verifies against one app both refute the created title", async () => {
  const dir = fresh();
  const log = path.join(dir, "items.log");
  writeFileSync(log, "");
  sample(dir, "The list hides the title");
  writeScript(
    dir,
    "The list hides the title",
    [
      "  - method: POST",
      "    path: /items",
      "    headers:",
      "      content-type: application/json",
      "    body: '{\"title\":\"item {{run_id}}\"}'",
      "  - method: GET",
      "    path: /items",
    ].join("\n"),
    "  contains: \"item {{run_id}}\"",
  );
  const server = await listen(ITEMS, { log });
  const file = results(dir);
  try {
    const first = runCli(["verify", "--target", server.url, file], dir);
    assert.equal(first.code, 1, first.err + first.out);
    const firstVerdict = verdictOf(dir);
    const second = runCli(["verify", "--target", server.url, file], dir);
    assert.equal(second.code, 1, second.err + second.out);
    const secondVerdict = verdictOf(dir);
    assert.equal(firstVerdict, "refuted");
    assert.equal(secondVerdict, firstVerdict);
    const lines = readFileSync(log, "utf8").split("\n").filter((line) => line.startsWith("POST /items "));
    assert.equal(lines.length, 2);
    const titles = lines.map((line) => JSON.parse(line.slice("POST /items ".length)).title as string);
    assert.match(titles[0] ?? "", /^item [0-9a-f]+$/);
    assert.match(titles[1] ?? "", /^item [0-9a-f]+$/);
    assert.notEqual(titles[0], titles[1]);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});
