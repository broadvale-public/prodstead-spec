import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { readSpec } from "../src/cases.js";
import { scriptHash } from "../src/scripts/hash.js";
import type { VerdictFile } from "../src/types.js";
import { verify } from "../src/verify.js";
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

const BOARD = `
const http = require("node:http");
const fs = require("node:fs");
const { workerData, parentPort } = require("node:worker_threads");
const notices = [];
const server = http.createServer((req, res) => {
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    const body = Buffer.concat(chunks).toString("utf8");
    const url = (req.url || "/").split("?")[0];
    if (req.method === "POST" && url === "/notices") {
      const notice = JSON.parse(body);
      notices.push(notice);
      fs.appendFileSync(workerData.log, body + "\\n");
      res.statusCode = 201;
      res.end("saved");
      return;
    }
    if (req.method === "GET" && url === "/") {
      const shown = notices.filter((notice) => notice.end >= workerData.day);
      res.statusCode = 200;
      res.end(["Notices", ...shown.map((notice) => notice.title)].join("\\n"));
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

test("P33.5 verify --today posts {{today-1d}} and the server date decides the verdict", async () => {
  const DAY = "2020-06-15";
  const YESTERDAY = "2020-06-14";
  const EARLIER = "2020-06-13";
  const LATER = "2020-07-15";
  const text = {
    given: "The sample page",
    do: "Open the sample page",
    refuted_when: "The ended notice stays on the board",
    checked_by: "verifier",
  };
  const body = '{"title":"ended {{run_id}}","end":"{{today-1d}}","start":"{{today}}","later":"{{today+30d}}","zero":"{{today-0d}}"}';
  const exampleDir = path.join(EXAMPLE, "spec", "verify");
  for (const name of ["P1.1.yaml", "P2.1.yaml", "P3.1.yaml", "P4.1.yaml"]) {
    const source = readFileSync(path.join(exampleDir, name), "utf8");
    assert.equal(source.includes("1999-12-31"), false, name);
    assert.equal(source.includes("2099-01-01"), false, name);
  }
  assert.match(readFileSync(path.join(exampleDir, "P2.1.yaml"), "utf8"), /\{\{today-1d\}\}/);
  assert.match(readFileSync(path.join(exampleDir, "P1.1.yaml"), "utf8"), /\{\{today\+30d\}\}/);
  assert.match(readFileSync(path.join(exampleDir, "P4.1.yaml"), "utf8"), /\{\{today\+30d\}\}/);
  const skill = readFileSync(path.join(repoRoot, "skills/write-script/SKILL.md"), "utf8");
  assert.equal(skill.includes("1999-12-31"), false);
  assert.equal(skill.includes("2099-01-01"), false);
  assert.match(skill, /--today YYYY-MM-DD/);

  const require = createRequire(fileURLToPath(import.meta.url));
  const Ajv = require("ajv").default ?? require("ajv");
  const ajv = new Ajv({ allErrors: true, strict: false });
  const schema = JSON.parse(readFileSync(path.join(repoRoot, "app/schemas/script.schema.json"), "utf8")) as { $id?: string };
  delete schema.$id;
  const validate = ajv.compile(schema) as ((doc: unknown) => boolean) & { errors?: unknown[] };
  const step = {
    method: "POST",
    path: "/notices",
    headers: { "content-type": "application/json" },
    body: '{"end":"{{today-1d}}","start":"{{today}}","later":"{{today+30d}}"}',
    text: "Open {{today}}",
    into: "When {{today+1d}}",
  };
  const good = {
    case: "P2.1",
    hash: "a".repeat(64),
    kind: "http",
    steps: [step],
    assert: { contains: "ended {{today-1d}}" },
  };
  assert.equal(validate(good), true, ajv.errorsText(validate.errors));
  assert.equal(validate({ ...good, steps: [{ ...step, body: '{"end":"{{today-1}}"}' }] }), false);
  assert.equal(validate({ ...good, assert: { json: { path: "end", equals: "{{today-1}}" } } }), false);
  assert.equal(validate({ ...good, assert: { json: { path: "end", equals: "{{today-1d}}" } } }), true, ajv.errorsText(validate.errors));
  assert.equal(validate({ ...good, assert: { json: { path: "count", equals: 1 } } }), true, ajv.errorsText(validate.errors));

  const dir = fresh();
  const log = path.join(dir, "board.log");
  writeFileSync(log, "");
  writeV2App(dir, [{
    id: "P2",
    cases: [
      { id: "P2.1", ...text },
      { id: "P2.2", ...text },
    ],
  }]);
  const folder = path.join(dir, "spec", "verify");
  mkdirSync(folder, { recursive: true });
  for (const id of ["P2.1", "P2.2"]) {
    writeFileSync(path.join(folder, `${id}.yaml`), [
      `case: ${id}`,
      `hash: "${scriptHash(text)}"`,
      "kind: http",
      "steps:",
      "  - method: POST",
      "    path: /notices",
      "    headers:",
      "      content-type: application/json",
      `    body: '${body}'`,
      "  - method: GET",
      "    path: /",
      "assert:",
      "  contains: \"ended {{run_id}}\"",
      "",
    ].join("\n"));
  }
  const file = results(dir);
  const onDate = await listen(BOARD, { log, day: DAY });
  try {
    const lib = verify({ dir, results: [file], target: onDate.url, today: DAY });
    assert.equal(lib.exitStatus, 0, [...lib.problems, ...lib.notes].join("\n"));
    assert.equal(lib.verdict.today, DAY);
    assert.equal(lib.verdict.cases.find((row) => row.id === "P2.1")?.verdict, "proven");
    assert.equal(lib.verdict.cases.find((row) => row.id === "P2.2")?.verdict, "proven");
    const posted = readFileSync(log, "utf8").split("\n").filter((line) => line !== "").map((line) => JSON.parse(line) as {
      title: string;
      end: string;
      start: string;
      later: string;
      zero: string;
    });
    assert.equal(posted.length, 2);
    for (const row of posted) {
      assert.equal(row.end, YESTERDAY);
      assert.equal(row.start, DAY);
      assert.equal(row.later, LATER);
      assert.equal(row.zero, DAY);
      assert.match(row.title, /^ended [0-9a-f]+$/);
    }
    assert.equal(posted[0]?.title, posted[1]?.title);
  } finally {
    await onDate.stop();
    removeCopy(dir);
  }

  const second = fresh();
  const secondLog = path.join(second, "board.log");
  writeFileSync(secondLog, "");
  writeV2App(second, [{
    id: "P2",
    cases: [
      { id: "P2.1", ...text },
      { id: "P2.2", ...text },
    ],
  }]);
  const secondFolder = path.join(second, "spec", "verify");
  mkdirSync(secondFolder, { recursive: true });
  for (const id of ["P2.1", "P2.2"]) {
    writeFileSync(path.join(secondFolder, `${id}.yaml`), [
      `case: ${id}`,
      `hash: "${scriptHash(text)}"`,
      "kind: http",
      "steps:",
      "  - method: POST",
      "    path: /notices",
      "    headers:",
      "      content-type: application/json",
      `    body: '${body}'`,
      "  - method: GET",
      "    path: /",
      "assert:",
      "  contains: \"ended {{run_id}}\"",
      "",
    ].join("\n"));
  }
  const secondFile = results(second);
  const earlier = await listen(BOARD, { log: secondLog, day: EARLIER });
  try {
    const cli = runCli(["verify", "--target", earlier.url, "--today", DAY, secondFile], second);
    assert.equal(cli.code, 1, cli.err + cli.out);
    const saved = JSON.parse(readFileSync(path.join(second, ".prodstead", "verdicts.json"), "utf8")) as VerdictFile;
    assert.equal(saved.today, DAY);
    assert.equal(saved.cases.find((row) => row.id === "P2.1")?.verdict, "refuted");
    assert.equal(saved.cases.find((row) => row.id === "P2.2")?.verdict, "refuted");
    const posted = readFileSync(secondLog, "utf8").split("\n").filter((line) => line !== "").map((line) => JSON.parse(line) as { end: string });
    assert.equal(posted.length, 2);
    assert.equal(posted[0]?.end, YESTERDAY);
    assert.equal(posted[1]?.end, YESTERDAY);
    const badDate = runCli(["verify", "--target", earlier.url, "--today", "2020-02-31", secondFile], second);
    assert.equal(badDate.code, 1);
    assert.match(badDate.err, /today is not a YYYY-MM-DD date/);
    const missing = runCli(["verify", "--today", "--target", earlier.url, secondFile], second);
    assert.equal(missing.code, 2);
    assert.match(missing.err, /usage: prodstead-spec verify/);
  } finally {
    await earlier.stop();
    removeCopy(second);
  }

  const broken = fresh();
  try {
    writeV2App(broken, [
      { id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows 0 rows", checked_by: "build" }] },
      { id: "P2", cases: [{ id: "P2.1", ...text }] },
    ]);
    const brokenFolder = path.join(broken, "spec", "verify");
    mkdirSync(brokenFolder, { recursive: true });
    writeFileSync(path.join(brokenFolder, "P2.1.yaml"), [
      "case: P2.1",
      `hash: "${scriptHash(text)}"`,
      "kind: http",
      "steps:",
      "  - method: POST",
      "    path: /notices",
      "    body: '{\"end\":\"{{today-1}}\"}'",
      "assert:",
      "  contains: \"ended\"",
      "",
    ].join("\n"));
    const noted = runCli(["check", "--scripts", broken], broken);
    assert.equal(noted.code, 0, noted.err + noted.out);
    assert.match(noted.out, /date value \{\{today-1\}\} is not \{\{today\}\}, \{\{today-Nd\}\} or \{\{today\+Nd\}\}/);
    const quiet = runCli(["check", broken], broken);
    assert.equal(quiet.code, 0, quiet.err + quiet.out);
    assert.doesNotMatch(quiet.out + quiet.err, /today-1/);
    const replay = runCli(["verify", "--target", "http://127.0.0.1:9", "--today", DAY], broken);
    assert.equal(replay.code, 1);
    assert.match(replay.err, /date value \{\{today-1\}\}/);
    assert.equal(verdictOf(broken), "not yet checked");
  } finally {
    removeCopy(broken);
  }
});
