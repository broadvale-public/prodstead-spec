import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { InitFile } from "./run.js";

export const SECTION_START = "<!-- prodstead-spec:start -->";
export const SECTION_END = "<!-- prodstead-spec:end -->";

const WINDSURF_MAX = 12000;

// names.core_skills. import-app is not here. It is only for the Prodstead layout.
const CORE_SKILLS = [
  "write-spec",
  "build-story",
  "write-tests",
  "write-script",
  "spec-from-app",
  "import-spec",
];

// names.skill_folder. Only SKILL.md is written.
const SKILL_DIR = ".prodstead-spec/skills";
const EXAMPLE_URL = "https://github.com/broadvale-public/prodstead-spec/tree/main/skills";
const REFERENCE_URL = "https://github.com/broadvale-public/prodstead-spec/blob/main/skills";

function skillFile(name: string): string {
  return `${SKILL_DIR}/${name}/SKILL.md`;
}

type Kind = "md" | "cursor" | "toml" | "copilot" | "windsurf";

type AgentSpec = {
  id: string;
  folder: string | null;
  files: string[];
  kind: Kind;
};

// Paths checked against each agent's docs on 19 Dec 2026.
// OpenCode docs want .opencode/commands/ for new files. names.yaml still says
// .opencode/command/, and that directory is still read, so both are written.
const AGENTS: AgentSpec[] = [
  { id: "agents-md", folder: null, files: ["AGENTS.md"], kind: "md" },
  { id: "claude-code", folder: ".claude", files: [".claude/commands/prodstead-spec.md"], kind: "md" },
  { id: "cursor", folder: ".cursor", files: [".cursor/rules/prodstead-spec.mdc"], kind: "cursor" },
  { id: "gemini-cli", folder: ".gemini", files: [".gemini/commands/prodstead-spec.toml"], kind: "toml" },
  { id: "github-copilot", folder: ".github", files: [".github/prompts/prodstead-spec.prompt.md"], kind: "copilot" },
  { id: "windsurf", folder: ".windsurf", files: [".windsurf/workflows/prodstead-spec.md"], kind: "windsurf" },
  { id: "cline", folder: ".clinerules", files: [".clinerules/prodstead-spec.md"], kind: "md" },
  { id: "kiro", folder: ".kiro", files: [".kiro/steering/prodstead-spec.md"], kind: "md" },
  { id: "roo-code", folder: ".roo", files: [".roo/commands/prodstead-spec.md"], kind: "md" },
  {
    id: "opencode",
    folder: ".opencode",
    files: [".opencode/command/prodstead-spec.md", ".opencode/commands/prodstead-spec.md"],
    kind: "md",
  },
];

export function knownAgent(id: string): boolean {
  return id === "all" || AGENTS.some((agent) => agent.id === id);
}

export function agentFiles(root: string, requested: string[]): InitFile[] {
  const picked = new Set<string>(["agents-md"]);
  if (requested.includes("all")) {
    for (const agent of AGENTS) picked.add(agent.id);
  } else {
    for (const id of requested) picked.add(id);
  }
  for (const agent of AGENTS) {
    if (agent.folder === null) continue;
    const folder = path.join(root, agent.folder);
    if (existsSync(folder) && statSync(folder).isDirectory()) picked.add(agent.id);
  }
  const skills = loadSkills();
  const full = steps(skills);
  const short = windsurfSteps();
  const files: InitFile[] = [];
  for (const agent of AGENTS) {
    if (!picked.has(agent.id)) continue;
    const body = agent.kind === "windsurf" && full.length > WINDSURF_MAX ? short : full;
    for (const file of agent.files) {
      const existing = readIfFile(path.join(root, file));
      files.push({ path: file, text: wrap(agent.kind, body, existing) });
    }
  }
  return files;
}

// Skill files belong to the tool. A second run replaces them.
// Examples and reference files stay in this repo. The written text names them by https URL.
export function skillFiles(): InitFile[] {
  const files: InitFile[] = [];
  for (const name of CORE_SKILLS) {
    const text = readSkill(name);
    if (text === null) continue;
    files.push({ path: skillFile(name), text });
  }
  return files;
}

function readIfFile(file: string): string | null {
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return readFileSync(file, "utf8");
}

function skillsRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const repo = path.resolve(here, "../../../../skills");
  const packed = path.resolve(here, "../../../skills");
  if (existsSync(path.join(repo, "write-spec/SKILL.md"))) return repo;
  return packed;
}

type SkillText = { path: string; text: string };

function loadSkills(): SkillText[] {
  const found: SkillText[] = [];
  for (const name of CORE_SKILLS) {
    const text = readSkill(name);
    if (text === null) continue;
    found.push({ path: skillFile(name), text });
  }
  return found;
}

