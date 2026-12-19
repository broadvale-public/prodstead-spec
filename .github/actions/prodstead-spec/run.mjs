import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(process.env.INPUT_APP || ".");
const results = (process.env.INPUT_RESULTS || "").split(/\s+/).filter((part) => part !== "");
const target = process.env.INPUT_TARGET || "";
const probe = process.env.INPUT_PROBE || "";
const summary = process.env.GITHUB_STEP_SUMMARY || "";

// PRODSTEAD_CLI, then this repo's built CLI, then npx of the version in action.yml.
function findCommand() {
  const fromEnv = process.env.PRODSTEAD_CLI;
  if (fromEnv) return { bin: process.execPath, prefix: [fromEnv] };
  const built = path.resolve(here, "../../../app/dist/src/cli.js");
  if (existsSync(built) && statSync(built).isFile()) return { bin: process.execPath, prefix: [built] };
  return { bin: "npx", prefix: ["--yes", `prodstead-spec@${versionFromAction()}`, "--"] };
}

function versionFromAction() {
  const file = path.join(here, "action.yml");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const match = text.match(/^[ \t]*PRODSTEAD_SPEC_VERSION:\s*"(\d+\.\d+\.\d+)"/m);
  if (!match || match[1] === undefined) {
    process.stderr.write("error: action.yml has no PRODSTEAD_SPEC_VERSION\n");
    process.exit(1);
  }
  return match[1];
}

const command = findCommand();

function run(args) {
  try {
    const out = execFileSync(command.bin, [...command.prefix, ...args], {
      cwd: appDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, out, err: "" };
  } catch (error) {
    const failed = error;
    return {
      code: typeof failed.status === "number" ? failed.status : 1,
      out: typeof failed.stdout === "string" ? failed.stdout : "",
      err: typeof failed.stderr === "string" ? failed.stderr : "",
    };
  }
}

const checked = run(["check", appDir]);
if (checked.err) process.stderr.write(checked.err);

const verifyArgs = ["verify", "--strict"];
if (target) verifyArgs.push("--target", target);
if (probe) verifyArgs.push("--probe", probe);
verifyArgs.push(...results);
const verified = run(verifyArgs);
if (verified.err) process.stderr.write(verified.err);

const verdict = path.join(appDir, ".prodstead", "verdicts.json");
if (summary && existsSync(verdict)) {
  const reported = run(["report", "--markdown", verdict]);
  if (reported.out) appendFileSync(summary, reported.out);
}

if (checked.code !== 0 || verified.code !== 0) process.exit(1);
