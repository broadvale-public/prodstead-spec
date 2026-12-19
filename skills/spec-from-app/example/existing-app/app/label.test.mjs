import assert from "node:assert/strict";
import test from "node:test";
import { label } from "./label.mjs";

test("P3.1 the label says lamp: on when the lamp is on", () => {
  assert.equal(label(true), "lamp: on");
});
