import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { agentFiles, skillFiles } from "./agents.js";
import { planEditorSettings } from "./editor.js";
import { sampleFiles } from "./sample.js";

export type InitFile = { path: string; text: string };

export type InitPlan = { files: InitFile[]; error?: string; notes?: string[] };

const GITIGNORE_LINE = ".prodstead/";
const SETTINGS = ".vscode/settings.json";

export type InitOptions = { agents?: string[]; editorOnly?: boolean; ci?: boolean };

const CI_WORKFLOW = ".github/workflows/prodstead-spec.yml";
const CI_NOTE = "Edit the test command and the result file path in .github/workflows/prodstead-spec.yml. They are placeholders.";

// Returns the files to write. It writes nothing.
export function planInit(dir: string, options: InitOptions = {}): InitPlan {
  const root = path.resolve(dir);
  if (options.ci) return finish(root, planCi(root));
  const editor = planEditorSettings(readSettings(root), root);
  if (options.editorOnly) {
    return finish(root, {
      files: editor.text === undefined ? [] : [{ path: SETTINGS, text: editor.text }],
      notes: editor.print === undefined ? [] : [editor.print],
    });
  }
  const withSpec = existsSync(path.join(root, "spec"));
  if (withSpec && options.agents === undefined) {
    return { files: [], error: "spec/ already exists" };
  }
  const files: Record<string, string> = {};
  if (!withSpec) {
    const name = path.basename(root);
    Object.assign(files, sampleFiles(name));
    files[".gitignore"] = gitignore(root);
    if (editor.text !== undefined) files[SETTINGS] = editor.text;
  }
  for (const file of agentFiles(root, options.agents ?? [])) files[file.path] = file.text;
  for (const file of skillFiles()) files[file.path] = file.text;
  return finish(root, {
    files: Object.entries(files).map(([file, text]) => ({ path: file, text })),
    notes: !withSpec && editor.print !== undefined ? [editor.print] : [],
  });
}

// An older init wrote skills/ at the top. Leave it. Say once that it can be removed.
function finish(root: string, plan: InitPlan): InitPlan {
  if (plan.error) return plan;
  const folder = path.join(root, "skills");
  if (!existsSync(folder) || !statSync(folder).isDirectory()) return plan;
  return { ...plan, notes: [...(plan.notes ?? []), "skills/ at the top can be removed."] };
}

function planCi(root: string): InitPlan {
  if (existsSync(path.join(root, CI_WORKFLOW))) return { files: [], error: `${CI_WORKFLOW} already exists` };
  const own = ownPackage();
  if (own.error) return { files: [], error: own.error };
  return { files: [{ path: CI_WORKFLOW, text: ciWorkflow(own.repo, own.version) }], notes: [CI_NOTE] };
}

function ciWorkflow(repo: string, version: string): string {
  return [
    "name: prodstead-spec",
    "",
    "on:",
    "  push:",
    "  pull_request:",
    "",
    "jobs:",
    "  check:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - uses: actions/checkout@v4",
    "      - uses: actions/setup-node@v4",
    "        with:",
    "          node-version: 22",
    "      - name: Test",
    "        # placeholder: edit this command. Init does not know the project's test runner.",
    "        run: npm test",
    "      - name: Check and verify",
    `        uses: ${repo}/.github/actions/prodstead-spec@v${version}`,
    "        with:",
    "          app: .",
    "          # placeholder: edit this path. Init does not know the result file path.",
    "          results: test-results/junit.xml",
    "",
  ].join("\n");
}

function ownPackage(): { version: string; repo: string; error?: string } {
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../package.json");
  let pkg: { version?: unknown; repository?: unknown };
  try {
    pkg = JSON.parse(readFileSync(file, "utf8")) as { version?: unknown; repository?: unknown };
  } catch {
    return { version: "", repo: "", error: "package version is missing" };
  }
  const version = typeof pkg.version === "string" ? pkg.version : "";
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { version: "", repo: "", error: "package version is missing" };
  const repo = repoSlug(pkg.repository);
  if (repo === "") return { version: "", repo: "", error: "package repo is missing" };
  return { version, repo };
}

function repoSlug(repository: unknown): string {
  let url = "";
  if (typeof repository === "string") url = repository;
  else if (typeof repository === "object" && repository !== null && "url" in repository) {
    const value = repository.url;
    if (typeof value === "string") url = value;
  }
  const match = url.match(/github\.com[:/]([^/]+)\/([^/#?\s]+?)(?:\.git)?$/);
  if (!match || match[1] === undefined || match[2] === undefined) return "";
  return `${match[1]}/${match[2]}`;
}

function readSettings(root: string): string | null {
  const file = path.join(root, SETTINGS);
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return readFileSync(file, "utf8");
}

function gitignore(root: string): string {
  const file = path.join(root, ".gitignore");
  if (!existsSync(file) || !statSync(file).isFile()) return `${GITIGNORE_LINE}\n`;
  const text = readFileSync(file, "utf8");
  if (text.split("\n").some((line) => line.trim() === GITIGNORE_LINE)) return text;
  if (text === "") return `${GITIGNORE_LINE}\n`;
  return text.endsWith("\n") ? `${text}${GITIGNORE_LINE}\n` : `${text}\n${GITIGNORE_LINE}\n`;
}
