import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { parseYaml } from "../src/load.js";
import { runCli } from "./cli-run.js";
import { repoRoot } from "./mutate.js";

const EXAMPLES = ["openspec", "spec-kit"] as const;

const AGENT_FILES = [
  "AGENTS.md",
  ".claude/commands/prodstead-spec.md",
  ".cursor/rules/prodstead-spec.mdc",
  ".gemini/commands/prodstead-spec.toml",
  ".github/prompts/prodstead-spec.prompt.md",
  ".windsurf/workflows/prodstead-spec.md",
  ".clinerules/prodstead-spec.md",
  ".kiro/steering/prodstead-spec.md",
  ".roo/commands/prodstead-spec.md",
  ".opencode/command/prodstead-spec.md",
  ".opencode/commands/prodstead-spec.md",
];

type MapRow = { source?: string; requirement?: string; claims?: unknown };

function exampleRoot(name: string): string {
  return path.join(repoRoot, "skills/import-spec/example", name);
}

function walk(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...walk(full));
    else found.push(full);
  }
  return found;
}

function rel(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join("/");
}

function openspecRequirements(root: string): { source: string; requirement: string }[] {
  const base = path.join(root, "openspec");
  const rows: { source: string; requirement: string }[] = [];
  for (const file of walk(base)) {
    const source = rel(root, file);
    if (!source.startsWith("openspec/specs/") && !source.startsWith("openspec/changes/")) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      if (line.startsWith("### Requirement:")) rows.push({ source, requirement: line });
    }
  }
  return rows;
}

function specKitRequirements(root: string): { source: string; requirement: string }[] {
  const specs = path.join(root, "specs");
  const rows: { source: string; requirement: string }[] = [];
  for (const name of readdirSync(specs)) {
    const file = path.join(specs, name, "spec.md");
    if (!statSync(file).isFile()) continue;
    const source = rel(root, file);
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      if (/\bFR-\d+\b/.test(line)) rows.push({ source, requirement: line });
    }
  }
  return rows;
}

function requirementsOf(name: string, root: string): { source: string; requirement: string }[] {
  return name === "openspec" ? openspecRequirements(root) : specKitRequirements(root);
}

function claimIds(root: string): Set<string> {
  const index = parseYaml(readFileSync(path.join(root, "spec/features/index.yaml"), "utf8")) as {
    order?: { file?: string }[];
  };
  const ids = new Set<string>();
  for (const entry of index.order ?? []) {
    const file = entry.file ?? "";
    const doc = parseYaml(readFileSync(path.join(root, "spec/features", file), "utf8")) as {
      items?: { id?: string }[];
    };
    for (const item of doc.items ?? []) if (item.id) ids.add(item.id);
  }
  return ids;
}

function mapRows(root: string): MapRow[] {
  const doc = parseYaml(readFileSync(path.join(root, "import-map.yaml"), "utf8")) as { rows?: MapRow[] };
  return doc.rows ?? [];
}

test("P32.1 check on each produced import spec exits 0", () => {
  for (const name of EXAMPLES) {
    const root = exampleRoot(name);
    const made = runCli(["check", root], root);
    assert.equal(made.code, 0, `${name}\n${made.out}\n${made.err}`);
  }
});

test("P32.2 every source requirement is in the import map and each claim id exists", () => {
  for (const name of EXAMPLES) {
    const root = exampleRoot(name);
    const requirements = requirementsOf(name, root);
    assert.ok(requirements.length > 0, name);
    const rows = mapRows(root);
    const ids = claimIds(root);
    for (const requirement of requirements) {
      const hit = rows.find((row) => row.source === requirement.source && row.requirement === requirement.requirement);
      assert.ok(hit, `${name} missing ${requirement.requirement}`);
    }
    for (const row of rows) {
      const claims = Array.isArray(row.claims) ? row.claims : [];
      assert.ok(claims.length > 0, `${name} ${row.requirement}`);
      for (const id of claims) assert.equal(ids.has(String(id)), true, `${name} ${id}`);
    }
  }
});

test("P32.3 the package has import-spec and an init agent file names it", () => {
  const skill = path.join(repoRoot, "skills/import-spec/SKILL.md");
  const text = readFileSync(skill, "utf8");
  assert.match(text, /### Requirement:/);
  assert.match(text, /FR-001/);
  assert.match(text, /refuted_when/);
  assert.match(text, /import-map\.yaml/);
  assert.match(text, /prodstead-spec check/);
  const work = mkdtempSync(path.join(tmpdir(), "prodstead-spec-pack-"));
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-import-"));
  try {
    const packedName = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", work], {
      cwd: path.join(repoRoot, "app"),
      encoding: "utf8",
    }).trim().split("\n").pop();
    execFileSync("tar", ["-xzf", path.join(work, packedName ?? ""), "-C", work]);
    const packed = readFileSync(path.join(work, "package", "skills", "import-spec", "SKILL.md"), "utf8");
    assert.equal(packed, text);
    const made = runCli(["init", dir, "--agents", "all"], dir);
    assert.equal(made.code, 0, made.err);
    for (const file of AGENT_FILES) {
      const body = readFileSync(path.join(dir, file), "utf8");
      assert.match(body, /\.prodstead-spec\/skills\/import-spec\/SKILL\.md/, file);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});
