import { existsSync } from "node:fs";
import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, comma, embed, hasKey, isMap, rubyToI } from "../util.js";
import type { SpecError } from "../types.js";
import { builtInCheckedBy, builtInVagueWords, mergeListedWords } from "./lists.js";

const CASE_FIELDS = ["id", "given", "do", "refuted_when", "checked_by"];
const ITEM_KEYS = ["id", "action", "title", "proposition", "reason"];

export function validateFeatures(root: string, version: SpecVersion = 1): { errors: SpecError[]; ids: string[] } {
  const errors: SpecError[] = [];
  const ids: string[] = [];
  const rules = caseRules(root, errors, version);
  const index = loadYaml(path.join(root, "features", "index.yaml"), errors);
  const retiredNumbers: number[] = [];
  if (isMap(index) && version === 2) {
    for (const item of asArray(index.retired)) {
      const found = /^P(\d+)$/.exec(embed(item).trim());
      if (found?.[1] !== undefined) retiredNumbers.push(Number(found[1]));
    }
  }
  if (isMap(index)) {
    const checklist = isMap(index.checklist) ? index.checklist : undefined;
    if (version === 1 && (!checklist || checklist.stores_done !== false)) {
      errors.push(fault("features/index.yaml", "indexStoresDone"));
    }
    const order = index.order;
    if (!Array.isArray(order) || order.length === 0) errors.push(fault("features/index.yaml", "indexNoOrder"));
    for (const entry of asArray(order)) {
      if (!isMap(entry)) continue;
      const file = embed(entry.file);
      const doc = loadYaml(path.join(root, "features", file), errors);
      if (!isMap(doc)) continue;
      ids.push(...checkFeatureGroup(doc, file, rules, errors, rubyToI(entry.items), version));
    }
    const requiredFiles = version === 1 ? ["names.yaml", "plan.yaml"] : ["names.yaml"];
    for (const file of requiredFiles) {
      if (!existsSync(path.join(root, "features", file))) {
        errors.push(fault(`features/${file}`, "missingFeaturesFile", { file }));
      }
    }
  }

  if (ids.length !== new Set(ids).size) errors.push(fault("features", "duplicateClaimIds"));
  const numbers = ids.map((id) => /^P(\d+)$/.exec(id)?.[1]);
  if (ids.length === 0) {
    errors.push(fault("features", "noClaims"));
  } else if (numbers.some((value) => value === undefined)) {
    errors.push(fault("features", "claimIdShape"));
  } else {
    const ordered = numbers.map((value) => Number(value)).sort((a, b) => a - b);
    if (version === 2) {
      const retired = new Set(retiredNumbers);
      for (const value of ordered) {
        if (retired.has(value)) errors.push(fault("features", "claimRetired", { id: `P${value}` }));
      }
      const max = Math.max(0, ...ordered, ...retiredNumbers);
      const gap = Array.from({ length: max }, (_item, index) => index + 1).some((value) => !ordered.includes(value) && !retired.has(value));
      if (gap) errors.push(fault("features", "claimIdGaps", { max }));
    } else {
      const max = ordered[ordered.length - 1] ?? 0;
      const full = Array.from({ length: max }, (_item, index) => index + 1);
      if (ordered.length !== full.length || ordered.some((value, index) => value !== full[index])) {
        errors.push(fault("features", "claimIdGaps", { max }));
      }
    }
  }
  return { errors, ids };
}

export type CaseRuleLists = { checkers: string[]; vague: string[] };

export function checkFeatureGroup(
  doc: Record<string, unknown>,
  file: string,
  rules: CaseRuleLists,
  errors: SpecError[],
  expectedCount?: number,
  version: SpecVersion = 1,
): string[] {
  const ids: string[] = [];
  if (version === 1 && doc.render !== "checklist") errors.push(fault(file, "renderChecklist", { file }));
  if (version === 1 && doc.stores_done !== false) errors.push(fault(file, "groupStoresDone", { file }));
  const items = asArray(doc.items);
  if (expectedCount !== undefined && expectedCount !== items.length) {
    errors.push(fault(file, "itemCount", { file, actual: items.length, expected: expectedCount }));
  }
  for (const item of items) {
    if (!isMap(item)) continue;
    ids.push(embed(item.id));
    for (const key of ITEM_KEYS) {
      if (embed(item[key]).trim() === "") errors.push(fault(file, "itemMissing", { file, id: embed(item.id), key }));
    }
    if (hasKey(item, "refuted_if")) errors.push(fault(file, "itemRefutedIf", { file, id: embed(item.id) }));
    validateCases(file, item, rules.checkers, rules.vague, errors);
    for (const key of ["done", "implemented", "status"]) {
      if (hasKey(item, key)) errors.push(fault(file, "itemBuildState", { file, id: embed(item.id), key }));
    }
  }
  return ids;
}

