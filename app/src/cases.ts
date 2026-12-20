import { createHash } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { parseYaml, readYaml } from "./load.js";
import { verifyMessages } from "./messages.js";
import { SpecToolError, type SpecCase, type SpecClaim } from "./types.js";
import { asArray, embed, fill, hasKey, isMap } from "./util.js";

export function caseHash(row: Pick<SpecCase, "given" | "do" | "refuted_when" | "checked_by">): string {
  const payload = JSON.stringify({
    given: row.given,
    do: row.do,
    refuted_when: row.refuted_when,
    checked_by: row.checked_by,
  });
  return createHash("sha256").update(payload).digest("hex");
}

export function cases(featuresText: string): SpecCase[] {
  let doc: unknown;
  try {
    doc = parseYaml(featuresText);
  } catch (error) {
    throw new SpecToolError(error instanceof Error ? error.message : String(error));
  }
  if (!isMap(doc)) return [];
  return casesInDocument(doc).cases;
}

export function readSpec(dir: string): { cases: SpecCase[]; claims: SpecClaim[] } {
  const specDir = specDirectory(dir);
  const indexPath = path.join(specDir, "features", "index.yaml");
  if (!existsSync(indexPath)) throw new SpecToolError(fill(verifyMessages.noFeatures, { path: indexPath }));
  const index = readYaml(indexPath);
  if (!isMap(index)) throw new SpecToolError(fill(verifyMessages.noFeatures, { path: indexPath }));
  const claims: SpecClaim[] = [];
  const found: SpecCase[] = [];
  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const filePath = path.join(specDir, "features", embed(entry.file));
    if (!existsSync(filePath)) continue;
    const doc = readYaml(filePath);
    if (!isMap(doc)) continue;
    const part = casesInDocument(doc);
    claims.push(...part.claims);
    found.push(...part.cases);
  }
  return { cases: found, claims };
}

export function specDirectory(dir: string): string {
  const nested = path.join(dir, "spec");
  if (existsSync(nested) && statSync(nested).isDirectory()) return nested;
  return dir;
}

// A dotted id is P1.1. An underscore id is the same case, because a Python or
// Go function name cannot hold a dot: test_P1_1 and TestP1_1 are P1.1.
// P1_10 is P1.10. An id inside a longer word, such as fooP1_1 or P1_1extra, is not read.
export function caseIdsIn(name: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (id: string): void => {
    if (seen.has(id)) return;
    seen.add(id);
    found.push(id);
  };
  for (const match of name.matchAll(/(?<![A-Za-z0-9_])P\d+\.\d+(?!\d)/g)) add(match[0]);
  for (const match of name.matchAll(/(?<![A-Za-z0-9])P\d+_\d+(?![A-Za-z0-9_])|(?<![A-Za-z0-9_])TestP\d+_\d+(?![A-Za-z0-9_])/g)) {
    const token = match[0].startsWith("TestP") ? match[0].slice(4) : match[0];
    add(token.replace("_", "."));
  }
  return found;
}

function casesInDocument(doc: Record<string, unknown>): { cases: SpecCase[]; claims: SpecClaim[] } {
  const claims: SpecClaim[] = [];
  const found: SpecCase[] = [];
  for (const item of asArray(doc.items)) {
    if (!isMap(item)) continue;
    const claim = embed(item.id);
    const title = embed(item.title);
    if (claim !== "") claims.push({ id: claim, title });
    for (const row of asArray(item.cases)) {
      if (!isMap(row)) continue;
      const id = embed(row.id);
      if (id === "") continue;
      const specCase: SpecCase = {
        id,
        claim,
        title,
        given: embed(row.given),
        do: embed(row.do),
        refuted_when: embed(row.refuted_when),
        checked_by: embed(row.checked_by),
        hash: "",
      };
      if (hasKey(row, "threshold") && row.threshold !== null && row.threshold !== undefined) {
        specCase.threshold = embed(row.threshold);
      }
      specCase.hash = caseHash(specCase);
      found.push(specCase);
    }
  }
  return { cases: found, claims };
}

