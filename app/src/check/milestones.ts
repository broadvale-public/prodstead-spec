import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, blank, embed, hasKey, isMap } from "../util.js";
import { validateFeatures } from "./features.js";
import type { SpecError } from "../types.js";

export type ClaimKind = "whole" | "part";

export function validateMilestones(
  root: string,
  claimIds?: string[],
  version: SpecVersion = 1,
): { errors: SpecError[]; seen: Map<string, ClaimKind[]>; count: number } {
  const errors: SpecError[] = [];
  let known = claimIds;
  if (known === undefined) {
    const features = validateFeatures(root, version);
    errors.push(...features.errors);
    known = features.ids;
  }
  const seen = new Map<string, ClaimKind[]>();
  const index = loadYaml(path.join(root, "milestones", "index.yaml"), errors);
  if (!isMap(index)) return { errors, seen, count: 0 };

  if (version === 1 && index.stores_done !== false) errors.push(fault("milestones/index.yaml", "milestonesStoresDone"));
  const order = index.order;
  if (!Array.isArray(order) || order.length === 0) errors.push(fault("milestones/index.yaml", "milestonesNoOrder"));
  let count = 0;
  for (const entry of asArray(order)) {
    count += 1;
    if (!isMap(entry)) continue;
    const file = embed(entry.file);
    const milestone = loadYaml(path.join(root, "milestones", file), errors);
    if (!isMap(milestone)) continue;
    const id = embed(milestone.id);
    if (id !== embed(entry.id)) errors.push(fault(file, "milestoneId", { file, id, expected: embed(entry.id) }));
    if (version === 1 && milestone.stores_done !== false) errors.push(fault("milestones", "recordStoresDone", { id }));
    if (!Array.isArray(milestone.delivers) || milestone.delivers.length === 0) {
      errors.push(fault("milestones", "milestoneNoDelivers", { id }));
    }
    if (!Array.isArray(milestone.epics) || milestone.epics.length === 0) {
      errors.push(fault("milestones", "milestoneNoEpics", { id }));
    }
    for (const key of ["done", "implemented", "status"]) {
      if (hasKey(milestone, key)) errors.push(fault("milestones", "milestoneBuildState", { id, key }));
    }
    for (const row of asArray(milestone.delivers)) {
      if (!isMap(row)) continue;
      const claim = embed(row.id);
      if (!known.includes(claim)) errors.push(fault("milestones", "milestoneUnknownClaim", { id, claim }));
      const kinds = seen.get(claim) ?? [];
      if (hasKey(row, "part")) {
        if (blank(row.part)) errors.push(fault("milestones", "milestoneEmptyPart", { id, claim }));
        kinds.push("part");
      } else {
        kinds.push("whole");
      }
      seen.set(claim, kinds);
    }
  }
  for (const claim of known) {
    const kinds = seen.get(claim) ?? [];
    if (kinds.length === 0) errors.push(fault("milestones", "claimNoMilestone", { claim }));
    else if (kinds.includes("whole") && kinds.length > 1) errors.push(fault("milestones", "claimWholeAndAgain", { claim }));
    else if (!kinds.includes("whole") && kinds.length < 2) errors.push(fault("milestones", "claimSinglePart", { claim }));
  }
  return { errors, seen, count };
}
