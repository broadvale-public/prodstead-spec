import path from "node:path";
import { readYaml } from "../load.js";
import { embed, hasKey, isMap } from "../util.js";
import type { HttpStep, ScriptFile, ScriptSave } from "./types.js";
import { dateFormError } from "./vars.js";

const KINDS = new Set(["http", "browser", "probe"]);

export function loadScript(filePath: string): { script: ScriptFile } | { error: string } {
  let doc: unknown;
  try {
    doc = readYaml(filePath);
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
  if (!isMap(doc)) return { error: "script is not a map" };
  const caseId = embed(doc.case).trim();
  const hash = embed(doc.hash).trim();
  const kind = embed(doc.kind).trim();
  if (!/^P\d+\.\d+$/.test(caseId)) return { error: "case id is missing" };
  const base = path.basename(filePath, ".yaml");
  if (base !== caseId) return { error: `file is ${base} but case is ${caseId}` };
  if (!/^[a-f0-9]{64}$/.test(hash)) return { error: "hash is missing" };
  if (!KINDS.has(kind)) return { error: `kind ${kind} is unknown` };
  if (!Array.isArray(doc.steps) || doc.steps.length === 0) return { error: "steps are missing" };
  if (!isMap(doc.assert)) return { error: "assert is missing" };
  const asserted = readAssert(doc.assert, kind);
  if ("error" in asserted) return asserted;
  const steps: HttpStep[] = [];
  for (const row of doc.steps) {
    if (!isMap(row)) return { error: "a step is not a map" };
    const step = readStep(row, kind);
    if ("error" in step) return step;
    steps.push(step.step);
  }
  const script: ScriptFile = { caseId, hash, kind, steps, assert: asserted.assert };
  for (const text of scriptTexts(script)) {
    const bad = dateFormError(text);
    if (bad !== null) return { error: bad };
  }
  return { script };
}

function scriptTexts(script: ScriptFile): string[] {
  const found: string[] = [];
  for (const step of script.steps) {
    found.push(step.path, step.url, step.body ?? "", step.text, step.into);
    for (const value of Object.values(step.headers)) found.push(value);
  }
  if (script.assert.contains !== undefined) found.push(script.assert.contains);
  if (script.assert.lacks !== undefined) found.push(script.assert.lacks);
  if (script.assert.json !== undefined) {
    found.push(script.assert.json.path);
    if (typeof script.assert.json.value === "string") found.push(script.assert.json.value);
  }
  return found;
}

function readAssert(row: Record<string, unknown>, kind: string): { assert: ScriptFile["assert"] } | { error: string } {
  const keys = (["contains", "lacks", "status", "json", "duration"] as const).filter((key) => present(row, key));
  if (keys.length !== 1) return { error: "assert needs one check" };
  const key = keys[0];
  if (kind === "browser" && key !== "contains" && key !== "lacks") {
    return { error: "a browser script asserts with contains or lacks" };
  }
  if (key === "contains" || key === "lacks") {
    const text = embed(row[key]);
    if (text.trim() === "") return { error: `assert ${key} is missing` };
    return { assert: { [key]: text } };
  }
  if (key === "status") {
    if (!Array.isArray(row.status) || row.status.length === 0) return { error: "assert status is not a list" };
    const status: number[] = [];
    for (const item of row.status) {
      if (typeof item !== "number" || !Number.isInteger(item)) return { error: "assert status is not a list of numbers" };
      status.push(item);
    }
    return { assert: { status } };
  }
  if (key === "json") return readJsonAssert(row.json);
  return readDuration(row.duration);
}

function present(row: Record<string, unknown>, key: string): boolean {
  return hasKey(row, key) && row[key] !== undefined && row[key] !== null;
}

function readJsonAssert(value: unknown): { assert: ScriptFile["assert"] } | { error: string } {
  if (!isMap(value)) return { error: "assert json is not a map" };
  const pathText = embed(value.path).trim();
  if (pathText === "") return { error: "assert json has no path" };
  const ops = (["equals", "over", "under", "missing", "exists"] as const).filter((key) => present(value, key));
  if (ops.length !== 1) return { error: "assert json needs one check" };
  const op = ops[0];
  if (op === undefined) return { error: "assert json needs one check" };
  if (op === "missing" || op === "exists") {
    if (value[op] !== true) return { error: `assert json ${op} is not true` };
    return { assert: { json: { path: pathText, op } } };
  }
  if (op === "equals") {
    const expected = value.equals;
    if (typeof expected !== "string" && typeof expected !== "number" && typeof expected !== "boolean") {
      return { error: "assert json equals is not a value" };
    }
    return { assert: { json: { path: pathText, op, value: expected } } };
  }
  if (typeof value[op] !== "number") return { error: `assert json ${op} is not a number` };
  return { assert: { json: { path: pathText, op, value: value[op] } } };
}

function readDuration(value: unknown): { assert: ScriptFile["assert"] } | { error: string } {
  if (!isMap(value)) return { error: "assert duration is not a map" };
  const sends = value.sends;
  const percentile = value.percentile;
  const over = value.over_ms;
  if (typeof sends !== "number" || !Number.isInteger(sends) || sends < 1) return { error: "assert duration sends is not a positive number" };
  if (typeof percentile !== "number" || percentile < 0 || percentile > 100) return { error: "assert duration percentile is not a percent" };
  if (typeof over !== "number" || over < 0) return { error: "assert duration over_ms is not a number" };
  return { assert: { duration: { sends, percentile, over_ms: over } } };
}

function readStep(row: Record<string, unknown>, kind: string): { step: HttpStep } | { error: string } {
  if (kind === "browser") return readBrowserStep(row);
  if (kind !== "http") {
    return { step: emptyStep() };
  }
  const method = embed(row.method).trim();
  const pathValue = embed(row.path).trim();
  const url = embed(row.url).trim();
  if (method === "") return { error: "a step has no method" };
  if (pathValue === "" && url === "") return { error: "a step has no path" };
  let headers: Record<string, string> = {};
  if (hasKey(row, "headers") && row.headers !== undefined && row.headers !== null) {
    if (!isMap(row.headers)) return { error: "a step headers value is not a map" };
    for (const [key, value] of Object.entries(row.headers)) {
      if (typeof value !== "string") return { error: `header ${key} is not text` };
      headers[key] = value;
    }
  }
  let body: string | undefined;
  if (hasKey(row, "body") && row.body !== undefined && row.body !== null) body = embed(row.body);
  let timeout: number | undefined;
  if (hasKey(row, "timeout_ms") && row.timeout_ms !== undefined && row.timeout_ms !== null) {
    if (typeof row.timeout_ms !== "number" || !Number.isInteger(row.timeout_ms) || row.timeout_ms < 1) {
      return { error: "timeout_ms is not a positive number" };
    }
    timeout = row.timeout_ms;
  }
  const saved = readSaves(row.save);
  if ("error" in saved) return saved;
  return { step: { method, path: pathValue, url, headers, body, timeout_ms: timeout, save: saved.saves, action: "", text: "", into: "" } };
}

const BROWSER_ACTIONS = new Set(["open", "click", "type", "wait"]);

function readBrowserStep(row: Record<string, unknown>): { step: HttpStep } | { error: string } {
  const action = embed(row.action).trim();
  if (!BROWSER_ACTIONS.has(action)) return { error: "a browser step action is not open, click, type or wait" };
  const pathValue = embed(row.path).trim();
  const url = embed(row.url).trim();
  const text = embed(row.text);
  const into = embed(row.into).trim();
  if (action === "open" && pathValue === "" && url === "") return { error: "an open step has no path" };
  if ((action === "click" || action === "wait") && text.trim() === "") return { error: `a ${action} step has no text` };
  if (action === "type" && (text === "" || into === "")) return { error: "a type step needs into and text" };
  let timeout: number | undefined;
  if (hasKey(row, "timeout_ms") && row.timeout_ms !== undefined && row.timeout_ms !== null) {
    if (typeof row.timeout_ms !== "number" || !Number.isInteger(row.timeout_ms) || row.timeout_ms < 1) {
      return { error: "timeout_ms is not a positive number" };
    }
    timeout = row.timeout_ms;
  }
  return {
    step: {
      ...emptyStep(),
      path: pathValue,
      url,
      action,
      text,
      into,
      timeout_ms: timeout,
    },
  };
}

function emptyStep(): HttpStep {
  return { method: "", path: "", url: "", headers: {}, save: [], action: "", text: "", into: "" };
}

function readSaves(value: unknown): { saves: ScriptSave[] } | { error: string } {
  if (value === undefined || value === null) return { saves: [] };
  if (!Array.isArray(value)) return { error: "save is not a list" };
  const saves: ScriptSave[] = [];
  for (const row of value) {
    if (!isMap(row)) return { error: "a save row is not a map" };
    const name = embed(row.name).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return { error: "a save name is missing" };
    const sources = [row.json, row.header, row.match].filter((item) => item !== undefined && item !== null);
    if (sources.length !== 1) return { error: `save ${name} needs one source` };
    const save: ScriptSave = { name };
    if (row.json !== undefined && row.json !== null) save.json = embed(row.json);
    if (row.header !== undefined && row.header !== null) save.header = embed(row.header);
    if (row.match !== undefined && row.match !== null) {
      const pattern = embed(row.match);
      try {
        new RegExp(pattern);
      } catch {
        return { error: `save ${name} match is not a valid pattern` };
      }
      save.match = pattern;
    }
    saves.push(save);
  }
  return { saves };
}

// A step may name only the target host. Checked before any request is sent.
export function foreignHost(script: ScriptFile, target: string): string | null {
  if (script.kind !== "http" && script.kind !== "browser") return null;
  let targetUrl: URL;
  try {
    targetUrl = new URL(target);
  } catch {
    return null;
  }
  for (const step of script.steps) {
    if (script.kind === "browser" && step.action !== "open") continue;
    const raw = step.url !== "" ? step.url : step.path;
    if (raw === "") return "a step has no path";
    let resolved: URL;
    try {
      resolved = new URL(raw, targetUrl);
    } catch {
      return "a step URL is not valid";
    }
    if (resolved.host !== targetUrl.host) {
      return `calls ${resolved.host}, which is not the target ${targetUrl.host}`;
    }
  }
  return null;
}
