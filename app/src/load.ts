import { readFileSync, existsSync } from "node:fs";
import { parse } from "yaml";
import { checkMessages } from "./messages.js";
import { fill, normalizeYaml } from "./util.js";

const PARSE = { schema: "yaml-1.1" } as const;

export function loadYaml(filePath: string, errors: string[]): unknown {
  if (!existsSync(filePath)) {
    errors.push(fill(checkMessages.missingPath, { path: filePath }));
    return null;
  }
  let text: string;
  try {
    text = readFileSync(filePath, "utf8");
  } catch (error) {
    errors.push(fill(checkMessages.yamlParse, { path: filePath, message: messageOf(error) }));
    return null;
  }
  if (text.trim() === "") {
    errors.push(fill(checkMessages.emptyFile, { path: filePath }));
    return null;
  }
  try {
    const doc = normalizeYaml(parse(text, PARSE));
    if (doc === null || doc === undefined || doc === false) {
      errors.push(fill(checkMessages.emptyFile, { path: filePath }));
      return null;
    }
    return doc;
  } catch (error) {
    errors.push(fill(checkMessages.yamlParse, { path: filePath, message: messageOf(error) }));
    return null;
  }
}

export function readYaml(filePath: string): unknown {
  const text = readFileSync(filePath, "utf8");
  return normalizeYaml(parse(text, PARSE));
}

export function parseYaml(text: string): unknown {
  return normalizeYaml(parse(text, PARSE));
}

function messageOf(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const line = text.split(/\r?\n/, 1)[0] ?? text;
  return line.trim();
}
