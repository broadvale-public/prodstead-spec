import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const cli = process.env.PRODSTEAD_CLI || path.resolve(here, "../../../app/dist/src/cli.js");
const appDir = path.resolve(process.env.INPUT_APP || ".");
const results = (process.env.INPUT_RESULTS || "").split(/\s+/).filter((part) => part !== "");
const target = process.env.INPUT_TARGET || "";
const probe = process.env.INPUT_PROBE || "";
const summary = process.env.GITHUB_STEP_SUMMARY || "";

function run(args) {
  try {
    const out = execFileSync(process.execPath, [cli, ...args], {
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