function caseRules(root: string, errors: SpecError[], version: SpecVersion): CaseRuleLists {
  if (version === 2) return caseRulesV2(root, errors);
  const filePath = path.join(root, "features", "names.yaml");
  if (!existsSync(filePath)) return { checkers: [], vague: [] };
  const names = loadYaml(filePath, errors);
  const block = isMap(names) && isMap(names.names) ? names.names.cases : undefined;
  if (!isMap(block)) {
    errors.push(fault("features/names.yaml", "noNamesCases"));
    return { checkers: [], vague: [] };
  }
  const checkers = asArray(block.checked_by).map((item) => embed(item));
  const vague = asArray(block.vague_words).map((item) => embed(item).toLowerCase());
  if (checkers.length === 0) errors.push(fault("features/names.yaml", "checkersEmpty"));
  if (vague.length === 0) errors.push(fault("features/names.yaml", "vagueEmpty"));
  return { checkers, vague };
}

function caseRulesV2(root: string, errors: SpecError[]): CaseRuleLists {
  const checkers = [...builtInCheckedBy];
  const vague = builtInVagueWords.map((word) => word.toLowerCase());
  const filePath = path.join(root, "features", "names.yaml");
  if (!existsSync(filePath)) return { checkers, vague };
  const names = loadYaml(filePath, errors);
  const block = isMap(names) && isMap(names.names) ? names.names.cases : undefined;
  if (!isMap(block)) return { checkers, vague };
  let checkerList = checkers;
  if (hasKey(block, "checked_by")) {
    const listed = asArray(block.checked_by).map((item) => embed(item)).filter((item) => item !== "");
    if (listed.length === 0) errors.push(fault("features/names.yaml", "checkersEmpty"));
    else checkerList = listed;
  }
  let vagueList = vague;
  if (hasKey(block, "vague_words")) {
    const listed = asArray(block.vague_words).map((item) => embed(item));
    const merged = mergeListedWords(builtInVagueWords, listed);
    for (const word of merged.removed) {
      errors.push(fault("features/names.yaml", "vagueRemoved", { word }));
    }
    vagueList = merged.words;
  }
  return { checkers: checkerList, vague: vagueList };
}

function validateCases(
  file: string,
  item: Record<string, unknown>,
  checkers: string[],
  vague: string[],
  errors: SpecError[],
): void {
  const claim = embed(item.id);
  const cases = item.cases;
  if (!Array.isArray(cases) || cases.length === 0) {
    errors.push(fault(file, "noCases", { file, claim }));
    return;
  }
  cases.forEach((row, index) => {
    const expected = `${claim}.${index + 1}`;
    if (!isMap(row)) {
      errors.push(fault(file, "notACase", { file, expected }));
      return;
    }
    if (embed(row.id) !== expected) errors.push(fault(file, "caseId", { file, id: embed(row.id), expected }));
    for (const key of CASE_FIELDS) {
      if (embed(row[key]).trim() === "") errors.push(fault(file, "caseMissing", { file, expected, key }));
    }
    const extra = Object.keys(row).filter((key) => !CASE_FIELDS.includes(key) && key !== "threshold");
    if (extra.length > 0) errors.push(fault(file, "caseUnknownFields", { file, expected, fields: comma(extra) }));
    const by = embed(row.checked_by);
    if (by !== "" && !checkers.includes(by)) {
      errors.push(fault(file, "caseChecker", { file, expected, by, checkers: comma(checkers) }));
    }
    const words = embed(row.refuted_when).toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
    const used: string[] = [];
    for (const word of words) {
      if (vague.includes(word) && !used.includes(word)) used.push(word);
    }
    if (used.length > 0) {
      errors.push(fault(file, "caseVague", { file, expected, words: comma(used) }));
    }
    if (hasKey(row, "threshold") && !/\d/.test(embed(row.threshold))) {
      errors.push(fault(file, "caseThreshold", { file, expected }));
    }
  });
}
