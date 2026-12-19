import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, embed, hasKey, isMap, rubyInspect } from "../util.js";
import type { SpecError } from "../types.js";

export function validateDesign(root: string, version: SpecVersion = 1): SpecError[] {
  const errors: SpecError[] = [];
  const design = loadYaml(path.join(root, "design", "design.yaml"), errors);
  if (!isMap(design)) return errors;

  if (design.kind !== "design") errors.push(fault("design/design.yaml", "designKind", { kind: rubyInspect(design.kind) }));
  if (design.stage !== "software_design") errors.push(fault("design/design.yaml", "designStage", { stage: rubyInspect(design.stage) }));
  if (embed(design.milestone).trim() === "") errors.push(fault("design/design.yaml", "designMissingMilestone"));
  if (version === 1 && design.stores_done !== false) errors.push(fault("design/design.yaml", "designStoresDone"));
  for (const key of ["done", "implemented"]) {
    if (hasKey(design, key)) errors.push(fault("design/design.yaml", "designBuildState", { key }));
  }
  if (!Array.isArray(design.covers) || design.covers.length === 0) errors.push(fault("design/design.yaml", "designCoversEmpty"));
  const screens = design.screens;
  if (!Array.isArray(screens) || screens.length === 0) errors.push(fault("design/design.yaml", "designNoScreens"));
  for (const screen of asArray(screens)) {
    if (!isMap(screen)) continue;
    if (embed(screen.id).trim() === "") errors.push(fault("design/design.yaml", "screenMissingId"));
    if (embed(screen.title).trim() === "") errors.push(fault("design/design.yaml", "screenMissingTitle", { id: embed(screen.id) }));
  }
  if (!Array.isArray(design.states) || design.states.length === 0) errors.push(fault("design/design.yaml", "designNoStates"));
  for (const err of asArray(design.errors)) {
    if (!isMap(err)) continue;
    for (const key of ["id", "when", "text"]) {
      if (embed(err[key]).trim() === "") errors.push(fault("design/design.yaml", "errorMissing", { id: embed(err.id), key }));
    }
  }
  if (!Array.isArray(design.errors) || design.errors.length === 0) errors.push(fault("design/design.yaml", "designNoErrors"));
  const contract = isMap(design.contract) ? design.contract : undefined;
  const actions = contract ? contract.actions : undefined;
  if (!Array.isArray(actions) || actions.length === 0) errors.push(fault("design/design.yaml", "designNoActions"));
  for (const action of asArray(actions)) {
    if (!isMap(action)) continue;
    if (embed(action.name).trim() === "") errors.push(fault("design/design.yaml", "actionMissingName"));
  }
  if (!Array.isArray(design.out_of_scope) || design.out_of_scope.length === 0) errors.push(fault("design/design.yaml", "designOutOfScope"));
  return errors;
}
