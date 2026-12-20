import http from "node:http";
import https from "node:https";
import type { IncomingHttpHeaders } from "node:http";
import { hasKey, isMap } from "../util.js";
import type { HttpResult, HttpStep, ScriptSave } from "./types.js";
import { applyVars } from "./vars.js";

const DEFAULT_TIMEOUT_MS = 5000;

export type HttpScriptInput = {
  target: string;
  steps: HttpStep[];
  runId: string;
  repeatLast: number;
  today: string;
};

export type HttpScriptOutput = {
  status: number;
  headers: Record<string, string>;
  body: string;
  times: number[];
  vars: Record<string, string>;
  error?: string;
  answered?: boolean;
};

export async function runHttpScript(input: HttpScriptInput): Promise<HttpScriptOutput> {
  const agents = { http: new http.Agent({ keepAlive: true }), https: new https.Agent({ keepAlive: true }) };
  try {
    let target: URL;
    try {
      target = new URL(input.target);
    } catch {
      return fail("target URL is not valid");
    }
    if (target.protocol !== "http:" && target.protocol !== "https:") return fail("target URL is not http");
    const vars = new Map<string, string>();
    let last: HttpResult | null = null;
    const times: number[] = [];
    const steps = input.steps;
    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index];
      if (step === undefined) return fail("a step is missing");
      const repeats = index === steps.length - 1 ? input.repeatLast : 1;
      for (let sent = 0; sent < repeats; sent += 1) {
        const started = performance.now();
        const result = await sendStep(step, target, vars, input.runId, input.today, agents);
        if (index === steps.length - 1) times.push(performance.now() - started);
        if (result.error) {
          return {
            status: 0,
            headers: {},
            body: "",
            times,
            vars: saved(vars),
            error: result.error,
            answered: result.answered === true,
          };
        }
        last = result;
        const captured = capture(step.save, result, vars);
        if (captured !== null) {
          return { status: 0, headers: {}, body: "", times, vars: saved(vars), error: captured, answered: true };
        }
      }
    }
    if (last === null) return fail("script has no step");
    return { status: last.status, headers: last.headers, body: last.body, times, vars: saved(vars), answered: true };
  } finally {
    agents.http.destroy();
    agents.https.destroy();
  }
}

function fail(error: string): HttpScriptOutput {
  return { status: 0, headers: {}, body: "", times: [], vars: {}, error };
}

function saved(vars: Map<string, string>): Record<string, string> {
  return Object.fromEntries(vars);
}

type Agents = { http: http.Agent; https: https.Agent };

async function sendStep(
  step: HttpStep,
  target: URL,
  vars: Map<string, string>,
  runId: string,
  today: string,
  agents: Agents,
): Promise<HttpResult> {
  let url: URL;
  try {
    url = resolveStep(step, target, vars, runId, today);
  } catch (error) {
    return { status: 0, headers: {}, body: "", error: error instanceof Error ? error.message : String(error) };
  }
  let headers: Record<string, string>;
  let body: string | undefined;
  try {
    headers = applyHeaders(step.headers, vars, runId, today);
    body = step.body === undefined ? undefined : applyVars(step.body, vars, runId, today);
  } catch (error) {
    return { status: 0, headers: {}, body: "", error: error instanceof Error ? error.message : String(error) };
  }
  return once(url.href, step.method.toUpperCase(), headers, body, step.timeout_ms ?? DEFAULT_TIMEOUT_MS, 5, agents);
}

function resolveStep(step: HttpStep, target: URL, vars: Map<string, string>, runId: string, today: string): URL {
  const raw = applyVars(step.url !== "" ? step.url : step.path, vars, runId, today);
  if (raw === "") throw new Error("a step has no path");
  const resolved = new URL(raw, target);
  if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
    throw new Error(`step protocol ${resolved.protocol} is not http`);
  }
  if (resolved.host !== target.host) throw new Error(`calls ${resolved.host}, which is not the target ${target.host}`);
  return resolved;
}

function applyHeaders(headers: Record<string, string>, vars: Map<string, string>, runId: string, today: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) out[key] = applyVars(value, vars, runId, today);
  return out;
}

function capture(saves: ScriptSave[], response: HttpResult, vars: Map<string, string>): string | null {
  for (const item of saves) {
    let value: string | null = null;
    if (item.json !== undefined) value = jsonText(response.body, item.json);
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

function jsonText(body: string, pathText: string): string | null {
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

function flatten(headers: IncomingHttpHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    out[key.toLowerCase()] = Array.isArray(value) ? value.join(", ") : value;
  }
  return out;
}

function once(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: string | undefined,
  timeoutMs: number,
  redirectsLeft: number,
  agents: Agents,
): Promise<HttpResult> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (payload: HttpResult): void => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };
    const lib = url.startsWith("https:") ? https : http;
    const agent = url.startsWith("https:") ? agents.https : agents.http;
    const req = lib.request(url, { method, headers, agent }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });
      res.on("end", () => {
        const status = res.statusCode ?? 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && typeof location === "string" && location !== "" && redirectsLeft > 0) {
          let next: URL;
          try {
            next = new URL(location, url);
          } catch {
            done({ status, headers: flatten(res.headers), body: "", error: "redirect URL is not valid" });
            return;
          }
          if (next.host !== new URL(url).host) {
            done({
              status,
              headers: {},
              body: "",
              error: `redirect host ${next.host} is not ${new URL(url).host}`,
            });
            return;
          }
          const nextMethod = status === 307 || status === 308 ? method : "GET";
          once(next.href, nextMethod, headers, nextMethod === method ? body : undefined, timeoutMs, redirectsLeft - 1, agents).then((next) => {
            done({ ...next, answered: true });
          });
          return;
        }
        done({ status, headers: flatten(res.headers), body: Buffer.concat(chunks).toString("utf8"), answered: true });
      });
    });
    req.setTimeout(timeoutMs, () => {
      done({ status: 0, headers: {}, body: "", error: "timed out" });
      req.destroy();
    });
    req.on("error", (error) => {
      done({ status: 0, headers: {}, body: "", error: error.message });
    });
    if (body !== undefined && body !== "") req.write(body);
    req.end();
  });
}
