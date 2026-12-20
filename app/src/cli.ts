#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyChange, type ApplyFile } from "./change/apply.js";
import { specDirectory } from "./cases.js";
import { check, type CheckResult } from "./check/run.js";
import { knownAgent } from "./init/agents.js";
import { planInit } from "./init/run.js";
import { formatNext, formatStatus, progress } from "./progress.js";
import { report } from "./report.js";
import { SpecToolError, type VerdictFile } from "./types.js";
import { TEST_RUNNERS, writeTests } from "./tests/write.js";
import { verdictFile, verify } from "./verify.js";

const USAGE = [
  "usage: prodstead-spec check <app folder | spec root> [--change <id>] [--addon prodstead] [--scripts] [--verbose]",
  "usage: prodstead-spec verify [--strict] [--target <url>] [--probe <url>] [--today <date>] [result file...]",
  "usage: prodstead-spec report [--markdown] [verdict file]",
  "usage: prodstead-spec change apply <id> [app folder]",
  "usage: prodstead-spec init [folder] [--agents <id,id|all>] [--editor]",
  "usage: prodstead-spec init [folder] --ci",
  "usage: prodstead-spec tests --runner <id> [--out <folder>] [app folder]",
  "    --out is optional. It defaults to <app folder>/tests.",
  "usage: prodstead-spec next [app folder]",
  "usage: prodstead-spec status [app folder]",
].join("\n");

function main(argv: string[]): void {
  const [command, ...args] = argv;
  if (command === "check") return runCheck(args);
  if (command === "init") return runInit(args);
  if (command === "verify") return runVerify(args);
  if (command === "report") return runReport(args);
  if (command === "change") return runChange(args);
  if (command === "tests") return runTests(args);
  if (command === "next") return runProgress("next", args);
  if (command === "status") return runProgress("status", args);
  failUsage();
}

function runInit(args: string[]): void {
  const folders: string[] = [];
  let agents: string[] | undefined;
  let editorOnly = false;
  let ci = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--ci") {
      ci = true;
      continue;
    }
    if (arg === "--editor") {
      editorOnly = true;
      continue;
    }
    if (arg === "--agents") {
      const value = args[i + 1] ?? "";
      if (value === "" || value.startsWith("--")) failUsage();
      agents = value.split(",").map((part) => part.trim()).filter((part) => part !== "");
      if (agents.length === 0 || agents.some((id) => !knownAgent(id))) failUsage();
      i += 1;
      continue;
    }
    if (arg === undefined || arg.startsWith("--")) failUsage();
    folders.push(arg);
  }
  if (folders.length > 1) failUsage();
  if (ci && (editorOnly || agents !== undefined)) failUsage();
  const folder = folders[0] ?? process.cwd();
  const target = path.resolve(folder);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  const plan = planInit(target, { agents, editorOnly, ci });
  if (plan.error) {
    console.error(`error: ${plan.error}`);
    process.exit(1);
  }
  for (const file of plan.files) {
    const full = path.join(target, file.path);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, file.text);
  }
  for (const note of plan.notes ?? []) process.stdout.write(note.endsWith("\n") ? note : `${note}\n`);
  console.log(`ok ${target}`);
}

function runTests(args: string[]): void {
  let runner = "";
  let out = "";
  const folders: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--runner" || arg === "--out") {
      const value = args[i + 1] ?? "";
      if (value === "" || value.startsWith("--")) failUsage();
      if (arg === "--runner") runner = value;
      else out = value;
      i += 1;
      continue;
    }
    if (arg === undefined || arg.startsWith("--")) failUsage();
    folders.push(arg);
  }
  if (runner === "" || folders.length > 1) failUsage();
  if (!(TEST_RUNNERS as readonly string[]).includes(runner)) failUsage();
  const folder = folders[0] ?? process.cwd();
  const target = path.resolve(folder);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  const outDir = out === "" ? path.join(target, "tests") : path.resolve(out);
  try {
    const files = writeTests(target, runner, outDir);
    for (const file of files) {
      const full = path.join(outDir, file.path);
      if (existsSync(full)) continue;
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, file.text);
      const rel = path.relative(target, full).split(path.sep).join("/");
      console.log(rel);
    }
    console.log(`ok ${target}`);
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

function runChange(args: string[]): void {
  if (args[0] !== "apply") failUsage();
  const id = args[1] ?? "";
  const folder = args[2] ?? process.cwd();
  if (id === "" || id.startsWith("--") || id.includes("/") || id.includes("..") || args.length > 3) failUsage();
  if (args[2] !== undefined && args[2].startsWith("--")) failUsage();
  const target = path.resolve(folder);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  const result = applyChange(target, id);
  if (result.errors.length > 0) {
    for (const error of result.errors) console.error(`error: ${error.message}`);
    console.error(`${result.errors.length} errors`);
    process.exit(1);
  }
  writeApplied(specDirectory(target), result.files);
  console.log(`applied ${id} ${result.archive}`);
}

