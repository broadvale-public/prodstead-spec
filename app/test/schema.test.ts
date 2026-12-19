import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { parseYaml } from "../src/load.js";
import { repoRoot } from "./mutate.js";

const require = createRequire(fileURLToPath(import.meta.url));
const Ajv = require("ajv").default ?? require("ajv");

const schemaDir = path.join(repoRoot, "app/schemas");

function schemaName(rel: string): string | null {
  if (rel === "idea.yaml") return "idea.schema.json";
  if (rel === "features/index.yaml") return "features-index.schema.json";
  if (rel === "features/names.yaml") return "names.schema.json";
  if (rel === "features/plan.yaml") return "plan.schema.json";
  if (rel.startsWith("features/") && rel.endsWith(".yaml")) return "feature-group.schema.json";
  if (rel === "milestones/index.yaml") return "milestones-index.schema.json";
  if (rel.endsWith("/milestone.yaml")) return "milestone.schema.json";
  if (rel.includes("/epics/") && rel.endsWith(".yaml")) return "epic.schema.json";
  if (rel.includes("/stories/") && rel.endsWith(".yaml")) return "story.schema.json";
  if (rel.endsWith("/change.yaml")) return "change.schema.json";
  if (rel.endsWith("/claims.yaml")) return "claims.schema.json";
  if (rel === "verify/accepted.yaml") return "accept.schema.json";
  if (/^verify\/P\d+\.\d+\.yaml$/.test(rel)) return "script.schema.json";
  return null;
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

function yamlFiles(dir: string, base = dir): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...yamlFiles(full, base));
    else if (name.endsWith(".yaml")) found.push(path.relative(base, full));
  }
  return found;
}

test("P5.3 every notice-board spec file matches the schema for its kind", () => {
  const ajv = new Ajv({ allErrors: true, strict: false });
  const example = path.join(repoRoot, "skills/write-spec/example/notice-board/spec");
  const files = yamlFiles(example);
  assert.ok(files.length > 0);
  const compiled = new Map<string, (doc: unknown) => boolean>();
  const errors: string[] = [];
  for (const rel of files) {
    const schemaFile = schemaName(rel);
    if (schemaFile === null) {
      errors.push(`${rel} has no schema`);
      continue;
    }
    let validate = compiled.get(schemaFile);
    if (validate === undefined) {
      const schema = JSON.parse(readFileSync(path.join(schemaDir, schemaFile), "utf8")) as { $id?: string };
      delete schema.$id;
      const compiledSchema = ajv.compile(schema) as (doc: unknown) => boolean;
      compiled.set(schemaFile, compiledSchema);
      validate = compiledSchema;
    }
    const doc = plain(parseYaml(readFileSync(path.join(example, rel), "utf8")));
    if (!validate(doc)) {
      const failed = validate as { errors?: unknown[] };
      errors.push(`${rel}: ${ajv.errorsText(failed.errors)}`);
    }
  }
  assert.deepEqual(errors, []);
  for (const name of ["change.schema.json", "claims.schema.json", "accept.schema.json", "script.schema.json"]) {
    assert.equal(statSync(path.join(schemaDir, name)).isFile(), true);
  }
});
