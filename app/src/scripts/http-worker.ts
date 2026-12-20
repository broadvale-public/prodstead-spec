import { workerData } from "node:worker_threads";
import { runHttpScript, type HttpScriptInput, type HttpScriptOutput } from "./http-run.js";

type Input = HttpScriptInput & { sab: SharedArrayBuffer };

const input = workerData as Input;
let finished = false;

function finish(payload: HttpScriptOutput): void {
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
      times: [],
      vars: {},
      error: "response is too large",
      answered: true,
    } satisfies HttpScriptOutput));
  }
  bytes.set(encoded, 8);
  Atomics.store(flag, 1, encoded.length);
  Atomics.store(flag, 0, 1);
  Atomics.notify(flag, 0);
}

runHttpScript(input).then(finish).catch((error: unknown) => {
  finish({
    status: 0,
    headers: {},
    body: "",
    times: [],
    vars: {},
    error: error instanceof Error ? error.message : String(error),
  });
});
