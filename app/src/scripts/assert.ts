import { hasKey, isMap } from "../util.js";
import type { DurationAssert, JsonAssert, ScriptAssert } from "./types.js";
import { applyVars } from "./vars.js";

export function normalizeSentence(text: string): string {
  let value = text.trim().toLowerCase();
  if (value.endsWith(".")) value = value.slice(0, -1).trimEnd();
  return value;
}

export function textHoldsSentence(text: string, sentence: string): boolean {
  const needle = normalizeSentence(sentence);
  if (needle === "") return false;
  return normalizeSentence(text).includes(needle);
}

export function assertionTexts(assert: ScriptAssert): string[] {
  const found: string[] = [];
  if (assert.contains !== undefined) found.push(assert.contains);
  if (assert.lacks !== undefined) found.push(assert.lacks);
  if (assert.json?.op === "equals" && typeof assert.json.value === "string") found.push(assert.json.value);
  return found;
}

export function observationSeen(
  response: { status: number; body: string },
  times: number[],
  assert: ScriptAssert,
  vars: Map<string, string>,
  runId: string,
  today: string,
): { seen: boolean } | { error: string } {
  try {
    if (assert.contains !== undefined) {
      return { seen: response.body.includes(applyVars(assert.contains, vars, runId, today)) };
    }
    if (assert.lacks !== undefined) {
      return { seen: !response.body.includes(applyVars(assert.lacks, vars, runId, today)) };
    }
    if (assert.status !== undefined) return { seen: assert.status.includes(response.status) };
    if (assert.json !== undefined) return { seen: jsonSeen(response.body, assert.json, vars, runId, today) };
    if (assert.duration !== undefined) {
      if (times.length !== assert.duration.sends) return { error: "duration count is short" };
      return { seen: durationSeen(times, assert.duration) };
    }
    return { error: "assert is missing" };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function jsonSeen(body: string, assert: JsonAssert, vars: Map<string, string>, runId: string, today: string): boolean {
  const found = walk(body, applyVars(assert.path, vars, runId, today));
  if (assert.op === "missing") return !found.found;
  if (assert.op === "exists") return found.found;
  if (!found.found) return false;
  if (assert.op === "equals") return sameValue(found.value, assert.value, vars, runId, today);
  if (typeof found.value !== "number" || typeof assert.value !== "number") return false;
  if (assert.op === "over") return found.value > assert.value;
  return found.value < assert.value;
}

function sameValue(value: unknown, expected: string | number | boolean | undefined, vars: Map<string, string>, runId: string, today: string): boolean {
  if (typeof expected === "string") {
    const text = applyVars(expected, vars, runId, today);
    if (value === text) return true;
    if (typeof value === "number" || typeof value === "boolean") return String(value) === text;
    return false;
  }
  return value === expected;
}

function walk(body: string, pathText: string): { found: boolean; value: unknown } {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return { found: false, value: undefined };
  }
  if (pathText === "") return { found: true, value };
  for (const part of pathText.split(".")) {
    if (part === "") return { found: false, value: undefined };
    if (Array.isArray(value) && /^[0-9]+$/.test(part)) {
      const index = Number(part);
      if (index < 0 || index >= value.length) return { found: false, value: undefined };
      value = value[index];
      continue;
    }
    if (isMap(value) && hasKey(value, part)) {
      value = value[part];
      continue;
    }
    return { found: false, value: undefined };
  }
  return { found: true, value };
}

function durationSeen(times: number[], assert: DurationAssert): boolean {
  const sorted = [...times].sort((left, right) => left - right);
  const rank = Math.ceil((assert.percentile / 100) * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return (sorted[index] ?? 0) > assert.over_ms;
}
