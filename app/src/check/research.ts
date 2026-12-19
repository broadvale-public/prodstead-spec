import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { checkNotes, fault } from "../messages.js";
import type { SpecError } from "../types.js";


const RESEARCH_HEADINGS = [
  "## Question",
  "## Sources",
  "## What a person must do there",
  "## Already true there",
  "## Do not copy",
  "## Differences that can become claims",
];

const THEME_HEADINGS = ["## Colors", "## Type", "## Shapes"];

export function validateResearch(root: string): { errors: SpecError[]; notes: string[] } {
  const errors: SpecError[] = [];
  const note = path.join(root, "research", "note.md");
  if (!existsSync(note)) return { errors, notes: [checkNotes.researchSkipped] };
  const text = readFileSync(note, "utf8");
  if (text.trim() === "") {
    errors.push(fault(note, "emptyFile", { path: note }));
    return { errors, notes: [] };
  }
  for (const heading of RESEARCH_HEADINGS) {
    if (!text.includes(heading)) errors.push(fault(note, "missingHeading", { path: note, heading }));
  }
  const source = text.split("## What a person must do there")[0] ?? "";
  if (!/https?:\/\/|\.yaml|\.md/.test(source)) {
    errors.push(fault(note, "sourcesNoUrl", { path: note }));
  }
  if (/^P\d+\b/m.test(text) || text.includes("id: P")) {
    errors.push(fault(note, "researchClaimId", { path: note }));
  }
  const theme = path.join(root, "research", "theme.md");
  if (existsSync(theme)) {
    const body = readFileSync(theme, "utf8");
    for (const heading of THEME_HEADINGS) {
      if (!body.includes(heading)) errors.push(fault(theme, "missingHeading", { path: theme, heading }));
    }
    if (!/https?:\/\/|research\/[\w.-]+\.(pdf|png|jpg|md)/.test(body)) {
      errors.push(fault(theme, "themeNoSource", { path: theme }));
    }
  }
  return { errors, notes: [] };
}