function writeApplied(specDir: string, files: ApplyFile[]): void {
  const stage = mkdtempSync(path.join(tmpdir(), "prodstead-spec-apply-"));
  try {
    for (const file of files) {
      const staged = path.join(stage, ...safeParts(file.path));
      mkdirSync(path.dirname(staged), { recursive: true });
      writeFileSync(staged, file.text);
    }
    for (const file of files) {
      const staged = path.join(stage, ...safeParts(file.path));
      const dest = path.join(specDir, ...safeParts(file.path));
      mkdirSync(path.dirname(dest), { recursive: true });
      writeFileSync(dest, readFileSync(staged));
    }
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function safeParts(filePath: string): string[] {
  const parts = filePath.split("/");
  if (parts.length === 0 || parts.some((part) => part === "" || part === "." || part === "..")) {
    throw new Error(`refusing path ${filePath}`);
  }
  return parts;
}

function runCheck(args: string[]): void {
  let change: string | undefined;
  let addon: string | undefined;
  let scripts = false;
  let verbose = false;
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--scripts") {
      scripts = true;
      continue;
    }
    if (arg === "--verbose") {
      verbose = true;
      continue;
    }
    if (arg === "--change" || arg === "--addon") {
      const value = args[i + 1] ?? "";
      if (value === "" || value.startsWith("--")) failUsage();
      if (arg === "--change") {
        if (value.includes("/") || value.includes("..")) failUsage();
        change = value;
      } else if (value !== "prodstead") {
        failUsage();
      } else {
        addon = value;
      }
      i += 1;
      continue;
    }
    if (arg === undefined || arg.startsWith("--")) failUsage();
    rest.push(arg);
  }
  if (rest.length !== 1 || rest[0] === undefined) failUsage();
  const target = path.resolve(rest[0]);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  try {
    const stat = check(target, { change, addon, scripts });
    printCheck(stat, verbose);
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

function printCheck(result: CheckResult, verbose: boolean): void {
  if (verbose) {
    for (const line of result.notes) console.log(`note: ${line}`);
  }
  for (const line of result.warnings) console.log(`warn: ${line}`);
  if (result.errors.length === 0) {
    console.log(`ok ${result.target}`);
    process.exit(0);
  }
  for (const error of result.errors) console.error(`error: ${error.message}`);
  console.error(`${result.errors.length} errors`);
  process.exit(1);
}

function runVerify(args: string[]): void {
  let strict = false;
  let target: string | undefined;
  let probe: string | undefined;
  let today: string | undefined;
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--strict") {
      strict = true;
      continue;
    }
    if (arg === "--target" || arg === "--probe" || arg === "--today") {
      const value = args[i + 1];
      if (value === undefined || value === "" || value.startsWith("--")) failUsage();
      if (arg === "--target") target = value;
      else if (arg === "--probe") probe = value;
      else today = value;
      i += 1;
      continue;
    }
    if (arg === undefined || arg.startsWith("--")) failUsage();
    files.push(arg);
  }
  if (files.length === 0 && target === undefined && probe === undefined) failUsage();
  try {
    const dir = path.resolve(process.cwd());
    const result = verify({ dir, results: files, strict, target, probe, today, commit: gitCommit(dir) });
    const outDir = path.join(dir, ".prodstead");
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, "verdicts.json"), verdictFile(result));
    for (const line of result.notes) console.log(`note: ${line}`);
    if (result.exitStatus === 0) {
      console.log("ok");
      process.exit(0);
    }
    for (const line of result.problems) console.error(`error: ${line}`);
    console.error(`${result.problems.length} errors`);
    process.exit(1);
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

function runReport(args: string[]): void {
  let markdown = false;
  const files: string[] = [];
  for (const arg of args) {
    if (arg === "--markdown") {
      markdown = true;
      continue;
    }
    if (arg.startsWith("--")) failUsage();
    files.push(arg);
  }
  if (files.length > 1) failUsage();
  const filePath = path.resolve(files[0] ?? path.join(process.cwd(), ".prodstead", "verdicts.json"));
  try {
    const verdict = JSON.parse(readFileSync(filePath, "utf8")) as VerdictFile;
    const text = report(verdict, markdown ? "markdown" : "text");
    process.stdout.write(text);
    process.exit(0);
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    const message = error instanceof Error ? error.message : String(error);
    console.error(`error: ${message}`);
    process.exit(1);
  }
}

function runProgress(kind: "next" | "status", args: string[]): void {
  if (args.length > 1 || args.some((arg) => arg.startsWith("--"))) failUsage();
  const folder = args[0] ?? process.cwd();
  const target = path.resolve(folder);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  const verdictPath = path.join(target, ".prodstead", "verdicts.json");
  const verdictText = existsSync(verdictPath) && statSync(verdictPath).isFile() ? readFileSync(verdictPath, "utf8") : null;
  const commit = gitCommit(target);
  try {
    const result = progress({ dir: target, verdictText, commit: commit === "" ? null : commit });
    process.stdout.write(kind === "next" ? formatNext(result) : formatStatus(result));
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

function gitCommit(dir: string): string {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function failUsage(): never {
  console.error(USAGE);
  process.exit(2);
}

main(process.argv.slice(2));
