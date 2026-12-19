import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { agentFiles } from "./agents.js";
import { sampleFiles } from "./sample.js";

export type InitFile = { path: string; text: string };

export type InitPlan = { files: InitFile[]; error?: string };

const GITIGNORE_LINE = ".prodstead/";

export type InitOptions = { agents?: string[] };

// Returns the files to write. It writes nothing.
export function planInit(dir: string, options: InitOptions = {}): InitPlan {
  const root = path.resolve(dir);
  if (existsSync(path.join(root, "spec"))) {
    return { files: [], error: "spec/ already exists" };
  }
  const name = path.basename(root);
  const files = sampleFiles(name);
  files[".gitignore"] = gitignore(root);
  for (const file of agentFiles(root, options.agents ?? [])) files[file.path] = file.text;
  return {
    files: Object.entries(files).map(([file, text]) => ({ path: file, text })),
  };
}

function gitignore(root: string): string {
  const file = path.join(root, ".gitignore");
  if (!existsSync(file) || !statSync(file).isFile()) return `${GITIGNORE_LINE}\n`;
  const text = readFileSync(file, "utf8");
  if (text.split("\n").some((line) => line.trim() === GITIGNORE_LINE)) return text;
  if (text === "") return `${GITIGNORE_LINE}\n`;
  return text.endsWith("\n") ? `${text}${GITIGNORE_LINE}\n` : `${text}\n${GITIGNORE_LINE}\n`;
}
