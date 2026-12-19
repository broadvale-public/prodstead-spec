import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Stands in for the npm registry. Runs the packed tarball. Does not use the network.
const args = process.argv.slice(2);
const spec = args.find((arg) => /^prodstead-spec@\d+\.\d+\.\d+$/.test(arg));
const log = process.env.NPX_LOG ?? "";
const tarball = process.env.NPX_TARBALL ?? "";
const yamlDir = process.env.NPX_YAML ?? "";
if (log === "" || tarball === "" || yamlDir === "" || spec === undefined) {
  process.stderr.write("npx stand-in expected prodstead-spec@X.Y.Z from the packed tarball\n");
  process.exit(1);
}
appendFileSync(log, `${spec}\n`);
const version = spec.slice("prodstead-spec@".length);
const work = mkdtempSync(path.join(tmpdir(), "prodstead-npx-"));
let status = 0;
try {
  execFileSync("tar", ["-xzf", tarball, "-C", work], { stdio: "ignore" });
  const pkg = JSON.parse(readFileSync(path.join(work, "package/package.json"), "utf8"));
  if (pkg.version !== version) {
    process.stderr.write(`tarball ${pkg.version} is not ${version}\n`);
    status = 1;
  } else {
    const dest = path.join(work, "package/node_modules/yaml");
    mkdirSync(path.dirname(dest), { recursive: true });
    cpSync(yamlDir, dest, { recursive: true, dereference: true });
    const dash = args.indexOf("--");
    const rest = dash === -1 ? args.slice(args.indexOf(spec) + 1) : args.slice(dash + 1);
    const cli = path.join(work, "package/dist/src/cli.js");
    const out = execFileSync(process.execPath, [cli, ...rest], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });
    if (out) process.stdout.write(out);
  }
} catch (error) {
  const failed = error;
  if (typeof failed === "object" && failed !== null) {
    const out = "stdout" in failed && typeof failed.stdout === "string" ? failed.stdout : "";
    const err = "stderr" in failed && typeof failed.stderr === "string" ? failed.stderr : "";
    if (out) process.stdout.write(out);
    if (err) process.stderr.write(err);
    status = "status" in failed && typeof failed.status === "number" ? failed.status : 1;
  } else {
    status = 1;
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exit(status);
