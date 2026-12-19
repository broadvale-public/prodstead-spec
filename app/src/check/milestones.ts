import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, blank, embed, fill, hasKey, isMap } from "../util.js";
import { validateFeatures } from "./features.js";

export type ClaimKind = "whole" | "part";

export function validateMilestones(
  root: string,
  claimIds?: string[],
): { errors: string[]; seen: Map<string, ClaimKind[]>; count: number } {
  const errors: string[] = [];
  let known = claimIds;
  if (known === undefined) {
    const features = validateFeatures(root);
    errors.push(...features.errors);
    known = features.ids;
  }
  const seen = new Map<string, ClaimKind[]>();
  const index = loadYaml(path.join(root, "milestones", "index.yaml"), errors);
  if (!isMap(index)) return { errors, seen, count: 0 };

  if (index.stores_done !== false) errors.push(checkMessages.milestonesStoresDone);
  const order = index.order;
  if (!Array.isArray(order) || order.length === 0) errors.push(checkMessages.milestonesNoOrder);
  let count = 0;
  for (const entry of asArray(order)) {
    count += 1;
    if (!isMap(entry)) continue;
    const file = embed(entry.file);
    const milestone = loadYaml(path.join(root, "milestones", file), errors);
    if (!isMap(milestone)) continue;
    const id = embed(milestone.id);
    if (id !== embed(entry.id)) errors.push(fill(checkMessages.milestoneId, { file, id, expected: embed(entry.id) }));
    if (milestone.stores_done !== false) errors.push(fill(checkMessages.recordStoresDone, { id }));
    if (!Array.isArray(milestone.delivers) || milestone.delivers.length === 0) {
      errors.push(fill(checkMessages.milestoneNoDelivers, { id }));
    }
    if (!Array.isArray(milestone.epics) || milestone.epics.length === 0) {
      errors.push(fill(checkMessages.milestoneNoEpics, { id }));
    }
    for (const key of ["done", "implemented", "status"]) {
      if (hasKey(milestone, key)) errors.push(fill(checkMessages.milestoneBuildState, { id, key }));
    }
    for (const row of asArray(milestone.delivers)) {
      if (!isMap(row)) continue;
      const claim = embed(row.id);
      if (!known.includes(claim)) errors.push(fill(checkMessages.milestoneUnknownClaim, { id, claim }));
      const kinds = seen.get(claim) ?? [];
      if (hasKey(row, "part")) {
        if (blank(row.part)) errors.push(fill(checkMessages.milestoneEmptyPart, { id, claim }));
        kinds.push("part");
      } else {
        kinds.push("whole");
      }
      seen.set(claim, kinds);
    }
  }
  for (const claim of known) {
    const kinds = seen.get(claim) ?? [];
    if (kinds.length === 0) errors.push(fill(checkMessages.claimNoMilestone, { claim }));
    else if (kinds.includes("whole") && kinds.length > 1) errors.push(fill(checkMessages.claimWholeAndAgain, { claim }));
    else if (!kinds.includes("whole") && kinds.length < 2) errors.push(fill(checkMessages.claimSinglePart, { claim }));
  }
  return { errors, seen, count };
}
