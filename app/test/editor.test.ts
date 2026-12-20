import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseYaml } from "../src/load.js";
import { runCli } from "./cli-run.js";
import { repoRoot } from "./mutate.js";

const require = createRequire(fileURLToPath(import.meta.url));
const Ajv = require("ajv").default ?? require("ajv");

const KINDS = ["idea.schema.json", "feature-group.schema.json", "milestone.schema.json", "epic.schema.json", "story.schema.json"];

function fresh(): string {
  return mkdtempSync(path.join(tmpdir(), "prodstead-spec-editor-"));
}

function walk(dir: string, base = dir): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      for (const [rel, text] of walk(full, base)) out.set(rel, text);
    } else out.set(path.relative(base, full), readFileSync(full));
  }
  return out;
}

function yamlFiles(dir: string, base = dir): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...yamlFiles(full, base));
    else if (name.endsWith(".yaml")) found.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return found;
}

function matchPattern(file: string, pattern: string): boolean {
  return matchParts(file.split("/"), pattern.split("/"));
}

function matchParts(file: string[], pattern: string[]): boolean {
  let i = 0;
  let j = 0;
  while (j < pattern.length) {
    const part = pattern[j] ?? "";
    if (part === "**") {
      if (j === pattern.length - 1) return true;
      for (let k = i; k <= file.length; k++) {
        if (matchParts(file.slice(k), pattern.slice(j + 1))) return true;
      }
      return false;
    }
    if (i >= file.length) return false;
    if (!matchSegment(file[i] ?? "", part)) return false;
    i += 1;
    j += 1;
  }
  return i === file.length;
}

function matchSegment(segment: string, pattern: string): boolean {
  const ext = pattern.match(/^!\(([^)]+)\)(.*)$/);
  if (ext) {
    const rest = ext[2] ?? "";
    const banned = (ext[1] ?? "").split("|").map((name) => `${name}${rest}`);
    if (banned.includes(segment)) return false;
    return matchSegment(segment, `*${rest}`);
  }
  let body = "^";
  for (const ch of pattern) {
    if (ch === "*") body += "[^/]*";
    else if (ch === "?") body += "[^/]";
    else body += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`${body}$`).test(segment);
}

function plain(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.map(plain);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) out[key] = plain(item);
    return out;
  }
  return value;
}

function spoil(doc: Record<string, unknown>, schema: { properties?: Record<string, { type?: string; const?: unknown }> }): void {
  for (const [key, rule] of Object.entries(schema.properties ?? {})) {
    if (!(key in doc)) continue;
    if (rule.const !== undefined || rule.type === "string" || rule.type === "array" || rule.type === "object" || rule.type === "integer") {
      doc[key] = true;
      return;
    }
  }
  throw new Error("no field to change");
}

function installPacked(dir: string, work: string): void {
  const packedName = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", work], {
    cwd: path.join(repoRoot, "app"),
    encoding: "utf8",
  }).trim().split("\n").pop();
  const install = path.join(dir, "node_modules", "prodstead-spec");
  mkdirSync(path.dirname(install), { recursive: true });
  execFileSync("tar", ["-xzf", path.join(work, packedName ?? ""), "-C", path.dirname(install)]);
  rmSync(install, { recursive: true, force: true });
  execFileSync("mv", [path.join(path.dirname(install), "package"), install]);
}

