import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { parse } from "yaml";
import { runCli } from "./cli-run.js";
import { removeCopy, repoRoot } from "./mutate.js";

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
    const written = listFiles(dir).filter((file) => file === "AGENTS.md" || file.split("/").length > 1 && !file.startsWith("spec/") && !file.startsWith(".vscode/"));
    assert.ok(written.length > 1);
    for (const file of written) {
      if (file === ".gitignore") continue;
      const text = readFileSync(path.join(dir, file), "utf8");
      assert.match(text, /check/, file);
      assert.match(text, /verify/, file);
      if (file.startsWith(".windsurf/")) {
        assert.ok(text.length <= 12000, file);
        assert.match(text, /skills\/write-spec\/SKILL.md/);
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
