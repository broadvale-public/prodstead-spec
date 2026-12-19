import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkDocument } from "../src/check/document.js";
import { builtInBetSources, builtInCheckedBy, builtInVagueWords } from "../src/check/lists.js";
import { check } from "../src/check/run.js";
import { readYaml } from "../src/load.js";
import { checkCodes } from "../src/messages.js";
import { asArray, embed, isMap } from "../src/util.js";
import { removeCopy, repoRoot } from "./mutate.js";

const emptyCases = `kind: features
group: alone
title: Alone
render: checklist
stores_done: false
items:
  - id: P2
    action: add
    title: No cases
    proposition: A claim with nothing that can refute it
    reason: A statement with no case cannot be tested
    cases: []
`;

const vagueCase = `kind: features
group: alone
title: Alone
render: checklist
stores_done: false
items:
  - id: P1
    action: add
    title: Speed
    proposition: The page returns
    reason: A member is waiting
    cases:
      - id: P1.1
        given: A page
        do: Open it
        refuted_when: The page is slow
        checked_by: build
`;

const killIf = `kind: idea
problem: Notices get lost in chat
who:
  - id: member
    who: A member
    needs: To read current notices
outcome: Members open the board
how_a_claim_is_written: A claim has cases
constraints:
  - Two roles
non_goals:
  - Chat
unknowns:
  - id: pinning
    question: Pin one notice?
next: features
bets:
  - id: B1
    bet: Members open the board
    features: [notices]
    metric: The share of members who open the board
    source: analytics
    kill_if: too few people use it
    review_by: "2027-06-30"
`;

const threeErrors = `kind: features
group: broken
title: Broken
render: checklist
stores_done: false
items:
  - id: P1
    action: add
    title: No cases
    proposition: A claim
    reason: A reason
    cases: []
  - id: P2
    action: add
    title: Missing field
    proposition: A claim
    reason: A reason
    cases:
      - id: P2.1
        given: A page
        do: Open it
        refuted_when:
        checked_by: build
  - id: P3
    action: add
    title: Vague
    proposition: A claim
    reason: A reason
    cases:
      - id: P3.1
        given: A page
        do: Open it
        refuted_when: The page is slow
        checked_by: build
`;

test("P28.1 checkDocument reports claim P2 with a code and reads no file", () => {
  const root = mkdtempSync(path.join(tmpdir(), "prodstead-spec-doc-"));
  try {
    const runner = path.join(root, "run.mjs");
    const preload = path.join(root, "preload.mjs");
    const modulePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/check/document.js");
    writeFileSync(preload, `import fs from "node:fs";
globalThis.__arm = false;
const wrap = (orig, label) => function(...args) {
  if (globalThis.__arm) throw new Error(label + " " + args[0]);
  return orig.apply(this, args);
};
for (const name of ["readFileSync", "readFile", "openSync", "readdirSync", "existsSync"]) {
  fs[name] = wrap(fs[name], "read a file");
}
fs.promises.readFile = wrap(fs.promises.readFile, "read a file");
`);
    writeFileSync(runner, `const { checkDocument } = await import(${JSON.stringify(modulePath)});
globalThis.__arm = true;
const errors = checkDocument("features", ${JSON.stringify(emptyCases)});
const hit = errors.some((error) => String(error.message).includes("P2") && error.code);
if (!hit) {
  console.error(JSON.stringify(errors));
  process.exit(1);
}
process.stdout.write("ok\\n");
`);
    const out = execFileSync(process.execPath, ["--import", preload, runner], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.equal(out.trim(), "ok");
  } finally {
    removeCopy(root);
  }
});

test("P28.2 checkDocument reports the vague word code with no names file", () => {
  const errors = checkDocument("features", vagueCase);
  assert.ok(errors.some((error) => error.code === checkCodes.caseVague));
  assert.equal(checkCodes.caseVague, "vague_word");
});

test("P28.3 checkDocument reports the kill_if code when the bet has no number", () => {
  const errors = checkDocument("idea", killIf);
  assert.ok(errors.some((error) => error.code === checkCodes.betKillNoNumber));
  assert.equal(checkCodes.betKillNoNumber, "kill_if_no_number");
});

test("P28.4 checkDocument accepts the notice-board notices group", () => {
  const text = readFileSync(path.join(repoRoot, "skills/write-spec/example/notice-board/spec/features/notices.yaml"), "utf8");
  assert.deepEqual(checkDocument("features", text), []);
});

test("P28.5 checkDocument error codes are codes check returns for that file", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-doc-"));
  try {
    const features = path.join(dir, "spec", "features");
    mkdirSync(features, { recursive: true });
    writeFileSync(path.join(features, "broken.yaml"), threeErrors);
    writeFileSync(path.join(features, "index.yaml"), [
      "checklist:",
      "  stores_done: false",
      "order:",
      "  - id: broken",
      "    file: broken.yaml",
      "    items: 3",
      "",
    ].join("\n"));
    const names = readFileSync(path.join(repoRoot, "skills/write-spec/example/notice-board/spec/features/names.yaml"));
    writeFileSync(path.join(features, "names.yaml"), names);
    writeFileSync(path.join(features, "plan.yaml"), "kind: plan\n");
    const alone = checkDocument("features", threeErrors);
    const codes = new Set(alone.map((error) => error.code));
    assert.equal(codes.size, 3);
    const result = check(dir);
    const forFile = result.errors.filter((error) => error.file === "broken.yaml" || error.message.includes("broken.yaml"));
    const found = new Set(forFile.map((error) => error.code));
    for (const code of codes) assert.equal(found.has(code), true, `${code} missing from ${[...found].join(", ")}`);
  } finally {
    removeCopy(dir);
  }
});

test("built-in house lists match names.cases and names.bets in the notice-board example", () => {
  const doc = readYaml(path.join(repoRoot, "skills/write-spec/example/notice-board/spec/features/names.yaml"));
  assert.ok(isMap(doc) && isMap(doc.names));
  const names = doc.names;
  assert.ok(isMap(names.cases) && isMap(names.bets));
  assert.deepEqual(builtInCheckedBy, asArray(names.cases.checked_by).map((item) => embed(item)));
  assert.deepEqual(builtInVagueWords, asArray(names.cases.vague_words).map((item) => embed(item)));
  assert.deepEqual(builtInBetSources, asArray(names.bets.sources).map((item) => embed(item)));
});
