import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parse } from "yaml";
import { formatOf, type SpecVersion } from "../format.js";
import { checkNotes, checkWarnings, fault } from "../messages.js";
import { SpecToolError, type SpecError } from "../types.js";
import { asArray, embed, fill, isMap, normalizeYaml, relocate } from "../util.js";
import { validateArchitecture } from "./architecture.js";
import { validateDesign } from "./design.js";
import { validateEpics } from "./epics.js";
import { validateFeatures } from "./features.js";
import { validateIdea } from "./idea.js";
import { validateMilestones } from "./milestones.js";
import { validateResearch } from "./research.js";
import { validateRuntime } from "./runtime.js";
import { validateStories } from "./stories.js";
import { validateUi } from "./ui.js";

const LAYOUT_TOP = ["spec", "app", "runtime.yaml", "business", "README.md", "CLAUDE.md", "AGENTS.md", ".gitignore"];
const REPO_FILES = ["LICENSE"];
const WORKING = [".merged", "preview", "screenshots"];
const SKIP_COPY = ["changes", "archive"];

export type CheckResult = {
  errors: SpecError[];
  warnings: string[];
  notes: string[];
  target: string;
};

export function check(targetInput: string, options?: { change?: string; addon?: string }): CheckResult {
  const target = path.resolve(targetInput);
  if (!existsSync(target) || !statSync(target).isDirectory()) {
    throw new SpecToolError(`not a directory: ${target}`);
  }
  const located = locate(target);
  const errors: SpecError[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const version = specVersion(located.specDir, options?.change);
  const checkRuntime = version === 1 || options?.addon === "prodstead";
  if (located.appDir) layoutAndRuntime(located.appDir, errors, warnings, checkRuntime);

  const tmp = mkdtempSync(path.join(tmpdir(), "prodstead-spec-"));
  try {
    for (const name of readdirSync(located.specDir)) {
      if (SKIP_COPY.includes(name)) continue;
      cpSync(path.join(located.specDir, name), path.join(tmp, name), { recursive: true });
    }
    if (options?.change) {
      const changeDir = path.join(located.specDir, "changes", options.change);
      if (existsSync(changeDir) && statSync(changeDir).isDirectory()) {
        overlay(changeDir, tmp);
        notes.push(fill(checkNotes.overlaid, { id: options.change }));
      } else {
        errors.push(fault(changeDir, "missingPath", { path: changeDir }));
      }
    }

    const found = formatOf(peek(path.join(tmp, "idea.yaml")));
    const version: SpecVersion = "unknown" in found ? 1 : found.version;
    if ("unknown" in found) errors.push(fault("idea.yaml", "unknownFormat", { format: found.unknown }));

    errors.push(...validateResearch(tmp));
    errors.push(...validateIdea(tmp, version));
    const features = validateFeatures(tmp, version);
    errors.push(...features.errors);
    let milestones = 0;
    let epics = 0;
    let stories = 0;
    if (existsSync(path.join(tmp, "milestones")) && statSync(path.join(tmp, "milestones")).isDirectory()) {
      const milestoneResult = validateMilestones(tmp, features.ids, version);
      errors.push(...milestoneResult.errors);
      milestones = milestoneResult.count;
      const epicResult = validateEpics(tmp, version);
      errors.push(...epicResult.errors);
      epics = epicResult.count;
      const storyResult = validateStories(tmp);
      errors.push(...storyResult.errors);
      stories = storyResult.count;
    } else {
      notes.push(checkNotes.stopped);
    }
    notes.push(fill(checkNotes.counts, {
      claims: features.ids.length,
      cases: countCases(tmp),
      milestones,
      epics,
      stories,
    }));
    const stages: Array<[string, string, (root: string, version: SpecVersion) => SpecError[]]> = [
      ["design", "design.yaml", validateDesign],
      ["architecture", "architecture.yaml", validateArchitecture],
      ["ui", "ui.yaml", validateUi],
    ];
    for (const [stage, file, fn] of stages) {
      if (existsSync(path.join(tmp, "design", file)) && statSync(path.join(tmp, "design", file)).isFile()) {
        errors.push(...fn(tmp, version));
      } else {
        notes.push(fill(checkNotes.skipped, { stage, file }));
      }
    }
    return {
      errors: relocate(errors, tmp),
      warnings,
      notes,
      target: located.appDir ?? located.specDir,
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function locate(target: string): { appDir: string | null; specDir: string } {
  const nested = path.join(target, "spec");
  if (existsSync(nested) && statSync(nested).isDirectory()) return { appDir: target, specDir: nested };
  if (path.basename(target) === "spec") return { appDir: path.dirname(target), specDir: target };
  return { appDir: null, specDir: target };
}

function specVersion(specDir: string, change?: string): SpecVersion {
  let ideaPath = path.join(specDir, "idea.yaml");
  if (change) {
    const over = path.join(specDir, "changes", change, "idea.yaml");
    if (existsSync(over)) ideaPath = over;
  }
  const found = formatOf(peek(ideaPath));
  return "unknown" in found ? 1 : found.version;
}

function layoutAndRuntime(appDir: string, errors: SpecError[], warnings: string[], checkRuntime: boolean): void {
  const allowed = checkRuntime ? LAYOUT_TOP : LAYOUT_TOP.filter((name) => name !== "runtime.yaml");
  const repoTop = existsSync(path.join(appDir, ".git"));
  const extra = readdirSync(appDir)
    .filter((name) => !allowed.includes(name) && !name.startsWith(".") && !(repoTop && REPO_FILES.includes(name)))
    .sort();
  if (extra.length > 0) warnings.push(fill(checkWarnings.layout, { dir: appDir, names: extra.join(", ") }));
  const app = path.join(appDir, "app");
  if (!existsSync(app) || !statSync(app).isDirectory()) warnings.push(checkWarnings.noApp);
  if (!checkRuntime) return;
  const runtime = path.join(appDir, "runtime.yaml");
  if (existsSync(runtime) && statSync(runtime).isFile()) errors.push(...validateRuntime(runtime));
  else warnings.push(checkWarnings.noRuntime);
}

function overlay(changeDir: string, tmp: string): void {
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(changeDir, full);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!statSync(full).isFile()) continue;
      if (rel === "change.yaml" || path.basename(rel) === ".DS_Store") continue;
      if (WORKING.includes(rel.split(path.sep)[0] ?? "")) continue;
      const dest = path.join(tmp, rel);
      mkdirSync(path.dirname(dest), { recursive: true });
      cpSync(full, dest);
    }
  };
  walk(changeDir);
}

function countCases(root: string): number {
  const index = peek(path.join(root, "features", "index.yaml"));
  if (!isMap(index)) return 0;
  let cases = 0;
  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const doc = peek(path.join(root, "features", embed(entry.file)));
    if (!isMap(doc)) continue;
    for (const item of asArray(doc.items)) {
      if (isMap(item)) cases += asArray(item.cases).length;
    }
  }
  return cases;
}

function peek(filePath: string): unknown {
  try {
    const text = readFileSync(filePath, "utf8");
    if (text.trim() === "") return null;
    const doc = normalizeYaml(parse(text, { schema: "yaml-1.1" }));
    if (doc === null || doc === undefined || doc === false) return null;
    return doc;
  } catch {
    return null;
  }
}
