import { existsSync } from "node:fs";
import path from "node:path";
import type { SpecVersion } from "../format.js";
import { loadYaml } from "../load.js";
import { fault } from "../messages.js";
import { asArray, embed, hasKey, isMap } from "../util.js";
import type { SpecError } from "../types.js";

export function validateEpics(root: string, version: SpecVersion = 1): { errors: SpecError[]; count: number } {
  const errors: SpecError[] = [];
  let count = 0;
  const index = loadYaml(path.join(root, "milestones", "index.yaml"), errors);
  if (!isMap(index)) return { errors, count };

  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const milestone = loadYaml(path.join(root, "milestones", embed(entry.file)), errors);
    if (!isMap(milestone)) continue;
    const mid = embed(milestone.id);
    for (const epicEntry of asArray(milestone.epics)) {
      count += 1;
      if (!isMap(epicEntry)) continue;
      const epicPath = path.join(root, "milestones", mid, embed(epicEntry.file));
      const epic = loadYaml(epicPath, errors);
      if (!isMap(epic)) continue;
      const id = embed(epic.id);
      if (id !== embed(epicEntry.id)) {
        errors.push(fault(epicPath, "epicId", { path: epicPath, id, expected: embed(epicEntry.id) }));
      }
      if (embed(epic.milestone) !== mid) errors.push(fault("milestones", "epicMilestone", { id, milestone: embed(epic.milestone) }));
      if (embed(epic.goal).trim() === "") errors.push(fault("milestones", "epicMissingGoal", { id }));
      if (version === 1 && epic.stores_done !== false) errors.push(fault("milestones", "recordStoresDone", { id }));
      for (const key of ["build", "how", "proves", "refuted_if"]) {
        if (hasKey(epic, key)) errors.push(fault("milestones", "epicHasBuild", { id, key }));
      }
      const stories = epic.stories;
      if (!Array.isArray(stories) || stories.length === 0) errors.push(fault("milestones", "epicNoStories", { id }));
      for (const story of asArray(stories)) {
        if (!isMap(story) || embed(story.file) === "") {
          errors.push(fault("milestones", "epicInlineStory", { id }));
          continue;
        }
        if (embed(story.id) === "") errors.push(fault("milestones", "epicStoryMissingId", { id }));
        const storyPath = path.join(path.dirname(epicPath), embed(story.file));
        if (!existsSync(storyPath)) errors.push(fault("milestones", "storyFileMissing", { id: embed(story.id) }));
      }
    }
  }
  return { errors, count };
}
