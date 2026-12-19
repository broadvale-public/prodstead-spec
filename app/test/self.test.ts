import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { checkMessages } from "../src/messages.js";
import { caseIdsIn } from "../src/cases.js";
import { runCli } from "./cli-run.js";
import { copyExample, removeCopy, repoRoot } from "./mutate.js";
import { junit } from "./spec-files.js";

test("P24.1 check on the top of this repo exits 0", () => {
  const cli = runCli(["check", repoRoot], repoRoot);
  assert.equal(cli.code, 0, cli.err);
  assert.match(cli.out, /ok /);
});

test("P24.2 strict verify on this repo exits 0", () => {
  const titles: string[] = [];
  for (const name of readdirSync(path.join(repoRoot, "app/test"))) {
    if (!name.endsWith(".ts")) continue;
    const text = readFileSync(path.join(repoRoot, "app/test", name), "utf8");
    for (const match of text.matchAll(/test\(\s*"((?:\\.|[^"\\])*)"/g)) {
      titles.push(match[1] ?? "");
    }
  }
  const resultsDir = path.join(repoRoot, "app/test-results");
  mkdirSync(resultsDir, { recursive: true });
  const file = path.join(resultsDir, "self-junit.xml");
  writeFileSync(file, junit(titles.map((name) => ({ name, status: "passed" as const }))));
  const cli = runCli(["verify", "--strict", file], repoRoot);
  assert.equal(cli.code, 0, cli.err);
  const ids = new Set(titles.flatMap((title) => caseIdsIn(title)));
  for (const id of ["P1.1", "P7.5", "P8.1", "P14.6", "P27.5"]) assert.equal(ids.has(id), true);
});

test("P25.1 every check message appears in a passed test", () => {
  const destDir = path.join(repoRoot, "app/test-results");
  mkdirSync(destDir, { recursive: true });
  const dest = path.join(destDir, "messages-junit.xml");
  const file = path.join(repoRoot, "app/dist/test/check-messages.test.js");
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  execFileSync(process.execPath, ["--test", "--test-reporter=junit", "--test-reporter-destination", dest, file], {
    cwd: path.join(repoRoot, "app"),
    stdio: "pipe",
    env,
  });
  const xml = readFileSync(dest, "utf8");
  const missing = Object.values(checkMessages).filter((message) => !xml.includes(message));
  assert.deepEqual(missing, []);
});

test("P25.2 check on the notice-board example and the existing-app example exits 0", () => {
  for (const example of [
    path.join(repoRoot, "skills/write-spec/example/notice-board"),
    path.join(repoRoot, "skills/spec-from-app/example/existing-app"),
  ]) {
    const cli = runCli(["check", example], repoRoot);
    assert.equal(cli.code, 0, `${example}\n${cli.err}`);
    assert.match(cli.out, /ok /);
  }
});

function networkOff(dir: string): string {
  const file = path.join(dir, "network-off.mjs");
  writeFileSync(file, `import net from "node:net";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
const fail = () => { throw new Error("network is off"); };
http.request = fail;
http.get = fail;
https.request = fail;
https.get = fail;
net.createConnection = fail;
net.connect = fail;
dns.lookup = fail;
dns.promises.lookup = async () => { throw new Error("network is off"); };
globalThis.fetch = fail;
`);
  return file;
}

function runOff(args: string[], cwd: string, preload: string): { code: number; out: string; err: string } {
  const cli = path.join(repoRoot, "app/dist/src/cli.js");
  try {
    const out = execFileSync(process.execPath, ["--import", preload, cli, ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, out, err: "" };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string; stderr?: string };
    return { code: failed.status ?? 1, out: failed.stdout ?? "", err: failed.stderr ?? "" };
  }
}

const OFFLINE_CHANGE = [
  "items:",
  "  - id: P1",
  "    action: change",
  "    group: notices",
  "    claim:",
  "      id: P1",
  "      action: change",
  "      title: A posted notice reaches every member",
  "      proposition: When an admin posts a notice with a title, a body and an end date, every signed-in member sees it on the board at / until that date.",
  "      reason: The board replaces the chat group only if a member finds every current notice in one place.",
  "      cases:",
  "        - id: P1.1",
  "          given: An admin signed in, and a member signed in on another browser",
  '          do: The admin posts a notice titled "Office closed Friday" with an end date 7 days ahead, then the member opens /',
  '          refuted_when: The member board does not show "Office closed Friday"',
  "          checked_by: verifier",
  "        - id: P1.2",
  "          given: An admin signed in on the post form",
  "          do: Submit a notice with a title and a body but no end date",
  "          refuted_when: The notice is saved",
  "          checked_by: verifier",
  "",
].join("\n");

function writeOfflineChange(dir: string): void {
  const folder = path.join(dir, "spec/changes/offline");
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "change.yaml"), "id: offline\nsentence: Change the notice proposition\nstatus: draft\n");
  writeFileSync(path.join(folder, "claims.yaml"), OFFLINE_CHANGE);
}

test("P26.1 check, verify, report, change apply and init exit 0 with the network off", () => {
  const dir = copyExample();
  try {
    const preload = networkOff(dir);
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "no case id here", status: "passed" }]));
    writeOfflineChange(dir);
    const checkRun = runOff(["check", dir], dir, preload);
    assert.equal(checkRun.code, 0, checkRun.err);
    const verifyRun = runOff(["verify", results], dir, preload);
    assert.equal(verifyRun.code, 0, verifyRun.err);
    const reportRun = runOff(["report"], dir, preload);
    assert.equal(reportRun.code, 0, reportRun.err);
    assert.match(reportRun.out, /^P1\t/m);
    const applyRun = runOff(["change", "apply", "offline", dir], dir, preload);
    assert.equal(applyRun.code, 0, applyRun.err);
    const empty = mkdtempSync(path.join(tmpdir(), "prodstead-spec-init-off-"));
    try {
      const initRun = runOff(["init", empty], empty, preload);
      assert.equal(initRun.code, 0, initRun.err);
    } finally {
      removeCopy(empty);
    }
  } finally {
    removeCopy(dir);
  }
});

test("P26.2 init, check, verify, report and change apply make no outbound request", async () => {
  const hits: string[] = [];
  const server = createServer((socket) => {
    hits.push("hit");
    socket.destroy();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  const proxy = `http://127.0.0.1:${address.port}`;
  const dir = copyExample();
  try {
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "no case id here", status: "passed" }]));
    writeOfflineChange(dir);
    const env = {
      ...process.env,
      http_proxy: proxy,
      https_proxy: proxy,
      HTTP_PROXY: proxy,
      HTTPS_PROXY: proxy,
      ALL_PROXY: proxy,
      all_proxy: proxy,
      NODE_USE_ENV_PROXY: "1",
    };
    const cli = path.join(repoRoot, "app/dist/src/cli.js");
    for (const args of [["check", dir], ["verify", results], ["report"], ["change", "apply", "offline", dir]]) {
      execFileSync(process.execPath, [cli, ...args], { cwd: dir, env, stdio: "pipe" });
    }
    const empty = mkdtempSync(path.join(tmpdir(), "prodstead-spec-init-proxy-"));
    try {
      execFileSync(process.execPath, [cli, "init", empty], { cwd: empty, env, stdio: "pipe" });
    } finally {
      removeCopy(empty);
    }
    assert.deepEqual(hits, []);
  } finally {
    server.close();
    removeCopy(dir);
  }
});
