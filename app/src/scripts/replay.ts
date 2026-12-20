import { Worker } from "node:worker_threads";
import { isMap } from "../util.js";
import { observationSeen } from "./assert.js";
import type { HttpScriptOutput } from "./http-run.js";
import type { ScriptFile } from "./types.js";

const SAB_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 5000;

export function replayHttp(script: ScriptFile, target: string, runId: string, today: string): { seen: boolean; answered?: boolean } | { error: string; answered?: boolean } {
  let targetUrl: URL;
  try {
    targetUrl = new URL(target);
  } catch {
    return { error: "target URL is not valid" };
  }
  if (targetUrl.protocol !== "http:" && targetUrl.protocol !== "https:") return { error: "target URL is not http" };
  const repeatLast = script.assert.duration?.sends ?? 1;
  const sab = new SharedArrayBuffer(SAB_BYTES);
  const flag = new Int32Array(sab);
  const worker = new Worker(new URL("./http-worker.js", import.meta.url), {
    workerData: { target, steps: script.steps, runId, repeatLast, today, sab },
  });
  const timeoutMs = waitMs(script, repeatLast);
  try {
    Atomics.wait(flag, 0, 0, timeoutMs);
    if (Atomics.load(flag, 0) !== 1) return { error: "timed out" };
    const length = Atomics.load(flag, 1);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(sab).subarray(8, 8 + length)));
    if (!isMap(parsed)) return { error: "response is not a map" };
    const result = readOutput(parsed);
    if (result.error) return { error: result.error, answered: result.answered === true };
    const vars = new Map<string, string>();
    for (const [key, value] of Object.entries(result.vars)) vars.set(key, value);
    const judged = observationSeen(result, result.times, script.assert, vars, runId, today);
    return { ...judged, answered: result.answered === true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  } finally {
    void worker.terminate();
  }
}

function waitMs(script: ScriptFile, repeatLast: number): number {
  const limits = script.steps.map((step) => step.timeout_ms ?? DEFAULT_TIMEOUT_MS);
  const last = limits[limits.length - 1] ?? DEFAULT_TIMEOUT_MS;
  const earlier = limits.slice(0, -1).reduce((sum, item) => sum + item, 0);
  return earlier + last * repeatLast + 1000;
}

function readOutput(parsed: Record<string, unknown>): HttpScriptOutput {
  const headers: Record<string, string> = {};
  if (isMap(parsed.headers)) {
    for (const [key, value] of Object.entries(parsed.headers)) headers[key] = String(value);
  }
  const vars: Record<string, string> = {};
  if (isMap(parsed.vars)) {
    for (const [key, value] of Object.entries(parsed.vars)) vars[key] = String(value);
  }
  const times = Array.isArray(parsed.times) ? parsed.times.filter((item): item is number => typeof item === "number") : [];
  return {
    status: typeof parsed.status === "number" ? parsed.status : 0,
    headers,
    body: typeof parsed.body === "string" ? parsed.body : "",
    times,
    vars,
    error: typeof parsed.error === "string" && parsed.error !== "" ? parsed.error : undefined,
    answered: parsed.answered === true,
  };
}
