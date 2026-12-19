import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { cases } from "../src/cases.js";
import { checkDocument } from "../src/check/document.js";
import { check } from "../src/check/run.js";
import { report } from "../src/report.js";
import { claimVerdict } from "../src/verdict.js";
import { verdictFile, verify } from "../src/verify.js";
import { runCli } from "./cli-run.js";
import { copyExample, edit, removeCopy, repoRoot } from "./mutate.js";
import { junit, writeBuildSpec } from "./spec-files.js";

const featuresText = `items:
  - id: P1
    title: First
    cases:
      - id: P1.1
        given: one
        do: post
        refuted_when: the row is missing
        checked_by: build
      - id: P1.2
        given: two
        do: post
        refuted_when: the row is missing
        checked_by: build
      - id: P1.3
        given: three
        do: post
        refuted_when: the row is missing
        checked_by: build
  - id: P2
    title: Second
    cases:
      - id: P2.1
        given: one
        do: read
        refuted_when: the row is missing
        checked_by: build
      - id: P2.2
        given: two
        do: read
        refuted_when: the row is missing
        checked_by: verifier
  - id: P3
    title: Third
    cases:
      - id: P3.1
        given: one
        do: time
        refuted_when: the row is missing
        threshold: at most 500 ms
        checked_by: build
      - id: P3.2
        given: two
        do: time
        refuted_when: the row is missing
        checked_by: probe
`;

test("P27.1 check returns an error that names the claim with an empty cases list", () => {
  const dir = copyExample();
  try {
    const from = `    cases:
      - id: P2.1
        given: A notice whose end date was yesterday
        do: A member opens /
        refuted_when: The board shows the notice
        checked_by: verifier
      - id: P2.2
        given: A notice whose end date was yesterday
        do: Read the notices table of the UAT database through the evidence probe
        refuted_when: The row for that notice is missing
        checked_by: probe`;
    edit(dir, "spec/features/notices.yaml", from, "    cases: []");
    const result = check(dir);
    assert.ok(result.errors.some((error) => error.message.includes("P2") && error.code !== ""));
  } finally {
    removeCopy(dir);
  }
});

test("P27.2 the check command and the check function report the same errors", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: features\ndone: true\n");
    edit(dir, "spec/idea.yaml", "problem: >", "topic: >");
    const result = check(dir);
    assert.equal(result.errors.length, 3);
    const cli = runCli(["check", dir], dir);
    const lines = cli.err.split("\n").filter((line) => line.startsWith("error: ")).map((line) => line.slice("error: ".length));
    assert.deepEqual(lines, result.errors.map((error) => error.message));
    assert.equal(cli.code, 1);
  } finally {
    removeCopy(dir);
  }
});

test("P27.3 cases returns 7 cases and each has a claim id and a hash", () => {
  const found = cases(featuresText);
  assert.equal(found.length, 7);
  for (const row of found) {
    assert.match(row.claim, /^P\d+$/);
    assert.match(row.id, /^P\d+\.\d+$/);
    assert.match(row.hash, /^[0-9a-f]{64}$/);
  }
  assert.deepEqual(cases(featuresText).map((row) => row.hash), found.map((row) => row.hash));
});

test("P27.4 check, cases, verify, claimVerdict and report write nothing", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-quiet-"));
  try {
    writeBuildSpec(dir, [{ id: "P1", title: "Quiet", cases: [{ id: "P1.1" }] }]);
    const file = path.join(dir, "results.xml");
    writeFileSync(file, junit([{ name: "P1.1 ok", status: "passed" }]));
    const chunks: string[] = [];
    const stdout = process.stdout.write;
    const stderr = process.stderr.write;
    process.stdout.write = ((chunk: string | Uint8Array) => {
      chunks.push(String(chunk));
      return true;
    }) as typeof process.stdout.write;
    process.stderr.write = ((chunk: string | Uint8Array) => {
      chunks.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      check(dir);
      checkDocument("features", "items: []\n");
      cases(featuresText);
      const result = verify({ dir, results: [file], commit: "quiet" });
      verdictFile(result);
      claimVerdict(result.verdict.cases.map((row) => row.verdict));
      report(result.verdict, "text");
      report(result.verdict, "markdown");
    } finally {
      process.stdout.write = stdout;
      process.stderr.write = stderr;
    }
    assert.equal(chunks.join(""), "");
  } finally {
    removeCopy(dir);
  }
});

test("P27.5 a strict TypeScript project imports the library", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-types-"));
  try {
    const target = path.join(repoRoot, "app/dist/src/index.js");
    let rel = path.relative(dir, target).replaceAll("\\", "/");
    if (!rel.startsWith(".")) rel = `./${rel}`;
    writeFileSync(path.join(dir, "package.json"), "{ \"type\": \"module\" }\n");
    writeFileSync(path.join(dir, "probe.ts"), `import { check, checkDocument, cases, verify, verdictFile, claimVerdict, report, applyChange } from ${JSON.stringify(rel)};
export const api = { check, checkDocument, cases, verify, verdictFile, claimVerdict, report, applyChange };
`);
    writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({
      compilerOptions: {
        strict: true,
        module: "Node16",
        moduleResolution: "Node16",
        target: "ES2022",
        noEmit: true,
        types: ["node"],
        typeRoots: [path.join(repoRoot, "app/node_modules/@types")],
      },
      files: ["probe.ts"],
    }));
    execFileSync(path.join(repoRoot, "app/node_modules/.bin/tsc"), ["-p", dir, "--pretty", "false"], {
      stdio: "pipe",
    });
  } finally {
    removeCopy(dir);
  }
});

test("the command exits 2 for arguments it does not know", () => {
  const dir = copyExample();
  try {
    assert.equal(runCli(["nope"], dir).code, 2);
    assert.match(runCli(["nope"], dir).err, /usage: prodstead-spec check/);
    assert.equal(runCli(["check"], dir).code, 2);
    assert.equal(runCli(["check", path.join(dir, "missing")], dir).code, 2);
    assert.equal(runCli(["verify"], dir).code, 2);
    assert.equal(runCli(["report", "--nope"], dir).code, 2);
    const bad = runCli(["check", dir], dir);
    assert.equal(bad.code, 0);
  } finally {
    removeCopy(dir);
  }
});

test("the package is named prodstead-spec and yaml is its only runtime dependency", () => {
  const pkg = JSON.parse(readFileSync(path.join(repoRoot, "app/package.json"), "utf8")) as {
    name: string;
    engines: { node: string };
    dependencies: Record<string, string>;
    optionalDependencies?: Record<string, string>;
    bin: Record<string, string>;
  };
  assert.equal(pkg.name, "prodstead-spec");
  assert.equal(pkg.bin["prodstead-spec"], "./dist/src/cli.js");
  assert.equal(pkg.engines.node, ">=22");
  assert.deepEqual(Object.keys(pkg.dependencies), ["yaml"]);
  assert.deepEqual(pkg.optionalDependencies, { "playwright-core": "1.66.1" });
});

