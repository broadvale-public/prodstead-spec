import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyClaims, overlayChange } from "./claims.js";
import { check } from "../check/run.js";
import type { SpecError } from "../types.js";

export type ApplyFile = {
  path: string;
  text: string;
};

export type ApplyResult = {
  files: ApplyFile[];
  archive: string;
  errors: SpecError[];
};

export function applyChange(targetInput: string, id: string): ApplyResult {
  const target = path.resolve(targetInput);
  const specDir = specDirOf(target);
  const changeYaml = path.join(specDir, "changes", id, "change.yaml");
  if (!existsSync(changeYaml)) {
    return { files: [], archive: "", errors: [{ file: changeYaml, code: "missing_path", message: `missing ${changeYaml}` }] };
  }
  const changeText = readFileSync(changeYaml, "utf8");
  if (/^status:\s*applied\s*$/m.test(changeText)) {
    return {
      files: [],
      archive: "",
      errors: [{ file: `changes/${id}/change.yaml`, code: "already_applied", message: `change ${id} is already applied` }],
    };
  }
  const checked = check(target, { change: id });
  if (checked.errors.length > 0) return { files: [], archive: "", errors: checked.errors };

  const version = nextVersion(specDir);
  const stage = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  const specTmp = path.join(stage, "spec");
  try {
    cpSync(specDir, specTmp, { recursive: true });
    const changeDir = path.join(specTmp, "changes", id);
    overlayChange(changeDir, specTmp);
    const errors: SpecError[] = [];
    applyClaims(specTmp, changeDir, errors);
    if (errors.length > 0) return { files: [], archive: "", errors };

    const writes: ApplyFile[] = [];
    for (const rel of filesUnder(specTmp)) {
      if (rel === "changes" || rel.startsWith(`changes${path.sep}`)) continue;
      if (rel === "archive" || rel.startsWith(`archive${path.sep}`)) continue;
      const next = readFileSync(path.join(specTmp, rel), "utf8");
      const livePath = path.join(specDir, rel);
      const previous = existsSync(livePath) ? readFileSync(livePath, "utf8") : null;
      if (previous === next) continue;
      if (previous !== null) writes.push({ path: posix(path.join("archive", version, rel)), text: previous });
      writes.push({ path: posix(rel), text: next });
    }
    writes.push({ path: posix(path.join("changes", id, "change.yaml")), text: markApplied(changeText, version) });
    return { files: writes, archive: version, errors: [] };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function posix(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function specDirOf(target: string): string {
  const nested = path.join(target, "spec");
  if (existsSync(nested) && statSync(nested).isDirectory()) return nested;
  return target;
}

function nextVersion(specDir: string): string {
  const archive = path.join(specDir, "archive");
  let max = 0;
  if (existsSync(archive) && statSync(archive).isDirectory()) {
    for (const name of readdirSync(archive)) {
      const match = /^v(\d+)$/.exec(name);
      if (match?.[1] !== undefined) max = Math.max(max, Number(match[1]));
    }
  }
  return `v${String(max + 1).padStart(3, "0")}`;
}

function markApplied(text: string, version: string): string {
  let next = text.replace(/^status:.*$/m, "status: applied");
  if (/^archive:/m.test(next)) next = next.replace(/^archive:.*$/m, `archive: ${version}`);
  else next = next.replace(/^status: applied$/m, `status: applied\narchive: ${version}`);
  if (!next.endsWith("\n")) next += "\n";
  return next;
}

function filesUnder(dir: string, base = dir): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === ".DS_Store") continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) found.push(...filesUnder(full, base));
    else if (statSync(full).isFile()) found.push(path.relative(base, full));
  }
  return found;
}
