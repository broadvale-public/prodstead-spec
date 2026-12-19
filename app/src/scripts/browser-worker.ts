import { workerData } from "node:worker_threads";
import type { HttpStep } from "./types.js";
import { applyVars } from "./vars.js";

type Input = {
  target: string;
  steps: HttpStep[];
  contains?: string;
  lacks?: string;
  runId: string;
  today: string;
  sab: SharedArrayBuffer;
};

type Browser = {
  newContext(options: { viewport: { width: number; height: number } }): Promise<{
    newPage(): Promise<Page>;
  }>;
  close(): Promise<void>;
};

type Page = {
  goto(url: string, options: { timeout: number; waitUntil: "load" }): Promise<unknown>;
  getByText(text: string, options?: { exact?: boolean }): {
    click(options: { timeout: number }): Promise<void>;
    first(): { waitFor(options: { timeout: number; state: "visible" }): Promise<void> };
  };
  getByLabel(text: string): { fill(text: string, options: { timeout: number }): Promise<void> };
  locator(selector: string): { innerText(): Promise<string> };
};

const input = workerData as Input;
const WINDOW = { width: 1280, height: 720 };
let finished = false;

function finish(payload: { seen: boolean; error?: string }): void {
  if (finished) return;
  finished = true;
  const flag = new Int32Array(input.sab);
  const bytes = new Uint8Array(input.sab);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  bytes.set(encoded, 8);
  Atomics.store(flag, 1, encoded.length);
  Atomics.store(flag, 0, 1);
  Atomics.notify(flag, 0);
}

async function run(): Promise<void> {
  let playwright: { chromium: { launch(options: { headless: boolean }): Promise<Browser> } };
  try {
    playwright = await import("playwright-core");
  } catch {
    finish({ seen: false, error: "playwright-core is not installed" });
    return;
  }
  const browser = await playwright.chromium.launch({ headless: true });
  let seen = false;
  let errorText = "";
  try {
    const context = await browser.newContext({ viewport: WINDOW });
    const page = await context.newPage();
    const target = new URL(input.target);
    const vars = new Map<string, string>();
    for (const step of input.steps) {
      const timeout = step.timeout_ms ?? 5000;
      if (step.action === "open") {
        const raw = applyVars(step.url !== "" ? step.url : step.path, vars, input.runId, input.today);
        const url = new URL(raw, target);
        if (url.host !== target.host) throw new Error(`calls ${url.host}, which is not the target ${target.host}`);
        await page.goto(url.href, { timeout, waitUntil: "load" });
      } else if (step.action === "click") {
        await page.getByText(applyVars(step.text, vars, input.runId, input.today), { exact: true }).click({ timeout });
      } else if (step.action === "type") {
        await page.getByLabel(applyVars(step.into, vars, input.runId, input.today)).fill(applyVars(step.text, vars, input.runId, input.today), { timeout });
      } else if (step.action === "wait") {
        await page.getByText(applyVars(step.text, vars, input.runId, input.today)).first().waitFor({ timeout, state: "visible" });
      }
    }
    const body = await page.locator("body").innerText();
    if (input.contains !== undefined) seen = body.includes(applyVars(input.contains, vars, input.runId, input.today));
    else if (input.lacks !== undefined) seen = !body.includes(applyVars(input.lacks, vars, input.runId, input.today));
    else throw new Error("a browser script asserts with contains or lacks");
  } catch (error) {
    errorText = error instanceof Error ? error.message : String(error);
  } finally {
    await browser.close();
  }
  if (errorText !== "") finish({ seen: false, error: errorText });
  else finish({ seen });
}

run().catch((error: unknown) => {
  finish({ seen: false, error: error instanceof Error ? error.message : String(error) });
});
