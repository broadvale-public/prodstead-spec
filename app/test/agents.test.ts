import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { parse } from "yaml";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";
import { writeV2App } from "./v2-spec.js";

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-agents-"));
}

function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      const rel = path.relative(dir, full).split(path.sep).join("/");
      if (statSync(full).isDirectory()) walk(full);
      else out.push(rel);
    }
  };
  walk(dir);
  return out;
}

type AgentRow = { id: string; file: string };

function namesAgents(): AgentRow[] {
  const text = readFileSync(path.join(repoRoot, "spec/features/names.yaml"), "utf8");
  const doc = parse(text) as { names: { agents: AgentRow[] } };
  return doc.names.agents;
}

test("P21.1 init with no --agents writes AGENTS.md and no other agent file", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const written = listFiles(dir);
    assert.equal(written.includes("AGENTS.md"), true);
    for (const agent of namesAgents()) {
      if (agent.id === "agents-md") continue;
      const prefix = agent.file.replace(/\/$/, "");
      const hit = written.filter((file) => file === prefix || file.startsWith(`${prefix}/`));
      assert.deepEqual(hit, [], agent.id);
    }
  } finally {
    removeCopy(dir);
  }
});

test("P21.2 each agent file names check and verify", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", dir, "--agents", "all"], dir);
    assert.equal(made.code, 0, made.err);
    const written = agentOutputs(dir);
    assert.ok(written.length > 1);
    for (const file of written) {
      const text = readFileSync(path.join(dir, file), "utf8");
      assert.match(text, /check/, file);
      assert.match(text, /verify/, file);
      if (file.startsWith(".windsurf/")) {
        assert.ok(text.length <= 12000, file);
        assert.match(text, /\.prodstead-spec\/skills\/write-spec\/SKILL\.md/);
      } else {
        assert.match(text, /Every claim is falsifiable/, file);
      }
    }
  } finally {
    removeCopy(dir);
  }
});

test("P21.3 init --agents all writes a file for every agent in names.agents", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(made.code, 0, made.err);
    for (const agent of namesAgents()) {
      const target = path.join(dir, agent.file);
      if (agent.file.endsWith("/")) {
        assert.equal(existsSync(target) && statSync(target).isDirectory(), true, agent.file);
        const found = listFiles(target);
        assert.ok(found.length > 0, agent.file);
      } else {
        assert.equal(existsSync(target), true, agent.file);
      }
    }
    assert.equal(existsSync(path.join(dir, ".opencode/commands/prodstead-spec.md")), true);
  } finally {
    removeCopy(dir);
  }
});

test("P21.4 a .cursor folder gets the cursor file and no other agent", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, ".cursor"));
    writeFileSync(path.join(dir, "AGENTS.md"), "Owner notes stay.\n");
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const agents = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    assert.match(agents, /Owner notes stay/);
    assert.match(agents, /<!-- prodstead-spec:start -->/);
    assert.match(agents, /check/);
    assert.match(agents, /verify/);
    const cursor = path.join(dir, ".cursor/rules/prodstead-spec.mdc");
    assert.equal(existsSync(cursor), true);
    const written = listFiles(dir);
    for (const agent of namesAgents()) {
      if (agent.id === "agents-md" || agent.id === "cursor") continue;
      const prefix = agent.file.replace(/\/$/, "");
      const hit = written.filter((file) => file === prefix || file.startsWith(`${prefix}/`));
      assert.deepEqual(hit, [], agent.id);
    }
  } finally {
    removeCopy(dir);
  }
});

function coreSkills(): string[] {
  const text = readFileSync(path.join(repoRoot, "spec/features/names.yaml"), "utf8");
  const doc = parse(text) as { names: { core_skills: string[] } };
  return doc.names.core_skills;
}

function agentOutputs(dir: string): string[] {
  return listFiles(dir).filter((file) => file === "AGENTS.md" || (
    file.split("/").length > 1 &&
    !file.startsWith("spec/") &&
    !file.startsWith(".vscode/") &&
    !file.startsWith("skills/") &&
    !file.startsWith(".prodstead-spec/") &&
    file !== ".gitignore"
  ));
}

test("P21.5 init --agents all names every core skill and writes its skill file", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(made.code, 0, made.err);
    const skills = coreSkills();
    assert.ok(skills.includes("spec-from-app"));
    assert.equal(skills.includes("import-app"), false);
    const agents = agentOutputs(dir);
    assert.ok(agents.length > 1);
    for (const file of agents) {
      const text = readFileSync(path.join(dir, file), "utf8");
      for (const skill of skills) {
        const named = `.prodstead-spec/skills/${skill}/SKILL.md`;
        assert.ok(text.includes(named), `${file} ${named}`);
        assert.equal(existsSync(path.join(dir, named)), true, named);
      }
    }
    assert.equal(existsSync(path.join(dir, "skills/import-app/SKILL.md")), false);
    assert.equal(existsSync(path.join(dir, ".prodstead-spec/skills/import-app/SKILL.md")), false);
    const skillFile = path.join(dir, ".prodstead-spec/skills/write-spec/SKILL.md");
    const shipped = readFileSync(skillFile, "utf8");
    writeFileSync(skillFile, `${shipped}\nperson edited the skill\n`);
    const specBefore = walkBytes(path.join(dir, "spec"));
    const again = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(again.code, 0, again.err);
    assert.equal(readFileSync(skillFile, "utf8"), shipped);
    assert.deepEqual(walkBytes(path.join(dir, "spec")), specBefore);
  } finally {
    removeCopy(dir);
  }
});

