import assert from "node:assert/strict";
import { applyChange } from "../src/change/apply.js";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { copyExample, removeCopy, writeRel } from "./mutate.js";
import { junit } from "./spec-files.js";
import { writeV2App } from "./v2-spec.js";

function fiveClaims() {
  return [1, 2, 3, 4, 5].map((n) => ({
    id: `P${n}`,
    proposition: `The sample page shows word ${n}.`,
    cases: [{ id: `P${n}.1`, refuted_when: `The page hides word ${n}` }],
  }));
}

function claimBody(id: string, proposition: string, cases: string): string {
  return [
    "    claim:",
    `      id: ${id}`,
    "      action: change",
    `      title: Sample claim ${id}`,
    `      proposition: ${proposition}`,
    "      reason: A sample has to be replaced.",
    "      cases:",
    cases,
  ].join("\n");
}

function oneCase(id: string, refuted: string): string {
  return [
    `        - id: ${id}`,
    "          given: The sample page",
    "          do: Open the sample page",
    `          refuted_when: ${refuted}`,
    "          checked_by: build",
  ].join("\n");
}

function writeChange(dir: string, id: string, claims: string): void {
  writeRel(dir, `spec/changes/${id}/change.yaml`, `id: ${id}\nsentence: Change ${id}\nstatus: draft\n`);
  writeRel(dir, `spec/changes/${id}/claims.yaml`, claims);
}

test("P17.1 check lays a changed proposition for P2 over five live claims", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-change-"));
  try {
    writeV2App(dir, fiveClaims());
    const before = readFileSync(path.join(dir, "spec/features/app.yaml"), "utf8");
    writeChange(dir, "edit-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n"));
    const cli = runCli(["check", dir, "--change", "edit-p2"], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.equal(readFileSync(path.join(dir, "spec/features/app.yaml"), "utf8"), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P17.2 a change to claim P2 is change.yaml plus one claims file", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-change-"));
  try {
    writeV2App(dir, fiveClaims());
    writeChange(dir, "edit-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n"));
    const cli = runCli(["check", dir, "--change", "edit-p2"], dir);
    assert.equal(cli.code, 0, cli.err);
    const names = readdirSync(path.join(dir, "spec/changes/edit-p2")).filter((name) => name !== ".DS_Store");
    const beside = names.filter((name) => name !== "change.yaml");
    assert.equal(beside.length <= 1, true, names.join(", "));
    assert.deepEqual(beside, ["claims.yaml"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P17.3 check refuses a changed claim whose cases list is empty", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-change-"));
  try {
    writeV2App(dir, fiveClaims());
    writeChange(dir, "empty-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", ""),
      "",
    ].join("\n").replace("      cases:\n", "      cases: []\n"));
    const cli = runCli(["check", dir, "--change", "empty-p2"], dir);
    assert.notEqual(cli.code, 0);
    assert.match(cli.err, /P2/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function claimBlock(text: string, id: string): string {
  const lines = text.split("\n");
  const starts: Array<{ index: number; id: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^\s*- id: (P\d+)\s*$/.exec(lines[i] ?? "");
    if (match?.[1] !== undefined) starts.push({ index: i, id: match[1] });
  }
  const pos = starts.findIndex((row) => row.id === id);
  if (pos < 0) return "";
  const end = starts[pos + 1]?.index ?? lines.length;
  return lines.slice(starts[pos]?.index ?? 0, end).join("\n");
}

function snapshotAll(spec: string): Map<string, string> {
  const out = new Map<string, string>();
  const visit = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      if (name === ".DS_Store") continue;
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) visit(full);
      else out.set(path.relative(spec, full), readFileSync(full, "utf8"));
    }
  };
  visit(spec);
  return out;
}

function snapshotSpec(spec: string): Map<string, string> {
  const out = new Map<string, string>();
  const visit = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      if (name === ".DS_Store") continue;
      const full = path.join(dir, name);
      const rel = path.relative(spec, full);
      if (rel === "changes" || rel.startsWith(`changes${path.sep}`)) continue;
      if (statSync(full).isDirectory()) visit(full);
      else out.set(rel, readFileSync(full, "utf8"));
    }
  };
  visit(spec);
  return out;
}

