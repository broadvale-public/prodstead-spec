import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { check } from "../src/check/run.js";
import { checkMessages, type CheckMessageId } from "../src/messages.js";
import { copyExample, mutations, removeCopy } from "./mutate.js";

function changeId(dir: string): string | undefined {
  const folder = path.join(dir, "spec", "changes");
  if (!existsSync(folder)) return undefined;
  const ids = readdirSync(folder).filter((name) => !name.startsWith("."));
  return ids.length === 1 ? ids[0] : undefined;
}

function pattern(template: string): RegExp {
  const body = template.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{[a-z0-9_]+\\\}/g, ".*?");
  return new RegExp(`^${body}$`);
}

const ADDON_KEYS = new Set<CheckMessageId>(["archTerraform", "archPayment", "archWidget", "archOtlp"]);

for (const item of mutations) {
  const template = checkMessages[item.key];
  test(`check reports ${template}`, () => {
    const dir = copyExample();
    try {
      item.apply(dir);
      const result = check(dir, {
        change: changeId(dir),
        addon: ADDON_KEYS.has(item.key) ? "prodstead" : undefined,
      });
      const matched = result.errors.some((error) => pattern(template).test(error.message));
      assert.equal(matched, true, result.errors.map((error) => error.message).join("\n") || "(no errors)");
    } finally {
      removeCopy(dir);
    }
  });
}

test("every check message is named in a test", () => {
  const seen = new Set(mutations.map((item) => item.key));
  const missing = (Object.keys(checkMessages) as CheckMessageId[]).filter((key) => !seen.has(key));
  assert.deepEqual(missing, []);
});
