import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Worker } from "node:worker_threads";
import { check } from "../src/check/run.js";
import { scriptHash } from "../src/scripts/hash.js";
import type { VerdictFile } from "../src/types.js";
import { runCli } from "./cli-run.js";
import { removeCopy } from "./mutate.js";
import { junit, writeBuildSpec } from "./spec-files.js";
import { writeV2App } from "./v2-spec.js";

const OBSERVATION = "the row is missing";
const VALUE = "row-9";
const CASE_TEXT = {
  given: "given",
  do: "do the step",
  refuted_when: OBSERVATION,
  checked_by: "verifier",
};

type Route = { body?: string; status?: number; hang?: boolean; location?: string };

const SERVER = `
const http = require("node:http");
const fs = require("node:fs");
const { workerData, parentPort } = require("node:worker_threads");
const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0];
  fs.appendFileSync(workerData.log, req.method + " " + url + "\\n");
  const route = workerData.routes[url];
  if (!route) {
    res.statusCode = 404;
    res.end("no route");
    return;
  }
  if (route.hang) return;
  if (route.location) {
    res.statusCode = 302;
    res.setHeader("location", route.location);
    res.end();
    return;
  }
  res.statusCode = route.status || 200;
  res.end(route.body || "");
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  parentPort.postMessage({ port: address.port });
});
`;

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

function listen(source: string, workerData: Record<string, unknown>, log: string): Promise<{ url: string; stop: () => Promise<number> }> {
  writeFileSync(log, "");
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

function serve(dir: string, routes: Record<string, Route>): Promise<{ url: string; log: string; stop: () => Promise<number> }> {
  const log = path.join(dir, "requests.log");
  return listen(SERVER, { routes, log }, log).then((server) => ({ ...server, log }));
}

function proxy(dir: string): Promise<{ url: string; log: string; stop: () => Promise<number> }> {
  const log = path.join(dir, "proxy.log");
  return listen(PROXY, { log }, log).then((server) => ({ ...server, log }));
}

function closedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = address !== null && typeof address !== "string" ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-script-"));
}

function writeCases(dir: string, ids: string[]): void {
  writeBuildSpec(dir, [{
    id: "P2",
    title: "Board",
    cases: ids.map((id) => ({ id, checker: "verifier" })),
  }]);
}

