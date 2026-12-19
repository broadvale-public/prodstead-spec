import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { copyExample, removeCopy, writeRel } from "./mutate.js";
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
