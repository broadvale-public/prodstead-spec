import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { stringify } from "yaml";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import type { SpecError } from "../types.js";
import { asArray, embed, hasKey, isMap } from "../util.js";

const CLAIM_KEYS = ["id", "action", "title", "proposition", "reason"];
const ACTIONS = ["add", "change", "remove"];
const WORKING = [".merged", "preview", "screenshots"];

export function overlayChange(changeDir: string, dest: string): void {
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(changeDir, full);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!statSync(full).isFile()) continue;
      if (rel === "change.yaml" || rel === "claims.yaml" || path.basename(rel) === ".DS_Store") continue;
      if (WORKING.includes(rel.split(path.sep)[0] ?? "")) continue;
      const target = path.join(dest, rel);
      mkdirSync(path.dirname(target), { recursive: true });
      cpSync(full, target);
    }
  };
  walk(changeDir);
}

export function applyClaims(specDir: string, changeDir: string, errors: SpecError[]): void {
  const filePath = path.join(changeDir, "claims.yaml");
  if (!existsSync(filePath)) return;
  const doc = loadYaml(filePath, errors);
  if (doc === null) return;
  const where = "claims.yaml";
  if (!isMap(doc) || !Array.isArray(doc.items)) {
    errors.push(fault(where, "claimsRow", { path: where, detail: "is not a list of claims" }));
    return;
  }
  const groups = groupFiles(specDir, errors);
  for (const row of doc.items) {
    if (!isMap(row)) {
      errors.push(fault(where, "claimsRow", { path: where, detail: "has a row that is not a claim" }));
      continue;
    }
    const id = embed(row.id).trim();
    const action = embed(row.action).trim();
    const group = embed(row.group).trim();
    if (!/^P\d+$/.test(id)) {
      errors.push(fault(where, "claimsRow", { path: where, detail: "has a row with no claim id" }));
      continue;
    }
    if (!ACTIONS.includes(action)) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} needs an action of add, change or remove` }));
      continue;
    }
    if (group === "") {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} needs a group` }));
      continue;
    }
    const rel = groups.get(group);
    if (rel === undefined) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} names unknown group ${group}` }));
      continue;
    }
    const full = path.join(specDir, "features", rel);
    if (!existsSync(full)) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} names missing file ${rel}` }));
      continue;
    }
    const text = readFileSync(full, "utf8");
    if (action === "remove") {
      const next = replaceClaimText(text, id, null);
      if (!next.found) {
        errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} is not in ${rel}` }));
        continue;
      }
      writeFileSync(full, next.text);
      continue;
    }
    const body = claimBody(row);
    if (body === null) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} needs the whole claim` }));
      continue;
    }
    const ordered = orderedClaim(body, id, action);
    const present = claimPresent(text, id);
    if (action === "add" && present) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} is already in ${rel}` }));
      continue;
    }
    if (action === "change" && !present) {
      errors.push(fault(where, "claimsRow", { path: where, detail: `claim ${id} is not in ${rel}` }));
      continue;
    }
    const indent = claimIndent(text);
    const rendered = renderClaim(ordered, indent);
    const next = replaceClaimText(text, id, rendered);
    writeFileSync(full, next.text);
  }
}

function groupFiles(specDir: string, errors: SpecError[]): Map<string, string> {
  const found = new Map<string, string>();
  const index = loadYaml(path.join(specDir, "features", "index.yaml"), errors);
  if (!isMap(index)) return found;
  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const id = embed(entry.id).trim();
    const file = embed(entry.file).trim();
    if (id !== "" && file !== "") found.set(id, file);
  }
  return found;
}

function claimBody(row: Record<string, unknown>): Record<string, unknown> | null {
  if (isMap(row.claim)) return row.claim;
  if (hasKey(row, "title") || hasKey(row, "proposition") || hasKey(row, "cases")) {
    const copy: Record<string, unknown> = { ...row };
    delete copy.group;
    return copy;
  }
  return null;
}

function orderedClaim(raw: Record<string, unknown>, id: string, action: string): Record<string, unknown> {
  const out: Record<string, unknown> = { id, action };
  for (const key of CLAIM_KEYS) {
    if (key === "id" || key === "action") continue;
    if (hasKey(raw, key)) out[key] = raw[key];
  }
  for (const key of Object.keys(raw)) {
    if (key === "cases" || CLAIM_KEYS.includes(key) || key === "group") continue;
    out[key] = raw[key];
  }
  if (hasKey(raw, "cases")) out.cases = raw.cases;
  return out;
}

function claimPresent(text: string, id: string): boolean {
  return new RegExp(`^\\s*- id: ${id}\\s*$`, "m").test(text);
}

function claimIndent(text: string): number {
  const match = /^\s*- id: P\d+\s*$/m.exec(text);
  if (match === null) return 2;
  return match[0].length - match[0].trimStart().length;
}

function renderClaim(claim: Record<string, unknown>, indent: number): string[] {
  const dumped = stringify(claim, { indent: 2, lineWidth: 0 }).trimEnd();
  const pad = " ".repeat(indent);
  return dumped.split("\n").map((line, index) => {
    if (line === "") return "";
    if (index === 0) return `${pad}- ${line}`;
    return `${pad}  ${line}`;
  });
}

export function replaceClaimText(
  text: string,
  id: string,
  rendered: string[] | null,
): { text: string; found: boolean } {
  const ended = text.endsWith("\n");
  const lines = text.split("\n");
  if (ended && lines[lines.length - 1] === "") lines.pop();
  const starts: Array<{ index: number; id: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(\s*)- id: (P\d+)\s*$/.exec(lines[i] ?? "");
    if (match?.[2] !== undefined) starts.push({ index: i, id: match[2] });
  }
  const pos = starts.findIndex((row) => row.id === id);
  if (rendered === null) {
    if (pos < 0) return { text, found: false };
    const start = starts[pos]?.index ?? 0;
    const end = starts[pos + 1]?.index ?? lines.length;
    lines.splice(start, end - start);
  } else if (pos < 0) {
    const number = Number(id.slice(1));
    let at = lines.length;
    for (const row of starts) {
      if (Number(row.id.slice(1)) > number) {
        at = row.index;
        break;
      }
    }
    lines.splice(at, 0, ...rendered);
  } else {
    const start = starts[pos]?.index ?? 0;
    const end = starts[pos + 1]?.index ?? lines.length;
    lines.splice(start, end - start, ...rendered);
  }
  let next = lines.join("\n");
  if (ended) next += "\n";
  return { text: next, found: pos >= 0 };
}
