import { existsSync } from "node:fs";
import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, comma, embed, fill, hasKey, isMap, rubyToI } from "../util.js";

const CASE_FIELDS = ["id", "given", "do", "refuted_when", "checked_by"];
const ITEM_KEYS = ["id", "action", "title", "proposition", "reason"];

export function validateFeatures(root: string): { errors: string[]; ids: string[] } {
  const errors: string[] = [];
  const ids: string[] = [];
  const rules = caseRules(root, errors);
  const index = loadYaml(path.join(root, "features", "index.yaml"), errors);
  if (isMap(index)) {
    const checklist = isMap(index.checklist) ? index.checklist : undefined;
    if (!checklist || checklist.stores_done !== false) errors.push(checkMessages.indexStoresDone);
    const order = index.order;
    if (!Array.isArray(order) || order.length === 0) errors.push(checkMessages.indexNoOrder);
    for (const entry of asArray(order)) {
      if (!isMap(entry)) continue;
      const file = embed(entry.file);
      const doc = loadYaml(path.join(root, "features", file), errors);
      if (!isMap(doc)) continue;
      if (doc.render !== "checklist") errors.push(fill(checkMessages.renderChecklist, { file }));
      if (doc.stores_done !== false) errors.push(fill(checkMessages.groupStoresDone, { file }));
      const items = asArray(doc.items);
      if (rubyToI(entry.items) !== items.length) {
        errors.push(fill(checkMessages.itemCount, { file, actual: items.length, expected: rubyToI(entry.items) }));
      }
      for (const item of items) {
        if (!isMap(item)) continue;
        ids.push(embed(item.id));
        for (const key of ITEM_KEYS) {
          if (embed(item[key]).trim() === "") errors.push(fill(checkMessages.itemMissing, { file, id: embed(item.id), key }));
        }
        if (hasKey(item, "refuted_if")) errors.push(fill(checkMessages.itemRefutedIf, { file, id: embed(item.id) }));
        validateCases(file, item, rules.checkers, rules.vague, errors);
        for (const key of ["done", "implemented", "status"]) {
          if (hasKey(item, key)) errors.push(fill(checkMessages.itemBuildState, { file, id: embed(item.id), key }));
        }
      }
    }
    for (const file of ["names.yaml", "plan.yaml"]) {
      if (!existsSync(path.join(root, "features", file))) {
        errors.push(fill(checkMessages.missingFeaturesFile, { file }));
      }
    }
  }

  if (ids.length !== new Set(ids).size) errors.push(checkMessages.duplicateClaimIds);
  const numbers = ids.map((id) => /^P(\d+)$/.exec(id)?.[1]);
  if (ids.length === 0) {
    errors.push(checkMessages.noClaims);
  } else if (numbers.some((value) => value === undefined)) {
    errors.push(checkMessages.claimIdShape);
  } else {
    const ordered = numbers.map((value) => Number(value)).sort((a, b) => a - b);
    const max = ordered[ordered.length - 1] ?? 0;
    const full = Array.from({ length: max }, (_item, index) => index + 1);
    if (ordered.length !== full.length || ordered.some((value, index) => value !== full[index])) {
      errors.push(fill(checkMessages.claimIdGaps, { max }));
    }
  }
  return { errors, ids };
}

function caseRules(root: string, errors: string[]): { checkers: string[]; vague: string[] } {
  const filePath = path.join(root, "features", "names.yaml");
  if (!existsSync(filePath)) return { checkers: [], vague: [] };
  const names = loadYaml(filePath, errors);
  const block = isMap(names) && isMap(names.names) ? names.names.cases : undefined;
  if (!isMap(block)) {
    errors.push(checkMessages.noNamesCases);
    return { checkers: [], vague: [] };
  }
  const checkers = asArray(block.checked_by).map((item) => embed(item));
  const vague = asArray(block.vague_words).map((item) => embed(item).toLowerCase());
  if (checkers.length === 0) errors.push(checkMessages.checkersEmpty);
  if (vague.length === 0) errors.push(checkMessages.vagueEmpty);
  return { checkers, vague };
}

function validateCases(
  file: string,
  item: Record<string, unknown>,
  checkers: string[],
  vague: string[],
  errors: string[],
): void {
  const claim = embed(item.id);
  const cases = item.cases;
  if (!Array.isArray(cases) || cases.length === 0) {
    errors.push(fill(checkMessages.noCases, { file, claim }));
    return;
  }
  cases.forEach((row, index) => {
    const expected = `${claim}.${index + 1}`;
    if (!isMap(row)) {
      errors.push(fill(checkMessages.notACase, { file, expected }));
      return;
    }
    if (embed(row.id) !== expected) errors.push(fill(checkMessages.caseId, { file, id: embed(row.id), expected }));
    for (const key of CASE_FIELDS) {
      if (embed(row[key]).trim() === "") errors.push(fill(checkMessages.caseMissing, { file, expected, key }));
    }
    const extra = Object.keys(row).filter((key) => !CASE_FIELDS.includes(key) && key !== "threshold");
    if (extra.length > 0) errors.push(fill(checkMessages.caseUnknownFields, { file, expected, fields: comma(extra) }));
    const by = embed(row.checked_by);
    if (by !== "" && !checkers.includes(by)) {
      errors.push(fill(checkMessages.caseChecker, { file, expected, by, checkers: comma(checkers) }));
    }
    const words = embed(row.refuted_when).toLowerCase().match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
    const used: string[] = [];
    for (const word of words) {
      if (vague.includes(word) && !used.includes(word)) used.push(word);
    }
    if (used.length > 0) {
      errors.push(fill(checkMessages.caseVague, { file, expected, words: comma(used) }));
    }
    if (hasKey(row, "threshold") && !/\d/.test(embed(row.threshold))) {
      errors.push(fill(checkMessages.caseThreshold, { file, expected }));
    }
  });
}