function readSkill(name: string): string | null {
  const full = path.join(skillsRoot(), name, "SKILL.md");
  if (!existsSync(full) || !statSync(full).isFile()) return null;
  return publishSkill(name, readFileSync(full, "utf8"));
}

// The source names example/ and reference/ beside the skill, and skills/<name>/SKILL.md.
// Those paths exist in this repo. They are not copied into the builder's folder.
function publishSkill(name: string, text: string): string {
  let out = text;
  for (const skill of CORE_SKILLS) {
    const local = `skills/${skill}/SKILL.md`;
    const published = skillFile(skill);
    out = out.replaceAll(published, local);
    out = out.replaceAll(local, published);
  }
  const segment = "[A-Za-z0-9_-]+(?:\\.[A-Za-z0-9_-]+)*";
  out = out.replaceAll(
    new RegExp(`(?<![A-Za-z0-9_./-])reference\\/(${segment}(?:\\/${segment})*)`, "g"),
    `${REFERENCE_URL}/${name}/reference/$1`,
  );
  out = out.replaceAll(
    new RegExp(`(?<![A-Za-z0-9_./-])example\\/(${segment}(?:\\/${segment})*)`, "g"),
    `${EXAMPLE_URL}/${name}/example/$1`,
  );
  return out;
}

function steps(skills: SkillText[]): string {
  const lines = [...header(), ""];
  for (const skill of skills) {
    lines.push(`## ${skill.path}`, "", skill.text.trimEnd(), "");
  }
  return lines.join("\n");
}

function windsurfSteps(): string {
  return [
    ...header(),
    "",
    "This file stays under 12000 characters. The steps are in the skill files.",
    "",
    `1. Run prodstead-spec next, then build that story. The steps are in ${skillFile("build-story")}. Run prodstead-spec status to see the counts.`,
    `2. Write the spec with ${skillFile("write-spec")}, then run prodstead-spec check.`,
    "3. Write a change as spec/changes/<id>/ with change.yaml and claims.yaml. Run prodstead-spec check --change <id>, then prodstead-spec change apply <id>.",
    `4. Write a verifier script with ${skillFile("write-script")}, then run prodstead-spec verify.`,
    `5. Fill a pending test with the command tests. The steps are in ${skillFile("write-tests")}.`,
    `6. Write a spec from what the running app does with ${skillFile("spec-from-app")}.`,
    `7. Import an OpenSpec or a Spec Kit spec with ${skillFile("import-spec")}.`,
    "",
  ].join("\n");
}

function header(): string[] {
  return [
    "# prodstead-spec",
    "",
    "Commands:",
    "- prodstead-spec check",
    "- prodstead-spec verify",
    "- prodstead-spec tests",
    "- prodstead-spec next",
    "- prodstead-spec status",
    "- prodstead-spec change apply",
    "",
    `Work through the stories with ${skillFile("build-story")}.`,
    `Write a spec and a change with ${skillFile("write-spec")}.`,
    `Write a script with ${skillFile("write-script")}.`,
    `Fill a pending test with the command tests. The steps are in ${skillFile("write-tests")}.`,
    `Write a spec from what the running app does with ${skillFile("spec-from-app")}.`,
    `Import an OpenSpec or a Spec Kit spec with ${skillFile("import-spec")}.`,
  ];
}

function withSection(existing: string | null, body: string): string {
  const block = `${SECTION_START}\n${body.trim()}\n${SECTION_END}\n`;
  if (existing === null || existing.length === 0) return block;
  const start = existing.indexOf(SECTION_START);
  const end = existing.indexOf(SECTION_END);
  if (start !== -1 && end > start) {
    const after = existing.slice(end + SECTION_END.length).replace(/^\n/, "");
    return existing.slice(0, start) + block + after;
  }
  return existing.endsWith("\n") ? `${existing}${block}` : `${existing}\n${block}`;
}

function wrap(kind: Kind, body: string, existing: string | null): string {
  if (existing !== null) return withSection(existing, body);
  const section = withSection(null, body);
  if (kind === "cursor") {
    return [
      "---",
      "description: Write a prodstead spec, a change, a script and a pending test.",
      "globs:",
      "alwaysApply: true",
      "---",
      "",
      section,
    ].join("\n");
  }
  if (kind === "copilot") {
    return [
      "---",
      "name: prodstead-spec",
      "description: Write a prodstead spec, a change, a script and a pending test.",
      "---",
      "",
      section,
    ].join("\n");
  }
  if (kind === "toml") {
    const prompt = section.replaceAll('"""', '""\\"');
    return [
      'description = "Write a prodstead spec, a change, a script and a pending test."',
      "",
      'prompt = """',
      prompt.trimEnd(),
      '"""',
      "",
    ].join("\n");
  }
  return section;
}
