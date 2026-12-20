import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "./cli-run.js";
import { copyExample, edit, removeCopy, repoRoot } from "./mutate.js";
import { writeV2App } from "./v2-spec.js";

function tempApp(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-v2-"));
}

test("P5.1 format prodstead-spec/99 fails check and names 99", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/99\n");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /99/);
    assert.match(cli.err, /prodstead-spec\/99/);
  } finally {
    removeCopy(dir);
  }
});

test("P5.2 the notice-board example at commit 6587d74 passes check", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-6587d74-"));
  try {
    const archive = execFileSync("git", ["archive", "6587d74", "skills/write-spec/example/notice-board"], {
      cwd: repoRoot,
    });
    execFileSync("tar", ["-x", "-C", dir], { input: archive });
    const example = path.join(dir, "skills/write-spec/example/notice-board");
    const cli = runCli(["check", example], example);
    assert.equal(cli.code, 0, cli.err);
    assert.match(cli.out, /ok /);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P4.1 a version 2 spec with no Prodstead fields and no house lists passes", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P4.2 the word slow fails when names.yaml has no names.cases", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page is slow" }] }]);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /P1\.1/);
    assert.match(cli.err, /slow/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P4.3 an added vague word snappy is refused", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page is not snappy" }] }], {
      vagueWords: ["snappy"],
    });
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 1);
    assert.match(cli.err, /snappy/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("version 2 ignores render, stores_done and show, and does not ask for plan.yaml", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }], {
      prodsteadFields: true,
    });
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const BAD_RUNTIME = [
  "format: prodstead-app/1",
  "app:",
  "  id: sample",
  "cloud: cloudflare",
  "units:",
  "  - id: web",
  "    kind: worker",
  "    path: app/web",
  "data: []",
  "secrets:",
  "  - sk-live-secret",
  "",
].join("\n");