function writeScript(dir: string, id: string, steps: string): void {
  mkdirSync(path.join(dir, "spec", "verify"), { recursive: true });
  writeFileSync(path.join(dir, "spec", "verify", `${id}.yaml`), [
    `case: ${id}`,
    `hash: ${scriptHash(CASE_TEXT)}`,
    "kind: http",
    "steps:",
    steps,
    "assert:",
    `  contains: ${JSON.stringify(VALUE)}`,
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

test("P9.1 an http script that sees the observation refutes P2.1", async () => {
  const dir = fresh();
  const server = await serve(dir, {
    "/start": { body: '{"id":"abc"}' },
    "/board/abc": { body: VALUE },
  });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", [
      "  - method: GET",
      "    path: /start",
      "    save:",
      "      - name: item",
      "        json: id",
      "  - method: GET",
      "    path: /board/{{item}}",
    ].join("\n"));
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.err);
    assert.equal(verdict(dir, "P2.1"), "refuted");
    assert.equal(readFileSync(server.log, "utf8"), "GET /start\nGET /board/abc\n");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("P9.2 an http script that misses the observation proves P2.1", async () => {
  const dir = fresh();
  const server = await serve(dir, {
    "/start": { body: '{"id":"abc"}' },
    "/board/abc": { body: "the row is here" },
  });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", [
      "  - method: GET",
      "    path: /start",
      "    save:",
      "      - name: item",
      "        json: id",
      "  - method: GET",
      "    path: /board/{{item}}",
    ].join("\n"));
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(verdict(dir, "P2.1"), "proven");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("P9.4 a verifier case with no script is not yet checked", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { body: "kept" } });
  try {
    writeCases(dir, ["P2.1"]);
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.equal(readFileSync(server.log, "utf8"), "");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("P9.5 a target that refuses the connection does not prove or refute P2.1", async () => {
  const dir = fresh();
  const port = await closedPort();
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /board");
    const url = `http://127.0.0.1:${port}`;
    const cli = runCli(["verify", "--target", url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.out);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.match(cli.err, new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  } finally {
    removeCopy(dir);
  }
});

test("P9.6 verify does not ask the proxy for a host other than the test server", async () => {
  const dir = fresh();
  const server = await serve(dir, {
    "/a": { body: "ok" },
    "/b": { body: "ok" },
    "/c": { body: "ok" },
  });
  const gate = await proxy(dir);
  try {
    writeCases(dir, ["P2.1", "P2.2", "P2.3"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /a");
    writeScript(dir, "P2.2", "  - method: GET\n    path: /b");
    writeScript(dir, "P2.3", "  - method: GET\n    path: /c");
    const env = {
      ...process.env,
      HTTP_PROXY: gate.url,
      http_proxy: gate.url,
      HTTPS_PROXY: gate.url,
      https_proxy: gate.url,
      ALL_PROXY: gate.url,
      all_proxy: gate.url,
      NODE_USE_ENV_PROXY: "1",
    };
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir, env);
    assert.equal(cli.code, 0, cli.err);
    const seen = readFileSync(server.log, "utf8");
    assert.match(seen, /GET \/a/);
    assert.match(seen, /GET \/b/);
    assert.match(seen, /GET \/c/);
    const recorded = readFileSync(gate.log, "utf8").split("\n").filter((line) => line !== "");
    for (const line of recorded) assert.match(line, /127\.0\.0\.1/);
  } finally {
    await server.stop();
    await gate.stop();
    removeCopy(dir);
  }
});

test("P9.7 verify with --target and no result file runs the script", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { body: "kept" } });
  try {
    writeBuildSpec(dir, [
      { id: "P1", title: "Build", cases: [{ id: "P1.1", checker: "build" }] },
      { id: "P2", title: "Board", cases: [{ id: "P2.1", checker: "verifier" }] },
    ]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /board");
    const bare = runCli(["verify"], dir);
    assert.equal(bare.code, 2);
    assert.match(bare.err, /usage: prodstead-spec verify/);
    const strict = runCli(["verify", "--strict"], dir);
    assert.equal(strict.code, 2);
    const cli = runCli(["verify", "--target", server.url], dir);
    assert.notEqual(cli.code, 2, cli.err + cli.out);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.equal(verdict(dir, "P2.1"), "proven");
    assert.equal(verdict(dir, "P1.1"), "not yet checked");
    assert.match(readFileSync(server.log, "utf8"), /GET \/board/);
    const probeOnly = runCli(["verify", "--probe", "http://127.0.0.1:9"], dir);
    assert.notEqual(probeOnly.code, 2, probeOnly.err + probeOnly.out);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("a script step with another host is an error and sends no request", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { body: "kept" } });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", "  - method: GET\n    url: http://example.test/board");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.out);
    assert.match(cli.err, /example\.test/);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.equal(readFileSync(server.log, "utf8"), "");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("a redirect to another host is not requested", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/go": { location: "http://example.test/nope" } });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /go");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.match(cli.out, /example\.test/);
    assert.equal(readFileSync(server.log, "utf8"), "GET /go\n");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

function writeStaleScript(dir: string, id: string): void {
  mkdirSync(path.join(dir, "spec", "verify"), { recursive: true });
  const hash = scriptHash({ ...CASE_TEXT, refuted_when: "an earlier observation" });
  writeFileSync(path.join(dir, "spec", "verify", `${id}.yaml`), [
    `case: ${id}`,
    `hash: ${hash}`,
    "kind: http",
    "steps:",
    "  - method: GET",
    "    path: /board",
    "assert:",
    `  contains: ${JSON.stringify(VALUE)}`,
    "",
  ].join("\n"));
}

test("P10.1 a stale script does not prove or refute P2.1", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { body: "kept" } });
  try {
    writeCases(dir, ["P2.1"]);
    writeStaleScript(dir, "P2.1");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.match(cli.out, /P2\.1/);
    assert.match(cli.out, /stale/);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("P10.2 a stale script sends no request for P2.1", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { body: "kept" } });
  try {
    writeCases(dir, ["P2.1"]);
    writeStaleScript(dir, "P2.1");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(readFileSync(server.log, "utf8"), "");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("check --scripts lists a stale script and a missing case is an error", () => {
  const dir = fresh();
  try {
    writeV2App(dir, [{
      id: "P1",
      cases: [{
        id: "P1.1",
        given: "given",
        do: "do the step",
        refuted_when: OBSERVATION,
        checked_by: "verifier",
      }],
    }]);
    writeStaleScript(dir, "P1.1");
    const listed = runCli(["check", "--scripts", dir], dir);
    assert.equal(listed.code, 0, listed.err);
    assert.match(listed.out, /P1\.1 script is stale/);
    writeFileSync(path.join(dir, "spec", "verify", "P9.9.yaml"), "case: P9.9\n");
    const missing = check(dir);
    assert.ok(missing.errors.some((error) => error.message.includes("P9.9") && error.message.includes("not in the spec")));
  } finally {
    removeCopy(dir);
  }
});

test("P15.1 verifier cases against a fixed server stay the same over 20 runs", async () => {
  const dir = fresh();
  const server = await serve(dir, {
    "/one": { body: "fixed one" },
    "/two": { body: "fixed two" },
  });
  try {
    writeBuildSpec(dir, [
      { id: "P1", title: "Build", cases: [{ id: "P1.1", checker: "build" }] },
      {
        id: "P2",
        title: "Board",
        cases: [
          { id: "P2.2", checker: "verifier" },
          { id: "P2.1", checker: "verifier" },
        ],
      },
      { id: "P3", title: "Probe", cases: [{ id: "P3.1", checker: "probe" }] },
    ]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /one");
    writeScript(dir, "P2.2", "  - method: GET\n    path: /two");
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "P1.1 from the build", status: "passed" }]));
    const seen: string[] = [];
    for (let n = 0; n < 20; n += 1) {
      writeFileSync(server.log, "");
      const cli = runCli(["verify", "--target", server.url, results], dir);
      assert.equal(cli.code, 0, cli.err);
      const file = JSON.parse(readFileSync(path.join(dir, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
      seen.push(JSON.stringify({ cases: file.cases, claims: file.claims }));
      assert.equal(readFileSync(server.log, "utf8"), "GET /one\nGET /two\n");
    }
    assert.equal(new Set(seen).size, 1);
    const rows = JSON.parse(seen[0] ?? "{}") as { cases: Array<{ id: string; verdict: string }> };
    assert.equal(rows.cases.find((row) => row.id === "P2.1")?.verdict, "proven");
    assert.equal(rows.cases.find((row) => row.id === "P2.2")?.verdict, "proven");
    assert.equal(rows.cases.find((row) => row.id === "P3.1")?.verdict, "not yet checked");
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("a step that times out leaves the case not yet checked", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { hang: true } });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /board\n    timeout_ms: 200");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.out);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.match(cli.err, new RegExp(server.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});

test("P9.8 a target where nothing listens fails verify and names the URL", async () => {
  const dir = fresh();
  const port = await closedPort();
  const url = `http://127.0.0.1:${port}`;
  try {
    writeCases(dir, ["P2.1", "P2.2"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /board");
    writeScript(dir, "P2.2", "  - method: GET\n    path: /other");
    const cli = runCli(["verify", "--target", url, resultsFile(dir)], dir);
    assert.equal(cli.code, 1, cli.out);
    assert.match(cli.err, new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(cli.err, /1 errors/);
    assert.equal(verdict(dir, "P2.1"), "not yet checked");
    assert.equal(verdict(dir, "P2.2"), "not yet checked");
  } finally {
    removeCopy(dir);
  }
});

test("an HTTP error status counts as reached", async () => {
  const dir = fresh();
  const server = await serve(dir, { "/board": { status: 500, body: "down" } });
  try {
    writeCases(dir, ["P2.1"]);
    writeScript(dir, "P2.1", "  - method: GET\n    path: /board");
    const cli = runCli(["verify", "--target", server.url, resultsFile(dir)], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.equal(verdict(dir, "P2.1"), "proven");
    assert.doesNotMatch(cli.err, /no answer/);
  } finally {
    await server.stop();
    removeCopy(dir);
  }
});
