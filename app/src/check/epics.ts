import { existsSync } from "node:fs";
import path from "node:path";
import { loadYaml } from "../load.js";
import { checkMessages } from "../messages.js";
import { asArray, embed, fill, hasKey, isMap } from "../util.js";

export function validateEpics(root: string): { errors: string[]; count: number } {
  const errors: string[] = [];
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
        errors.push(fill(checkMessages.epicId, { path: epicPath, id, expected: embed(epicEntry.id) }));
      }
      if (embed(epic.milestone) !== mid) errors.push(fill(checkMessages.epicMilestone, { id, milestone: embed(epic.milestone) }));
      if (embed(epic.goal).trim() === "") errors.push(fill(checkMessages.epicMissingGoal, { id }));
      if (epic.stores_done !== false) errors.push(fill(checkMessages.recordStoresDone, { id }));
      for (const key of ["build", "how", "proves", "refuted_if"]) {
        if (hasKey(epic, key)) errors.push(fill(checkMessages.epicHasBuild, { id, key }));
      }
      const stories = epic.stories;
      if (!Array.isArray(stories) || stories.length === 0) errors.push(fill(checkMessages.epicNoStories, { id }));
      for (const story of asArray(stories)) {
        if (!isMap(story) || embed(story.file) === "") {
          errors.push(fill(checkMessages.epicInlineStory, { id }));
          continue;
        }
        if (embed(story.id) === "") errors.push(fill(checkMessages.epicStoryMissingId, { id }));
        const storyPath = path.join(path.dirname(epicPath), embed(story.file));
        if (!existsSync(storyPath)) errors.push(fill(checkMessages.storyFileMissing, { id: embed(story.id) }));
      }
    }
  }
  return { errors, count };
}
