import { Worker } from "node:worker_threads";
import { isMap } from "../util.js";
import type { ScriptFile } from "./types.js";

const SAB_BYTES = 64 * 1024;

export function replayBrowser(script: ScriptFile, target: string, runId: string, today: string): { seen: boolean } | { error: string } {
  const sab = new SharedArrayBuffer(SAB_BYTES);
  const flag = new Int32Array(sab);
  const timeoutMs = script.steps.reduce((sum, step) => sum + (step.timeout_ms ?? 5000), 5000);
  const worker = new Worker(new URL("./browser-worker.js", import.meta.url), {
    workerData: {
      target,
      steps: script.steps,
      contains: script.assert.contains,
      lacks: script.assert.lacks,
      runId,
      today,
      sab,
    },
  });
  try {
    Atomics.wait(flag, 0, 0, timeoutMs);
    if (Atomics.load(flag, 0) !== 1) return { error: "timed out" };
    const length = Atomics.load(flag, 1);
    const parsed: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(sab).subarray(8, 8 + length)));
    if (!isMap(parsed)) return { error: "browser result is not a map" };
    if (typeof parsed.error === "string" && parsed.error !== "") return { error: parsed.error };
    return { seen: parsed.seen === true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  } finally {
    void worker.terminate();
  }
}
