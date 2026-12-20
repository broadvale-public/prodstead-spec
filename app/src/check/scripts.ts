import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { readSpec } from "../cases.js";
import { checkWarnings, fault } from "../messages.js";
import { assertionTexts, textHoldsSentence } from "../scripts/assert.js";
import { scriptHash } from "../scripts/hash.js";
import { loadScript } from "../scripts/read.js";
import type { SpecError } from "../types.js";
import { fill } from "../util.js";

const SCRIPT_FILE = /^P\d+\.\d+\.yaml$/;

export function checkScripts(root: string, list: boolean): { errors: SpecError[]; warnings: string[] } {
  const dir = path.join(root, "verify");
  const errors: SpecError[] = [];
  const warnings: string[] = [];
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { errors, warnings };
  let byId = new Map<string, { given: string; do: string; refuted_when: string; checked_by: string }>();
  try {
    byId = new Map(readSpec(root).cases.map((item) => [item.id, item]));
  } catch {
    byId = new Map();
  }
  const names = readdirSync(dir).filter((name) => SCRIPT_FILE.test(name)).sort();
  for (const name of names) {
    const id = name.slice(0, -".yaml".length);
    const rel = path.join("verify", name);
    const specCase = byId.get(id);
    if (specCase === undefined) {
      errors.push(fault(rel, "scriptUnknown", { id }));
      continue;
    }
    const loaded = loadScript(path.join(dir, name));
    if ("error" in loaded) {
      if (list) warnings.push(fill(checkWarnings.scriptUnreadable, { id, detail: loaded.error }));
      continue;
    }
    if (assertionTexts(loaded.script.assert).some((text) => textHoldsSentence(text, specCase.refuted_when))) {
      errors.push(fault(rel, "scriptCaseSentence", { id }));
    }
    if (list && loaded.script.hash !== scriptHash(specCase)) warnings.push(fill(checkWarnings.scriptStale, { id }));
  }
  return { errors, warnings };
}
