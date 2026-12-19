import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { caseIdsIn, cases, specDirectory } from "../cases.js";
import { readYaml } from "../load.js";
import { SpecToolError, type SpecCase } from "../types.js";
import { asArray, embed, isMap } from "../util.js";

export const TEST_RUNNERS = ["vitest", "jest", "node", "pytest", "go"] as const;

export type TestRunner = (typeof TEST_RUNNERS)[number];

export type WrittenTest = { path: string; text: string };

// Returns the files to write. It writes nothing.
// A feature-group file that already exists is left out. A case named in any
// file under out is left out. Only build cases are included.
export function writeTests(dir: string, runner: string, outDir: string): WrittenTest[] {
  if (!isRunner(runner)) throw new SpecToolError(`runner ${runner} is not known`);
  const named = namedIn(outDir);
  const files: WrittenTest[] = [];
  for (const group of buildGroups(dir)) {
    const rel = fileName(runner, group.id);
    const full = path.join(outDir, rel);
    if (existsSync(full)) continue;
    const pending = group.cases.filter((row) => !named.has(row.id));
    if (pending.length === 0) continue;
    files.push({ path: rel, text: render(runner, group.id, pending) });
  }
  return files;
}

function isRunner(runner: string): runner is TestRunner {
  return (TEST_RUNNERS as readonly string[]).includes(runner);
}

function buildGroups(dir: string): { id: string; cases: SpecCase[] }[] {
  const indexPath = path.join(specDirectory(dir), "features", "index.yaml");
  if (!existsSync(indexPath)) throw new SpecToolError(`${indexPath} is missing`);
  const index = readYaml(indexPath);
  if (!isMap(index)) throw new SpecToolError(`${indexPath} is not a map`);
  const groups: { id: string; cases: SpecCase[] }[] = [];
  for (const entry of asArray(index.order)) {
    if (!isMap(entry)) continue;
    const id = embed(entry.id);
    const filePath = path.join(specDirectory(dir), "features", embed(entry.file));
    if (id === "" || !existsSync(filePath)) continue;
    const rows = cases(readFileSync(filePath, "utf8")).filter((row) => row.checked_by === "build");
    groups.push({ id, cases: rows });
  }
  return groups;
}

function namedIn(dir: string): Set<string> {
  const ids = new Set<string>();
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return ids;
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const full = path.join(folder, name);
      if (statSync(full).isDirectory()) walk(full);
      else {
        for (const id of caseIdsIn(readFileSync(full, "utf8"))) ids.add(id);
      }
    }
  };
  walk(dir);
  return ids;
}

function fileName(runner: TestRunner, group: string): string {
  if (runner === "vitest" || runner === "jest") return `${group}.test.ts`;
  if (runner === "node") return `${group}.test.mjs`;
  const safe = ident(group);
  if (runner === "pytest") return `test_${safe}.py`;
  return `${safe}_test.go`;
}

function ident(group: string): string {
  const name = group.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const base = name === "" ? "cases" : name;
  return /^[0-9]/.test(base) ? `g_${base}` : base;
}

function render(runner: TestRunner, group: string, rows: SpecCase[]): string {
  if (runner === "vitest") return `import { it } from "vitest";\n\n${rows.map(vitestCase).join("\n")}\n`;
  if (runner === "jest") return `${rows.map(vitestCase).join("\n")}\n`;
  if (runner === "node") return `import test from "node:test";\n\n${rows.map(nodeCase).join("\n")}\n`;
  if (runner === "pytest") return `import pytest\n\n${rows.map(pytestCase).join("\n")}\n`;
  return `package ${ident(group)}\n\nimport "testing"\n\n${rows.map(goCase).join("\n")}\n`;
}

function title(row: SpecCase): string {
  return `${row.id} ${oneLine(row.do)}`.replace(/"/g, "'");
}

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function notes(row: SpecCase, mark: string): string[] {
  const lines = [
    `${mark} given: ${oneLine(row.given)}`,
    `${mark} do: ${oneLine(row.do)}`,
    `${mark} refuted_when: ${oneLine(row.refuted_when)}`,
  ];
  if (row.threshold !== undefined && row.threshold !== "") lines.push(`${mark} threshold: ${oneLine(row.threshold)}`);
  return lines;
}

function vitestCase(row: SpecCase): string {
  const body = notes(row, "  //").join("\n");
  return `it.todo("${title(row)}", () => {\n${body}\n});\n`;
}

function nodeCase(row: SpecCase): string {
  const body = notes(row, "  //").join("\n");
  return `test("${title(row)}", { todo: true }, () => {\n${body}\n});\n`;
}

function pytestCase(row: SpecCase): string {
  const body = notes(row, "    #").join("\n");
  const fn = `test_${row.id.replace(/\./g, "_")}`;
  return [`@pytest.mark.skip(reason="${title(row)}")`, `def ${fn}():`, body, `    assert "${row.id}"`, ""].join("\n");
}

function goCase(row: SpecCase): string {
  const body = notes(row, "\t//").join("\n");
  const fn = `Test${row.id.replace(/\./g, "_")}`;
  return [`func ${fn}(t *testing.T) {`, body, `\tt.Skip("${title(row)}")`, "}", ""].join("\n");
}
