// Maps each spec file kind to its schema. Patterns do not overlap, so one file
// gets one schema. The !(name) form is the minimatch extglob the YAML language
// server uses: it matches the rest of the name and skips the listed names.

const SCHEMA_ROOT = "node_modules/prodstead-spec/schemas/";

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

export function yamlSchemas(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of SPEC_SCHEMA_GLOBS) out[SCHEMA_ROOT + row.file] = row.glob;
  return out;
}

// Returns the settings text to write, or the lines to print when the current
// file is not plain JSON. It does not read or write a file.
export function planEditorSettings(existing: string | null): EditorPlan {
  const schemas = yamlSchemas();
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
