import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { checkMessages } from "../messages.js";
import { fill } from "../util.js";

const RESEARCH_HEADINGS = [
  "## Question",
  "## Sources",
  "## What a person must do there",
  "## Already true there",
  "## Do not copy",
  "## Differences that can become claims",
];

const THEME_HEADINGS = ["## Colors", "## Type", "## Shapes"];

export function validateResearch(root: string): string[] {
  const errors: string[] = [];
  const note = path.join(root, "research", "note.md");
  if (!existsSync(note)) {
    errors.push(fill(checkMessages.missingPath, { path: note }));
    return errors;
  }
  const text = readFileSync(note, "utf8");
  if (text.trim() === "") {
    errors.push(fill(checkMessages.emptyFile, { path: note }));
    return errors;
  }
  for (const heading of RESEARCH_HEADINGS) {
    if (!text.includes(heading)) errors.push(fill(checkMessages.missingHeading, { path: note, heading }));
  }
  const source = text.split("## What a person must do there")[0] ?? "";
  if (!/https?:\/\/|\.yaml|\.md/.test(source)) {
    errors.push(fill(checkMessages.sourcesNoUrl, { path: note }));
  }
  if (/^P\d+\b/m.test(text) || text.includes("id: P")) {
    errors.push(fill(checkMessages.researchClaimId, { path: note }));
  }
  const theme = path.join(root, "research", "theme.md");
  if (existsSync(theme)) {
    const body = readFileSync(theme, "utf8");
    for (const heading of THEME_HEADINGS) {
      if (!body.includes(heading)) errors.push(fill(checkMessages.missingHeading, { path: theme, heading }));
    }
    if (!/https?:\/\/|research\/[\w.-]+\.(pdf|png|jpg|md)/.test(body)) {
      errors.push(fill(checkMessages.themeNoSource, { path: theme }));
    }
  }
  return errors;
}