function walkBytes(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(path.relative(dir, full), readFileSync(full, "utf8"));
    }
  };
  walk(dir);
  return out;
}

test("P21.6 init --agents in a folder with a spec keeps the spec and a person's line", () => {
  const dir = fresh();
  try {
    writeV2App(dir, [{
      id: "P1",
      cases: [{ id: "P1.1", refuted_when: "The page shows the word missing", checked_by: "build" }],
    }]);
    writeFileSync(path.join(dir, "AGENTS.md"), "My own line stays.\n");
    const before = walkBytes(path.join(dir, "spec"));
    const made = runCli(["init", "--agents", "claude-code", dir], dir);
    assert.equal(made.code, 0, made.err);
    assert.deepEqual(walkBytes(path.join(dir, "spec")), before);
    assert.equal(existsSync(path.join(dir, ".claude/commands/prodstead-spec.md")), true);
    const agents = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    assert.match(agents, /My own line stays\./);
    assert.ok(agents.indexOf("My own line stays.") < agents.indexOf("<!-- prodstead-spec:start -->"));
    assert.match(agents, /<!-- prodstead-spec:end -->/);
    const second = runCli(["init", "--agents", "claude-code", dir], dir);
    assert.equal(second.code, 0, second.err);
    const after = readFileSync(path.join(dir, "AGENTS.md"), "utf8");
    assert.match(after, /My own line stays\./);
    assert.deepEqual(walkBytes(path.join(dir, "spec")), before);
    const plain = runCli(["init", dir], dir);
    assert.notEqual(plain.code, 0);
    assert.match(plain.err, /spec/);
    assert.deepEqual(walkBytes(path.join(dir, "spec")), before);
  } finally {
    removeCopy(dir);
  }
});

test("init keeps the rest of an agent file that already exists", () => {
  const dir = fresh();
  try {
    const rule = path.join(dir, ".cursor/rules/prodstead-spec.mdc");
    mkdirSync(path.dirname(rule), { recursive: true });
    writeFileSync(rule, "keep cursor rule\n");
    const made = runCli(["init", dir, "--agents", "cursor"], dir);
    assert.equal(made.code, 0, made.err);
    const text = readFileSync(rule, "utf8");
    assert.match(text, /keep cursor rule/);
    assert.match(text, /<!-- prodstead-spec:start -->/);
    assert.match(text, /check/);
    const written = listFiles(dir);
    assert.equal(written.some((file) => file.startsWith(".claude/")), false);
  } finally {
    removeCopy(dir);
  }
});

test("P21.7 init --agents all writes only the six core SKILL.md files under .prodstead-spec", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(made.code, 0, made.err);
    const written = listFiles(dir);
    assert.equal(existsSync(path.join(dir, "skills")), false);
    assert.equal(written.some((file) => file === "skills" || file.startsWith("skills/")), false);
    assert.equal(written.some((file) => file.includes("/example/")), false);
    const skills = coreSkills();
    assert.equal(skills.length, 6);
    const under = written.filter((file) => file.startsWith(".prodstead-spec/")).sort();
    const expected = skills.map((skill) => `.prodstead-spec/skills/${skill}/SKILL.md`).sort();
    assert.deepEqual(under, expected);
    for (const file of expected) assert.ok(readFileSync(path.join(dir, file), "utf8").length > 0, file);
  } finally {
    removeCopy(dir);
  }
});

