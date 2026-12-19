import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { repoRoot } from "./mutate.js";

function filesUnder(dir: string, base = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? filesUnder(full, base) : [path.relative(base, full)];
  });
}

test("P27.6 the packed package holds every skill file, the same as in the repo", () => {
  const appDir = path.join(repoRoot, "app");
  const work = mkdtempSync(path.join(tmpdir(), "pack-"));
  try {
    const name = execFileSync("npm", ["pack", "--silent", "--ignore-scripts", "--pack-destination", work], { cwd: appDir, encoding: "utf8" }).trim().split("\n").pop()!;
    execFileSync("tar", ["-xzf", path.join(work, name), "-C", work]);
    const source = path.join(repoRoot, "skills");
    const files = filesUnder(source);
    assert.ok(files.includes(path.join("import-app", "SKILL.md")));
    assert.ok(files.includes(path.join("write-spec", "SKILL.md")));
    for (const rel of files) {
      const packed = path.join(work, "package", "skills", rel);
      assert.equal(readFileSync(packed, "utf8"), readFileSync(path.join(source, rel), "utf8"), rel);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
