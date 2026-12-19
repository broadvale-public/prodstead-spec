import { readFileSync, writeFileSync } from "node:fs";

const pkgPath = process.argv[2] ?? "app/package.json";
const actionPath = process.argv[3] ?? ".github/actions/prodstead-spec/action.yml";
const version = JSON.parse(readFileSync(pkgPath, "utf8")).version;
if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
  process.stderr.write("package version is not X.Y.Z\n");
  process.exit(1);
}
const text = readFileSync(actionPath, "utf8");
const pattern = /^([ \t]*)PRODSTEAD_SPEC_VERSION:\s*"\d+\.\d+\.\d+"/m;
if (!pattern.test(text)) {
  process.stderr.write("action.yml has no PRODSTEAD_SPEC_VERSION line\n");
  process.exit(1);
}
const next = text.replace(pattern, (_line, indent) => `${indent}PRODSTEAD_SPEC_VERSION: "${version}"`);
writeFileSync(actionPath, next);
process.stdout.write(`${version}\n`);
