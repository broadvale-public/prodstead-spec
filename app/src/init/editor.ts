// Maps each spec file kind to its schema. Patterns do not overlap, so one file
// gets one schema. The !(name) form is the minimatch extglob the YAML language
// server uses: it matches the rest of the name and skips the listed names.

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LOCAL_ROOT = "node_modules/prodstead-spec/schemas/";

const SPEC_SCHEMA_GLOBS: { file: string; glob: string }[] = [
  { file: "idea.schema.json", glob: "spec/idea.yaml" },
  { file: "features-index.schema.json", glob: "spec/features/index.yaml" },
  { file: "names.schema.json", glob: "spec/features/names.yaml" },
  { file: "plan.schema.json", glob: "spec/features/plan.yaml" },
  { file: "feature-group.schema.json", glob: "spec/features/!(index|names|plan).yaml" },
  { file: "milestones-index.schema.json", glob: "spec/milestones/index.yaml" },
  { file: "milestone.schema.json", glob: "spec/milestones/*/milestone.yaml" },
  { file: "epic.schema.json", glob: "spec/milestones/*/epics/*.yaml" },
  { file: "story.schema.json", glob: "spec/milestones/*/stories/*.yaml" },
  { file: "change.schema.json", glob: "spec/changes/*/change.yaml" },
  { file: "claims.schema.json", glob: "spec/changes/*/claims.yaml" },
  { file: "accept.schema.json", glob: "spec/verify/accepted.yaml" },
  { file: "script.schema.json", glob: "spec/verify/!(accepted).yaml" },
];

export type EditorPlan = { text?: string; print?: string };

// Local paths when this folder has the package. Otherwise the schema files of
// the running version on the public package CDN. The test does not fetch them.
export function yamlSchemas(root: string): Record<string, string> {
  const prefix = schemaRoot(root);
  const out: Record<string, string> = {};
  for (const row of SPEC_SCHEMA_GLOBS) out[prefix + row.file] = row.glob;
  return out;
}

function schemaRoot(root: string): string {
  const local = path.join(root, "node_modules", "prodstead-spec", "schemas");
  if (existsSync(local) && statSync(local).isDirectory()) return LOCAL_ROOT;
  return `https://cdn.jsdelivr.net/npm/prodstead-spec@${packageVersion()}/schemas/`;
}

function packageVersion(): string {
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../package.json");
  const pkg = JSON.parse(readFileSync(file, "utf8")) as { version?: unknown };
  const version = typeof pkg.version === "string" ? pkg.version : "";
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("package version is missing");
  return version;
}

// Returns the settings text to write, or the lines to print when the current
// file is not plain JSON. It does not read or write a file.
export function planEditorSettings(existing: string | null, root: string): EditorPlan {
  const schemas = yamlSchemas(root);
  const fresh = `${JSON.stringify({ "yaml.schemas": schemas }, null, 2)}\n`;
  if (existing === null || existing.trim() === "") return { text: fresh };
  if (!plainObject(existing)) return { print: fresh };
  const data = JSON.parse(existing) as Record<string, unknown>;
  data["yaml.schemas"] = schemas;
  return { text: `${JSON.stringify(data, null, 2)}\n` };
}

function plainObject(text: string): boolean {
  if (holdsComments(text)) return false;
  try {
    const data = JSON.parse(text) as unknown;
    return data !== null && typeof data === "object" && !Array.isArray(data);
  } catch {
    return false;
  }
}

function holdsComments(text: string): boolean {
  const noStrings = text.replace(/"(?:\\.|[^"\\])*"/g, '""');
  return noStrings.includes("//") || noStrings.includes("/*");
}
