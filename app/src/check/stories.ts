import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, blank, embed, fill, hasKey, isMap } from "../util.js";

export function validateStories(root: string): { errors: string[]; count: number } {
  const errors: string[] = [];
  let count = 0;
  const storyIds: string[] = [];
  const index = loadYaml(path.join(root, "milestones", "index.yaml"), errors);
  if (!isMap(index)) return { errors, count };

  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const milestone = loadYaml(path.join(root, "milestones", embed(entry.file)), errors);
    if (!isMap(milestone)) continue;
    const mid = embed(milestone.id);
    const delivered = new Map<string, Record<string, unknown>>();
    for (const row of asArray(milestone.delivers)) {
      if (isMap(row)) delivered.set(embed(row.id), row);
    }
    const covered = new Map<string, number>();
    for (const epicEntry of asArray(milestone.epics)) {
      if (!isMap(epicEntry)) continue;
      const epicPath = path.join(root, "milestones", mid, embed(epicEntry.file));
      const epic = loadYaml(epicPath, errors);
      if (!isMap(epic)) continue;
      for (const pointer of asArray(epic.stories)) {
        if (!isMap(pointer) || embed(pointer.file) === "") continue;
        count += 1;
        const sid = embed(pointer.id);
        storyIds.push(sid);
        const storyPath = path.join(path.dirname(epicPath), embed(pointer.file));
        const story = loadYaml(storyPath, errors);
        if (!isMap(story)) continue;
        if (embed(story.id) !== sid) {
          errors.push(fill(checkMessages.storyIdMismatch, { path: storyPath, id: embed(story.id), expected: sid }));
        }
        if (embed(story.epic) !== embed(epic.id)) errors.push(fill(checkMessages.storyEpic, { id: sid, epic: embed(story.epic) }));
        if (embed(story.milestone) !== mid) errors.push(fill(checkMessages.storyMilestone, { id: sid, milestone: embed(story.milestone) }));
        for (const key of ["title", "claim", "refuted_if"]) {
          if (embed(story[key]).trim() === "") errors.push(fill(checkMessages.storyMissing, { id: sid, key }));
        }
        for (const key of ["build", "how"]) {
          const rows = story[key];
          const empty = !Array.isArray(rows) || rows.length === 0 || rows.some((row) => embed(row).trim() === "");
          if (empty) errors.push(fill(checkMessages.storyNeedsStep, { id: sid, key }));
        }
        for (const key of ["done", "implemented", "status"]) {
          if (hasKey(story, key)) errors.push(fill(checkMessages.storyBuildState, { id: sid, key }));
        }
        const claim = embed(story.claim);
        const row = delivered.get(claim);
        if (!row) {
          errors.push(fill(checkMessages.storyClaimNotDelivered, { id: sid, claim, milestone: mid }));
          continue;
        }
        covered.set(claim, (covered.get(claim) ?? 0) + 1);
        if (hasKey(row, "part") && blank(story.part)) {
          errors.push(fill(checkMessages.storyPartialNoPart, { id: sid, claim }));
        }
      }
    }
    for (const claim of delivered.keys()) {
      if ((covered.get(claim) ?? 0) === 0) errors.push(fill(checkMessages.milestoneClaimNoStory, { milestone: mid, claim }));
    }
  }
  if (storyIds.length !== new Set(storyIds).size) errors.push(checkMessages.duplicateStoryIds);
  return { errors, count };
}
