import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, embed, fill, hasKey, isMap, rubyInspect } from "../util.js";

export function validateDesign(root: string): string[] {
  const errors: string[] = [];
  const design = loadYaml(path.join(root, "design", "design.yaml"), errors);
  if (!isMap(design)) return errors;

  if (design.kind !== "design") errors.push(fill(checkMessages.designKind, { kind: rubyInspect(design.kind) }));
  if (design.stage !== "software_design") errors.push(fill(checkMessages.designStage, { stage: rubyInspect(design.stage) }));
  if (embed(design.milestone).trim() === "") errors.push(checkMessages.designMissingMilestone);
  if (design.stores_done !== false) errors.push(checkMessages.designStoresDone);
  for (const key of ["done", "implemented"]) {
    if (hasKey(design, key)) errors.push(fill(checkMessages.designBuildState, { key }));
  }
  if (!Array.isArray(design.covers) || design.covers.length === 0) errors.push(checkMessages.designCoversEmpty);
  const screens = design.screens;
  if (!Array.isArray(screens) || screens.length === 0) errors.push(checkMessages.designNoScreens);
  for (const screen of asArray(screens)) {
    if (!isMap(screen)) continue;
    if (embed(screen.id).trim() === "") errors.push(checkMessages.screenMissingId);
    if (embed(screen.title).trim() === "") errors.push(fill(checkMessages.screenMissingTitle, { id: embed(screen.id) }));
  }
  if (!Array.isArray(design.states) || design.states.length === 0) errors.push(checkMessages.designNoStates);
  for (const err of asArray(design.errors)) {
    if (!isMap(err)) continue;
    for (const key of ["id", "when", "text"]) {
      if (embed(err[key]).trim() === "") errors.push(fill(checkMessages.errorMissing, { id: embed(err.id), key }));
    }
  }
  if (!Array.isArray(design.errors) || design.errors.length === 0) errors.push(checkMessages.designNoErrors);
  const contract = isMap(design.contract) ? design.contract : undefined;
  const actions = contract ? contract.actions : undefined;
  if (!Array.isArray(actions) || actions.length === 0) errors.push(checkMessages.designNoActions);
  for (const action of asArray(actions)) {
    if (!isMap(action)) continue;
    if (embed(action.name).trim() === "") errors.push(checkMessages.actionMissingName);
  }
  if (!Array.isArray(design.out_of_scope) || design.out_of_scope.length === 0) errors.push(checkMessages.designOutOfScope);
  return errors;
}
