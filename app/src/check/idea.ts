import { existsSync } from "node:fs";
import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, blank, comma, embed, fieldEmpty, hasKey, isMap, rubyInspect } from "../util.js";
import type { SpecError } from "../types.js";
import { builtInBetSources } from "./lists.js";

const IDEA_KEYS = ["problem", "who", "outcome", "how_a_claim_is_written", "constraints", "non_goals", "unknowns", "next"];
const BET_FIELDS = ["id", "bet", "features", "metric", "source", "kill_if", "review_by"];
const CLAIM_KEYS = ["proposition", "reason", "refuted_if", "cases"];

export type BetLists = {
  sources: string[];
  groups: string[] | null;
};

export function validateIdea(root: string, version: SpecVersion = 1): SpecError[] {
  const errors: SpecError[] = [];
  const idea = loadYaml(path.join(root, "idea.yaml"), errors);
  if (!isMap(idea)) return errors;
  checkIdeaDocument(idea, errors, () => betLists(root, errors, version));
  return errors;
}

export function checkIdeaDocument(
  idea: Record<string, unknown>,
  errors: SpecError[],
  loadLists: () => BetLists,
): void {
  if (idea.kind !== "idea") {
    errors.push(fault("idea.yaml", "ideaKind", { kind: rubyInspect(idea.kind) }));
  }
  for (const key of IDEA_KEYS) {
    if (blank(idea[key])) errors.push(fault("idea.yaml", "ideaMissing", { key }));
  }
  for (const key of ["done", "implemented"]) {
    if (hasKey(idea, key)) errors.push(fault("idea.yaml", "ideaBuildState", { key }));
  }
  const people = idea.who;
  if (Array.isArray(people) && people.length > 0) {
    for (const person of people) {
      if (!isMap(person)) continue;
      for (const key of ["id", "who", "needs"]) {
        if (embed(person[key]).trim() === "") {
          errors.push(fault("idea.yaml", "whoMissing", { id: embed(person.id), key }));
        }
      }
    }
  } else {
    errors.push(fault("idea.yaml", "whoNoPeople"));
  }
  if (Array.isArray(idea.unknowns)) {
    for (const row of idea.unknowns) {
      if (!isMap(row)) continue;
      if (embed(row.id).trim() === "") errors.push(fault("idea.yaml", "unknownMissingId"));
      if (embed(row.question).trim() === "") {
        errors.push(fault("idea.yaml", "unknownMissingQuestion", { id: embed(row.id) }));
      }
    }
  }
  for (const key of CLAIM_KEYS) {
    if (hasKey(idea, key)) errors.push(fault("idea.yaml", "ideaClaimField", { key }));
  }
  const bets = idea.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    errors.push(fault("idea.yaml", "noBets"));
    return;
  }
  const lists = loadLists();
  bets.forEach((bet, index) => {
    const expected = `B${index + 1}`;
    if (!isMap(bet)) {
      errors.push(fault("idea.yaml", "betNotBet", { expected }));
      return;
    }
    if (embed(bet.id) !== expected) {
      errors.push(fault("idea.yaml", "betId", { id: embed(bet.id), expected }));
    }
    for (const key of BET_FIELDS) {
      if (fieldEmpty(bet[key])) errors.push(fault("idea.yaml", "betMissing", { expected, key }));
    }
    if (!/\d/.test(embed(bet.kill_if))) errors.push(fault("idea.yaml", "betKillNoNumber", { expected }));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(embed(bet.review_by))) {
      errors.push(fault("idea.yaml", "betReviewDate", { expected }));
    }
    if (lists.sources.length > 0 && !lists.sources.includes(embed(bet.source))) {
      errors.push(fault("idea.yaml", "betSource", { expected, source: embed(bet.source), sources: comma(lists.sources) }));
    }
    if (lists.groups !== null && lists.groups.length > 0) {
      for (const group of asArray(bet.features)) {
        const name = embed(group);
        if (!lists.groups.includes(name)) errors.push(fault("idea.yaml", "betGroup", { expected, group: name }));
      }
    }
  });
}

function betLists(root: string, errors: SpecError[], version: SpecVersion): BetLists {
  let groups: string[] = [];
  let sources: string[] = [];
  const indexPath = path.join(root, "features", "index.yaml");
  if (existsSync(indexPath)) {
    const index = loadYaml(indexPath, errors);
    if (isMap(index)) {
      groups = asArray(index.order).map((entry) => (isMap(entry) ? embed(entry.id) : ""));
    }
  }
  const namesPath = path.join(root, "features", "names.yaml");
  if (existsSync(namesPath)) {
    const names = loadYaml(namesPath, errors);
    if (isMap(names) && isMap(names.names)) {
      const betsBlock = names.names.bets;
      if (isMap(betsBlock)) sources = asArray(betsBlock.sources).map((item) => embed(item));
    }
  }
  if (version === 2 && sources.length === 0) sources = [...builtInBetSources];
  return { sources, groups };
}
