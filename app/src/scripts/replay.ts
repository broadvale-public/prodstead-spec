import { Worker } from "node:worker_threads";
import { hasKey, isMap } from "../util.js";
import type { HttpResult, HttpStep, ScriptAssert, ScriptFile, ScriptSave } from "./types.js";

const SAB_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 5000;

// The request runs on a worker so verify stays synchronous. Atomics.wait blocks
// this thread only. A server in another thread or process can still answer.
function httpCall(request: {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
}): HttpResult {
  const sab = new SharedArrayBuffer(SAB_BYTES);
  const flag = new Int32Array(sab);
  const worker = new Worker(new URL("./http-worker.js", import.meta.url), {
    workerData: { ...request, sab },
  });
  try {
    Atomics.wait(flag, 0, 0, request.timeoutMs + 1000);
    if (Atomics.load(flag, 0) !== 1) return { status: 0, headers: {}, body: "", error: "timed out" };
    const length = Atomics.load(flag, 1);
    const text = new TextDecoder().decode(new Uint8Array(sab).subarray(8, 8 + length));
    const parsed: unknown = JSON.parse(text);
    if (!isMap(parsed)) return { status: 0, headers: {}, body: "", error: "response is not a map" };
    const headers: Record<string, string> = {};
    if (isMap(parsed.headers)) {
      for (const [key, value] of Object.entries(parsed.headers)) headers[key] = String(value);
    }
    return {
      status: typeof parsed.status === "number" ? parsed.status : 0,
      headers,
      body: typeof parsed.body === "string" ? parsed.body : "",
      error: typeof parsed.error === "string" && parsed.error !== "" ? parsed.error : undefined,
    };
  } catch (error) {
    return { status: 0, headers: {}, body: "", error: error instanceof Error ? error.message : String(error) };
  } finally {
    void worker.terminate();
  }
}

export function replayHttp(script: ScriptFile, target: string): { seen: boolean } | { error: string } {
  let targetUrl: URL;
  try {
    targetUrl = new URL(target);
  } catch {
    return { error: "target URL is not valid" };
  }
  if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") return { error: "target URL is not http" };
  const vars = new Map<string, string>();
  let last: HttpResult | null = null;
  for (const step of script.steps) {
    let url: URL;
    try {
      url = resolveStep(step, targetUrl, vars);
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
    let headers: Record<string, string>;
    let body: string | undefined;
    try {
      headers = applyHeaders(step.headers, vars);
      body = step.body === undefined ? undefined : applyVars(step.body, vars);
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
    last = httpCall({
      url: url.href,
      method: step.method.toUpperCase(),
      headers,
      body,
      timeoutMs: step.timeout_ms ?? DEFAULT_TIMEOUT_MS,
    });
    if (last.error) return { error: last.error };
    const saved = capture(step.save, last, vars);
    if (saved !== null) return { error: saved };
  }
  if (last === null) return { error: "script has no step" };
  return { seen: observationSeen(last, script.assert) };
}

function resolveStep(step: HttpStep, target: URL, vars: Map<string, string>): URL {
  const raw = applyVars(step.url !== "" ? step.url : step.path, vars);
  if (raw === "") throw new Error("a step has no path");
  const resolved = new URL(raw, target);
  if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
    throw new Error(`step protocol ${resolved.protocol} is not http`);
  }
  if (resolved.host !== target.host) throw new Error(`calls ${resolved.host}, which is not the target ${target.host}`);
  return resolved;
}

function applyHeaders(headers: Record<string, string>, vars: Map<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) out[key] = applyVars(value, vars);
  return out;
}

function applyVars(text: string, vars: Map<string, string>): string {
  return text.replace(/\{\{\s*([A-Za-z_][A-Za-z0-9_.]*)\s*\}\}/g, (_all, name: string) => {
    if (name.startsWith("env.")) {
      const key = name.slice(4);
      const value = process.env[key];
      if (value === undefined || value === "") throw new Error(`environment variable ${key} is not set`);
      return value;
    }
    const value = vars.get(name);
    if (value === undefined) throw new Error(`value ${name} is not set`);
    return value;
  });
}

function capture(saves: ScriptSave[], response: HttpResult, vars: Map<string, string>): string | null {
  for (const item of saves) {
    let value: string | null = null;
    if (item.json !== undefined) value = jsonPath(response.body, item.json);
    else if (item.header !== undefined) value = response.headers[item.header.toLowerCase()] ?? null;
    else if (item.match !== undefined) {
      const found = new RegExp(item.match).exec(response.body);
      value = found?.[1] ?? null;
    }
    if (value === null || value === "") return `save ${item.name} found nothing`;
    vars.set(item.name, value);
  }
  return null;
}

function jsonPath(body: string, pathText: string): string | null {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  for (const part of pathText.split(".")) {
    if (part === "") return null;
    if (Array.isArray(value) && /^[0-9]+$/.test(part)) value = value[Number(part)];
    else if (isMap(value) && hasKey(value, part)) value = value[part];
    else return null;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return null;
}

function observationSeen(response: HttpResult, assert: ScriptAssert): boolean {
  if (assert.status !== undefined && assert.status !== response.status) return false;
  const headers = Object.entries(response.headers).map(([key, value]) => `${key}: ${value}`).join("\n");
  return `${response.status}\n${headers}\n${response.body}`.includes(assert.contains);
}