test("P6.1 check with no add-on does not read runtime.yaml and does not say runtime", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.doesNotMatch(cli.out + cli.err, /runtime/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P6.2 a bad runtime.yaml does not fail check when no add-on is set", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
    writeFileSync(path.join(dir, "runtime.yaml"), BAD_RUNTIME);
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P6.3 the prodstead add-on fails check when runtime.yaml holds a secret value", () => {
  const dir = tempApp();
  try {
    writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
    writeFileSync(path.join(dir, "runtime.yaml"), BAD_RUNTIME);
    const cli = runCli(["check", dir, "--addon", "prodstead"], dir);
    assert.notEqual(cli.code, 0);
    assert.match(cli.err, /secret/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function folderRuleRepo(): string {
  const dir = tempApp();
  writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
  mkdirSync(path.join(dir, "src"));
  writeFileSync(path.join(dir, "src", "main.txt"), "code\n");
  mkdirSync(path.join(dir, "tools"));
  writeFileSync(path.join(dir, "tools", "note.txt"), "tool\n");
  return dir;
}

function yamlUnder(dir: string): string[] {
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith(".yaml")) found.push(full);
    }
  };
  walk(dir);
  return found;
}

test("P6.4 check with no add-on prints nothing about app/ or the names at the top", () => {
  const dir = folderRuleRepo();
  const empty = mkdtempSync(path.join(tmpdir(), "prodstead-spec-sample-"));
  try {
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    const text = `${cli.out}\n${cli.err}`;
    assert.doesNotMatch(text, /app\//);
    assert.doesNotMatch(text, /at its top/);
    assert.doesNotMatch(text, /tools/);
    assert.doesNotMatch(text, /\bsrc\b/);

    const skill = readFileSync(path.join(repoRoot, "skills/write-spec/SKILL.md"), "utf8");
    const where = skill.split("## Where the files go")[1]?.split("## The order of work")[0] ?? "";
    assert.notEqual(where, "");
    assert.doesNotMatch(where, /app\//);
    assert.doesNotMatch(skill, /the code, its tests/);
    const story = readFileSync(path.join(repoRoot, "skills/build-story/SKILL.md"), "utf8");
    assert.doesNotMatch(story, /app\//);

    const made = runCli(["init", empty], empty);
    assert.equal(made.code, 0, made.err);
    for (const file of yamlUnder(path.join(empty, "spec"))) {
      assert.doesNotMatch(readFileSync(file, "utf8"), /app\//, file);
    }
    const agents = readFileSync(path.join(empty, "AGENTS.md"), "utf8");
    assert.doesNotMatch(agents, /the code, its tests/);
    assert.doesNotMatch(agents, /moves into `spec\/` or `app\/`/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(empty, { recursive: true, force: true });
  }
});

test("P6.5 check with the prodstead add-on warns about the folder tools/ at the top", () => {
  const dir = folderRuleRepo();
  try {
    const cli = runCli(["check", dir, "--addon", "prodstead"], dir);
    assert.match(cli.out, /tools/);
    assert.match(cli.out, /at its top/);
    assert.match(cli.out, /no app\//);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const CORE_ARCH = `kind: architecture
stage: software_architecture
milestone: M1
covers: [P1]
components:
  - id: web
data:
  tables:
    - name: notices
network: {}
secrets: {}
cloud: {}
ui:
  components_dir: app/web
  tokens_file: spec/design/ui.yaml
  no_javascript: The board is server rendered.
  packages:
    - name: hono
      why: Routes
  browser_packages: []
  checks: [contrast]
environments:
  uat: {}
  production: {}
transactions:
  - name: post_notice
out_of_scope: [chat]
`;

function appWithCoreArch(): string {
  const dir = tempApp();
  writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
  mkdirSync(path.join(dir, "spec", "design"), { recursive: true });
  writeFileSync(path.join(dir, "spec", "design", "architecture.yaml"), CORE_ARCH);
  return dir;
}

test("P6.6 check with no add-on allows architecture.yaml without terraform, payment, support or otlp", () => {
  const dir = appWithCoreArch();
  try {
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err + cli.out);
    assert.doesNotMatch(`${cli.out}\n${cli.err}`, /\b(terraform|payment|support|otlp)\b/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P6.7 the prodstead add-on fails that architecture.yaml", () => {
  const dir = appWithCoreArch();
  try {
    const cli = runCli(["check", dir, "--addon", "prodstead"], dir);
    assert.notEqual(cli.code, 0);
    assert.match(cli.err, /terraform/);
    assert.match(cli.err, /payment/);
    assert.match(cli.err, /support/);
    assert.match(cli.err, /otlp/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function runtimeExamples(): string[] {
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!name.endsWith(".md")) continue;
      const text = readFileSync(full, "utf8");
      for (const block of text.matchAll(/```yaml\n([\s\S]*?)```/g)) {
        if (block[1]?.includes("format: prodstead-app/1")) found.push(block[1]);
      }
    }
  };
  walk(path.join(repoRoot, "skills"));
  return found;
}

test("P6.8 each runtime.yaml example passes check with the prodstead add-on", () => {
  const examples = runtimeExamples();
  assert.ok(examples.length >= 2, `found ${examples.length}`);
  for (const example of examples) {
    const dir = tempApp();
    try {
      writeV2App(dir, [{ id: "P1", cases: [{ id: "P1.1", refuted_when: "The page shows the word missing" }] }]);
      writeFileSync(path.join(dir, "runtime.yaml"), example);
      const cli = runCli(["check", dir, "--addon", "prodstead"], dir);
      assert.equal(cli.code, 0, `${cli.err}\n${example}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  for (const rel of ["skills/write-spec/SKILL.md", "skills/import-app/SKILL.md"]) {
    const text = readFileSync(path.join(repoRoot, rel), "utf8");
    const start = text.indexOf("A `design/` folder beside `spec/`");
    assert.notEqual(start, -1, rel);
    const sentence = text.slice(start, text.indexOf("\n\n", start));
    assert.match(sentence, /extra name at the top/);
    assert.match(sentence, /warning/);
    assert.doesNotMatch(sentence, /refused/);
  }
});

test("format prodstead-spec/2 is a known version", () => {
  const dir = copyExample();
  try {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/2\n");
    const cli = runCli(["check", dir], dir);
    assert.equal(cli.code, 0, cli.err);
    assert.doesNotMatch(cli.err + cli.out, /does not know/);
  } finally {
    removeCopy(dir);
  }
});
