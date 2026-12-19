import { existsSync } from "node:fs";
import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, blank, comma, embed, fieldEmpty, fill, hasKey, isMap, rubyInspect } from "../util.js";

const IDEA_KEYS = ["problem", "who", "outcome", "how_a_claim_is_written", "constraints", "non_goals", "unknowns", "next"];
const BET_FIELDS = ["id", "bet", "features", "metric", "source", "kill_if", "review_by"];
const CLAIM_KEYS = ["proposition", "reason", "refuted_if", "cases"];

export function validateIdea(root: string): string[] {
  const errors: string[] = [];
  const idea = loadYaml(path.join(root, "idea.yaml"), errors);
  if (!isMap(idea)) return errors;

  if (idea.kind !== "idea") {
    errors.push(fill(checkMessages.ideaKind, { kind: rubyInspect(idea.kind) }));
  }
  for (const key of IDEA_KEYS) {
    if (blank(idea[key])) errors.push(fill(checkMessages.ideaMissing, { key }));
  }
  for (const key of ["done", "implemented"]) {
    if (hasKey(idea, key)) errors.push(fill(checkMessages.ideaBuildState, { key }));
  }
  const people = idea.who;
  if (Array.isArray(people) && people.length > 0) {
    for (const person of people) {
      if (!isMap(person)) continue;
      for (const key of ["id", "who", "needs"]) {
        if (embed(person[key]).trim() === "") {
          errors.push(fill(checkMessages.whoMissing, { id: embed(person.id), key }));
        }
      }
    }
  } else {
    errors.push(checkMessages.whoNoPeople);
  }
  if (Array.isArray(idea.unknowns)) {
    for (const row of idea.unknowns) {
      if (!isMap(row)) continue;
      if (embed(row.id).trim() === "") errors.push(checkMessages.unknownMissingId);
      if (embed(row.question).trim() === "") {
        errors.push(fill(checkMessages.unknownMissingQuestion, { id: embed(row.id) }));
      }
    }
  }
  for (const key of CLAIM_KEYS) {
    if (hasKey(idea, key)) errors.push(fill(checkMessages.ideaClaimField, { key }));
  }
  validateBets(root, idea, errors);
  return errors;
}

function validateBets(root: string, idea: Record<string, unknown>, errors: string[]): void {
  const bets = idea.bets;
  if (!Array.isArray(bets) || bets.length === 0) {
    errors.push(checkMessages.noBets);
    return;
  }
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
  bets.forEach((bet, index) => {
    const expected = `B${index + 1}`;
    if (!isMap(bet)) {
      errors.push(fill(checkMessages.betNotBet, { expected }));
      return;
    }
    if (embed(bet.id) !== expected) {
      errors.push(fill(checkMessages.betId, { id: embed(bet.id), expected }));
    }
    for (const key of BET_FIELDS) {
      if (fieldEmpty(bet[key])) errors.push(fill(checkMessages.betMissing, { expected, key }));
    }
    if (!/\d/.test(embed(bet.kill_if))) errors.push(fill(checkMessages.betKillNoNumber, { expected }));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(embed(bet.review_by))) {
      errors.push(fill(checkMessages.betReviewDate, { expected }));
    }
    if (sources.length > 0 && !sources.includes(embed(bet.source))) {
      errors.push(fill(checkMessages.betSource, { expected, source: embed(bet.source), sources: comma(sources) }));
    }
    if (groups.length > 0) {
      for (const group of asArray(bet.features)) {
        const name = embed(group);
        if (!groups.includes(name)) errors.push(fill(checkMessages.betGroup, { expected, group: name }));
      }
    }
  });
}