test("P18.1 change apply writes the new proposition and leaves the other claims", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  try {
    writeV2App(dir, fiveClaims());
    const file = path.join(dir, "spec/features/app.yaml");
    const before = readFileSync(file, "utf8");
    writeChange(dir, "edit-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n"));
    const cli = runCli(["change", "apply", "edit-p2", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    const after = readFileSync(file, "utf8");
    assert.match(claimBlock(after, "P2"), /The sample page shows the new word/);
    for (const id of ["P1", "P3", "P4", "P5"]) {
      assert.equal(claimBlock(after, id), claimBlock(before, id), id);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P18.2 the archive holds the proposition P2 had before apply", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  try {
    writeV2App(dir, fiveClaims());
    writeChange(dir, "edit-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n"));
    const cli = runCli(["change", "apply", "edit-p2", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    const archived = readFileSync(path.join(dir, "spec/archive/v001/features/app.yaml"), "utf8");
    assert.match(archived, /The sample page shows word 2\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P18.3 a failed apply leaves every live file unchanged", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  try {
    writeV2App(dir, fiveClaims());
    writeChange(dir, "empty-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", ""),
      "",
    ].join("\n").replace("      cases:\n", "      cases: []\n"));
    const before = snapshotSpec(path.join(dir, "spec"));
    const cli = runCli(["change", "apply", "empty-p2", dir], dir);
    assert.notEqual(cli.code, 0);
    const after = snapshotSpec(path.join(dir, "spec"));
    assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort());
    for (const [rel, text] of before) assert.equal(after.get(rel), text, rel);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P18.4 change apply refuses a change that is already applied", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  try {
    writeV2App(dir, fiveClaims());
    writeChange(dir, "edit-p2", [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n"));
    const first = runCli(["change", "apply", "edit-p2", dir], dir);
    assert.equal(first.code, 0, first.err);
    const second = runCli(["change", "apply", "edit-p2", dir], dir);
    assert.notEqual(second.code, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function removeP3(dir: string): void {
  writeChange(dir, "drop-p3", [
    "items:",
    "  - id: P3",
    "    action: remove",
    "    group: app",
    "",
  ].join("\n"));
}

test("P19.1 check passes after an applied change removes P3", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-retire-"));
  try {
    writeV2App(dir, fiveClaims());
    removeP3(dir);
    const applied = runCli(["change", "apply", "drop-p3", dir], dir);
    assert.equal(applied.code, 0, applied.err);
    const live = readFileSync(path.join(dir, "spec/features/app.yaml"), "utf8");
    assert.equal(/^\s*- id: P3\s*$/m.test(live), false);
    const index = readFileSync(path.join(dir, "spec/features/index.yaml"), "utf8");
    assert.match(index, /retired:[\s\S]*P3/);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P19.2 check refuses a new claim that reuses retired id P3", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-retire-"));
  try {
    writeV2App(dir, fiveClaims());
    removeP3(dir);
    const applied = runCli(["change", "apply", "drop-p3", dir], dir);
    assert.equal(applied.code, 0, applied.err);
    writeChange(dir, "reuse-p3", [
      "items:",
      "  - id: P3",
      "    action: add",
      "    group: app",
      claimBody("P3", "The sample page shows word 3 again.", oneCase("P3.1", "The page hides word 3")).replace("      action: change", "      action: add"),
      "",
    ].join("\n"));
    const cli = runCli(["check", dir, "--change", "reuse-p3"], dir);
    assert.notEqual(cli.code, 0);
    assert.match(cli.err, /P3/);
    assert.match(cli.err, /retired/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P19.3 verify rejects a test that names case P3.1 of a retired claim", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-retire-"));
  try {
    writeV2App(dir, fiveClaims());
    removeP3(dir);
    const applied = runCli(["change", "apply", "drop-p3", dir], dir);
    assert.equal(applied.code, 0, applied.err);
    const results = path.join(dir, "results.xml");
    writeFileSync(results, junit([{ name: "P3.1 still named", status: "passed" }]));
    const cli = runCli(["verify", results], dir);
    assert.notEqual(cli.code, 0);
    assert.match(cli.err, /P3\.1/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P27.10 applyChange writes no file and returns the text change apply writes", () => {
  const left = mkdtempSync(path.join(tmpdir(), "prodstead-spec-fn-"));
  const right = mkdtempSync(path.join(tmpdir(), "prodstead-spec-fn-"));
  try {
    const claims = [
      "items:",
      "  - id: P2",
      "    action: change",
      "    group: app",
      claimBody("P2", "The sample page shows the new word.", oneCase("P2.1", "The page hides word 2")),
      "",
    ].join("\n");
    writeV2App(left, fiveClaims());
    writeV2App(right, fiveClaims());
    writeChange(left, "edit-p2", claims);
    writeChange(right, "edit-p2", claims);
    const before = snapshotAll(path.join(right, "spec"));
    const called = applyChange(right, "edit-p2");
    assert.deepEqual(called.errors, []);
    assert.equal(called.archive, "v001");
    assert.deepEqual(snapshotAll(path.join(right, "spec")), before);
    const cli = runCli(["change", "apply", "edit-p2", left], left);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /applied edit-p2 v001/);
    const after = snapshotAll(path.join(left, "spec"));
    const changed = [...after.entries()].filter(([rel, text]) => before.get(rel) !== text);
    assert.ok(changed.length > 0);
    for (const [rel, text] of changed) {
      const row = called.files.find((file) => file.path === rel.split(path.sep).join("/"));
      assert.ok(row, rel);
      assert.equal(row.text, text);
    }
    for (const row of called.files) {
      assert.equal(after.get(row.path.split("/").join(path.sep)), row.text, row.path);
    }
    for (const rel of before.keys()) assert.equal(after.has(rel), true, rel);
  } finally {
    rmSync(left, { recursive: true, force: true });
    rmSync(right, { recursive: true, force: true });
  }
});

test("a version 1 change that replaces a feature file is still read", () => {
  const dir = copyExample();
  try {
    const live = readFileSync(path.join(dir, "spec/features/notices.yaml"), "utf8");
    writeRel(dir, "spec/changes/v1/change.yaml", "id: v1\nsentence: Replace notices\nstatus: draft\n");
    writeRel(dir, "spec/changes/v1/features/notices.yaml", live.replace("render: checklist", "render: table"));
    const cli = runCli(["check", dir, "--change", "v1"], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /render/);
  } finally {
    removeCopy(dir);
  }
});
