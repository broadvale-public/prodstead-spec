import http from "node:http";
import https from "node:https";
import type { IncomingHttpHeaders } from "node:http";
import { workerData } from "node:worker_threads";
import type { HttpResult } from "./types.js";

type Input = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs: number;
  sab: SharedArrayBuffer;
};

const input = workerData as Input;
let finished = false;

function finish(payload: HttpResult): void {
  if (finished) return;
  finished = true;
  const flag = new Int32Array(input.sab);
  const bytes = new Uint8Array(input.sab);
  let encoded = new TextEncoder().encode(JSON.stringify(payload));
  const max = input.sab.byteLength - 8;
  if (encoded.length > max) {
    encoded = new TextEncoder().encode(JSON.stringify({
      status: 0,
      headers: {},
      body: "",
      error: "response is too large",
    } satisfies HttpResult));
  }
  bytes.set(encoded, 8);
  Atomics.store(flag, 1, encoded.length);
  Atomics.store(flag, 0, 1);
  Atomics.notify(flag, 0);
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
  redirectsLeft: number,
): Promise<HttpResult> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (payload: HttpResult): void => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };
    const lib = url.startsWith("https:") ? https : http;
    // A direct agent ignores HTTP_PROXY. A script may call only the target host.
    const agent = new lib.Agent();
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
          once(next.href, nextMethod, headers, nextMethod === method ? body : undefined, redirectsLeft - 1).then(done);
          return;
        }
        done({ status, headers: flatten(res.headers), body: Buffer.concat(chunks).toString("utf8") });
      });
    });
    req.setTimeout(input.timeoutMs, () => {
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

once(input.url, input.method, input.headers, input.body, 5).then(finish).catch((error: unknown) => {
  finish({ status: 0, headers: {}, body: "", error: error instanceof Error ? error.message : String(error) });
});