test("P31.1 init writes yaml.schemas and each schema path exists in the package", () => {
  const dir = fresh();
  const work = mkdtempSync(path.join(tmpdir(), "prodstead-spec-pack-"));
  try {
    installPacked(dir, work);
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const settings = JSON.parse(readFileSync(path.join(dir, ".vscode/settings.json"), "utf8")) as {
      "yaml.schemas": Record<string, string>;
    };
    const schemas = settings["yaml.schemas"];
    for (const kind of KINDS) {
      const key = Object.keys(schemas).find((item) => item.endsWith(`/${kind}`));
      assert.ok(key, kind);
      assert.ok(key?.startsWith("node_modules/prodstead-spec/schemas/"), key);
      assert.match(schemas[key ?? ""] ?? "", /^spec\//);
    }
    for (const schemaPath of Object.keys(schemas)) {
      assert.equal(existsSync(path.join(dir, schemaPath)), true, schemaPath);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(work, { recursive: true, force: true });
  }
});

test("P31.2 every example spec file matches its schema and a wrong type does not", () => {
  const dir = fresh();
  try {
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    const settings = JSON.parse(readFileSync(path.join(dir, ".vscode/settings.json"), "utf8")) as {
      "yaml.schemas": Record<string, string>;
    };
    const schemas = settings["yaml.schemas"];
    const example = path.join(repoRoot, "skills/write-spec/example/notice-board/spec");
    const files = yamlFiles(example);
    assert.ok(files.length > 5);
    const ajv = new Ajv({ allErrors: true, strict: false });
    const compiled = new Map<string, { validate: (doc: unknown) => boolean; schema: { properties?: Record<string, { type?: string; const?: unknown }> } }>();
    for (const rel of files) {
      const hits = Object.entries(schemas).filter(([, pattern]) => matchPattern(`spec/${rel}`, pattern));
      assert.equal(hits.length, 1, `${rel} matched ${hits.map(([key]) => key).join(", ")}`);
      const schemaFile = path.basename(hits[0]?.[0] ?? "");
      let row = compiled.get(schemaFile);
      if (row === undefined) {
        const schema = JSON.parse(readFileSync(path.join(repoRoot, "app/schemas", schemaFile), "utf8")) as {
          $id?: string;
          properties?: Record<string, { type?: string; const?: unknown }>;
        };
        delete schema.$id;
        const validate = ajv.compile(schema) as (doc: unknown) => boolean;
        row = { validate, schema };
        compiled.set(schemaFile, row);
      }
      const doc = plain(parseYaml(readFileSync(path.join(example, rel), "utf8"))) as Record<string, unknown>;
      assert.equal(row.validate(doc), true, `${rel} ${ajv.errorsText((row.validate as { errors?: unknown[] }).errors)}`);
      const copy = structuredClone(doc);
      spoil(copy, row.schema);
      assert.equal(row.validate(copy), false, rel);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P31.3 init --editor keeps other settings keys and does not change spec/", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, "spec/nested"), { recursive: true });
    writeFileSync(path.join(dir, "spec/keep.txt"), "keep\n");
    writeFileSync(path.join(dir, "spec/nested/more.txt"), "more\n");
    const settings = { "editor.fontSize": 14, "files.exclude": { dist: true }, "yaml.schemas": { old: "x" } };
    mkdirSync(path.join(dir, ".vscode"), { recursive: true });
    writeFileSync(path.join(dir, ".vscode/settings.json"), `${JSON.stringify(settings, null, 2)}\n`);
    const before = walk(path.join(dir, "spec"));
    const made = runCli(["init", "--editor", dir], dir);
    assert.equal(made.code, 0, made.err);
    const after = JSON.parse(readFileSync(path.join(dir, ".vscode/settings.json"), "utf8")) as Record<string, unknown>;
    assert.equal(after["editor.fontSize"], 14);
    assert.deepEqual(after["files.exclude"], { dist: true });
    const mapped = after["yaml.schemas"] as Record<string, string>;
    assert.equal(typeof mapped, "object");
    assert.ok(Object.keys(mapped).some((key) => key.endsWith("/idea.schema.json")));
    assert.equal(mapped.old, undefined);
    assert.deepEqual(walk(path.join(dir, "spec")), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P31.4 init with no node_modules writes schema URLs of the running version", () => {
  const pkg = JSON.parse(readFileSync(path.join(repoRoot, "app/package.json"), "utf8")) as { version: string };
  const version = pkg.version.replaceAll(".", "\\.");
  const url = new RegExp(`^https://cdn\\.jsdelivr\\.net/npm/prodstead-spec@${version}/schemas/[^/]+$`);
  const dir = fresh();
  const editorDir = fresh();
  try {
    assert.equal(existsSync(path.join(dir, "node_modules")), false);
    const made = runCli(["init", dir], dir);
    assert.equal(made.code, 0, made.err);
    assertSchemaUrls(path.join(dir, ".vscode/settings.json"), url);
    mkdirSync(path.join(editorDir, "spec"), { recursive: true });
    writeFileSync(path.join(editorDir, "spec/keep.txt"), "keep\n");
    const edited = runCli(["init", "--editor", editorDir], editorDir);
    assert.equal(edited.code, 0, edited.err);
    assertSchemaUrls(path.join(editorDir, ".vscode/settings.json"), url);
    assert.equal(readFileSync(path.join(editorDir, "spec/keep.txt"), "utf8"), "keep\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(editorDir, { recursive: true, force: true });
  }
});

function assertSchemaUrls(file: string, url: RegExp): void {
  const settings = JSON.parse(readFileSync(file, "utf8")) as { "yaml.schemas": Record<string, string> };
  const keys = Object.keys(settings["yaml.schemas"]);
  assert.ok(keys.length > 5);
  for (const key of keys) {
    assert.match(key, url, key);
    assert.equal(key.startsWith("node_modules/"), false, key);
  }
}

test("init --editor prints the lines and leaves a settings file that holds comments", () => {
  const dir = fresh();
  try {
    mkdirSync(path.join(dir, "spec"), { recursive: true });
    writeFileSync(path.join(dir, "spec/keep.txt"), "keep\n");
    const text = '{\n  // kept\n  "editor.fontSize": 14\n}\n';
    mkdirSync(path.join(dir, ".vscode"), { recursive: true });
    writeFileSync(path.join(dir, ".vscode/settings.json"), text);
    const made = runCli(["init", dir, "--editor"], dir);
    assert.equal(made.code, 0, made.err);
    assert.match(made.out, /"yaml.schemas"/);
    assert.match(made.out, /idea\.schema\.json/);
    assert.equal(readFileSync(path.join(dir, ".vscode/settings.json"), "utf8"), text);
    assert.equal(readFileSync(path.join(dir, "spec/keep.txt"), "utf8"), "keep\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
