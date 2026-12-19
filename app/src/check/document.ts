import { parseYaml } from "../load.js";
import { fault } from "../messages.js";
import type { SpecError } from "../types.js";
import { embed, isMap } from "../util.js";
import { checkFeatureGroup } from "./features.js";
import { checkIdeaDocument } from "./idea.js";
import { builtInBetSources, builtInCheckedBy, builtInVagueWords } from "./lists.js";

export function checkDocument(kind: "idea" | "features", text: string): SpecError[] {
  const fallback = kind === "idea" ? "idea.yaml" : "features.yaml";
  if (text.trim() === "") return [fault(fallback, "emptyFile", { path: fallback })];
  let doc: unknown;
  try {
    doc = parseYaml(text);
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const message = (raw.split(/\r?\n/, 1)[0] ?? raw).trim();
    return [fault(fallback, "yamlParse", { path: fallback, message })];
  }
  if (!isMap(doc)) return [fault(fallback, "emptyFile", { path: fallback })];
  const errors: SpecError[] = [];
  if (kind === "idea") {
    checkIdeaDocument(doc, errors, () => ({ sources: [...builtInBetSources], groups: null }));
    return errors;
  }
  const group = embed(doc.group).trim();
  const file = group === "" ? fallback : `${group}.yaml`;
  checkFeatureGroup(doc, file, {
    checkers: [...builtInCheckedBy],
    vague: builtInVagueWords.map((word) => word.toLowerCase()),
  }, errors, undefined, 2);
  return errors;
}