test("P21.8 a file named by a skill or an agent file exists or is an https URL", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(made.code, 0, made.err);
    const written = listFiles(dir);
    const skillFiles = written.filter((file) => /^\.prodstead-spec\/skills\/[^/]+\/SKILL\.md$/.test(file));
    assert.equal(skillFiles.length, 6);
    const named = [...skillFiles, ...agentOutputs(dir)];
    const segment = "[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*";
    const pathRe = new RegExp(`(?<![A-Za-z0-9_./-])((?:example|reference|skills|\\.prodstead-spec)\\/${segment}(?:\\/${segment})*)`, "g");
    for (const file of named) {
      const text = readFileSync(path.join(dir, file), "utf8");
      assert.equal(text.includes(".prodstead-spec/.prodstead-spec/"), false, file);
      for (const match of text.matchAll(pathRe)) {
        const rel = match[1] ?? "";
        assert.equal(rel.startsWith("https://"), false, rel);
        assert.equal(existsSync(path.join(dir, rel)), true, `${file} names ${rel}`);
      }
      for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
        const target = match[1] ?? "";
        if (target.startsWith("https://")) continue;
        assert.equal(existsSync(path.join(dir, target)), true, `${file} links ${target}`);
      }
    }
    const want: Record<string, RegExp[]> = {
      ".prodstead-spec/skills/write-spec/SKILL.md": [
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/tree\/main\/skills\/write-spec\/example\/notice-board/,
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/blob\/main\/skills\/write-spec\/reference\/schemas\.md/,
      ],
      ".prodstead-spec/skills/import-spec/SKILL.md": [
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/tree\/main\/skills\/import-spec\/example\/openspec/,
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/tree\/main\/skills\/import-spec\/example\/spec-kit/,
      ],
      ".prodstead-spec/skills/spec-from-app/SKILL.md": [
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/tree\/main\/skills\/spec-from-app\/example\/existing-app/,
      ],
      ".prodstead-spec/skills/write-script/SKILL.md": [
        /https:\/\/github\.com\/broadvale-public\/prodstead-spec\/tree\/main\/skills\/write-spec\/example\/notice-board/,
      ],
    };
    for (const [file, patterns] of Object.entries(want)) {
      const text = readFileSync(path.join(dir, file), "utf8");
      for (const pattern of patterns) assert.match(text, pattern, file);
      assert.equal(text.includes("`example/"), false, file);
      assert.equal(text.includes("`reference/"), false, file);
    }
    const sourceSpec = readFileSync(path.join(repoRoot, "skills/write-spec/SKILL.md"), "utf8");
    assert.match(sourceSpec, /`reference\/schemas\.md`/);
    const sourceFrom = readFileSync(path.join(repoRoot, "skills/spec-from-app/SKILL.md"), "utf8");
    assert.match(sourceFrom, /(?<!\.prodstead-spec\/)skills\/write-spec\/SKILL\.md/);
    assert.match(sourceFrom, /(?<!\.prodstead-spec\/)skills\/write-script\/SKILL\.md/);
    for (const rel of [
      "skills/write-spec/example/notice-board/spec/idea.yaml",
      "skills/write-spec/reference/schemas.md",
      "skills/import-spec/example/openspec/import-map.yaml",
      "skills/import-spec/example/spec-kit/import-map.yaml",
      "skills/spec-from-app/example/existing-app/spec/idea.yaml",
    ]) {
      assert.equal(existsSync(path.join(repoRoot, rel)), true, rel);
    }
  } finally {
    removeCopy(dir);
  }
});

test("init leaves an old skills folder and prints one note that it can be removed", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, "skills", "write-spec", "example"), { recursive: true });
    writeFileSync(path.join(dir, "skills", "write-spec", "SKILL.md"), "old skill\n");
    writeFileSync(path.join(dir, "skills", "write-spec", "example", "demo.md"), "old example\n");
    const made = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(made.code, 0, made.err);
    assert.equal(readFileSync(path.join(dir, "skills", "write-spec", "SKILL.md"), "utf8"), "old skill\n");
    assert.equal(readFileSync(path.join(dir, "skills", "write-spec", "example", "demo.md"), "utf8"), "old example\n");
    const notes = made.out.split("\n").filter((line) => line.includes("can be removed"));
    assert.deepEqual(notes, ["skills/ at the top can be removed."]);
    const skillFile = path.join(dir, ".prodstead-spec/skills/write-spec/SKILL.md");
    const shipped = readFileSync(skillFile, "utf8");
    writeFileSync(skillFile, `${shipped}\nperson edited the skill\n`);
    const again = runCli(["init", "--agents", "all", dir], dir);
    assert.equal(again.code, 0, again.err);
    assert.equal(readFileSync(skillFile, "utf8"), shipped);
    assert.equal(readFileSync(path.join(dir, "skills", "write-spec", "example", "demo.md"), "utf8"), "old example\n");
    assert.deepEqual(again.out.split("\n").filter((line) => line.includes("can be removed")), ["skills/ at the top can be removed."]);
  } finally {
    removeCopy(dir);
  }
});

test("check --addon prodstead does not warn about .prodstead-spec at the top", () => {
  const dir = fresh();
  try {
    writeV2App(dir, [{
      id: "P1",
      cases: [{ id: "P1.1", refuted_when: "The page shows the word missing", checked_by: "build" }],
    }]);
    mkdirSync(path.join(dir, ".git"));
    mkdirSync(path.join(dir, ".prodstead-spec", "skills", "write-spec"), { recursive: true });
    writeFileSync(path.join(dir, ".prodstead-spec", "skills", "write-spec", "SKILL.md"), "skill\n");
    mkdirSync(path.join(dir, "tools"));
    const cli = runCli(["check", dir, "--addon", "prodstead"], dir);
    const text = `${cli.out}\n${cli.err}`;
    assert.equal(cli.code, 0, text);
    assert.match(text, /tools/);
    assert.match(text, /at its top/);
    assert.doesNotMatch(text, /\.prodstead-spec/);
  } finally {
    removeCopy(dir);
  }
});
