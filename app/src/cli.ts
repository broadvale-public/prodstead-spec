#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { check } from "./check/run.js";
import { report } from "./report.js";
import { SpecToolError, type VerdictFile } from "./types.js";
import { verdictFile, verify } from "./verify.js";

const USAGE = [
  "usage: prodstead-spec check <app folder | spec root> [--change <id>]",
  "usage: prodstead-spec verify [--strict] [--target <url>] [--probe <url>] <result file>...",
  "usage: prodstead-spec report [--markdown] [verdict file]",
].join("\n");

function main(argv: string[]): void {
  const [command, ...args] = argv;
  if (command === "check") return runCheck(args);
  if (command === "verify") return runVerify(args);
  if (command === "report") return runReport(args);
  failUsage();
}

function runCheck(args: string[]): void {
  const rest = [...args];
  let change: string | undefined;
  const index = rest.indexOf("--change");
  if (index !== -1) {
    const id = rest[index + 1] ?? "";
    if (id === "" || id.includes("/") || id.includes("..")) failUsage();
    change = id;
    rest.splice(index, 2);
  }
  if (rest.length !== 1 || rest[0] === undefined || rest[0].startsWith("--")) failUsage();
  const target = path.resolve(rest[0]);
  if (!existsSync(target) || !statSync(target).isDirectory()) failUsage();
  try {
    const stat = check(target, change === undefined ? {} : { change });
    printCheck(stat);
  } catch (error) {
    if (error instanceof SpecToolError) {
      console.error(`error: ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

function printCheck(result: { notes: string[]; warnings: string[]; errors: string[]; target: string }): void {
  for (const line of result.notes) console.log(`note: ${line}`);
  for (const line of result.warnings) console.log(`warn: ${line}`);
  if (result.errors.length === 0) {
    console.log(`ok ${result.target}`);
    process.exit(0);
  }
  for (const line of result.errors) console.error(`error: ${line}`);
  console.error(`${result.errors.length} errors`);
  process.exit(1);
}

function runVerify(args: string[]): void {
  let strict = false;
  let target: string | undefined;
  let probe: string | undefined;
  const files: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--strict") {
      strict = true;
      continue;
    }
    if (arg === "--target" || arg === "--probe") {
      const value = args[i + 1];
      if (value === undefined || value.startsWith("--")) failUsage();
      if (arg === "--target") target = value;
      else probe = value;
      i += 1;
      continue;
    }
    if (arg === undefined || arg.startsWith("--")) failUsage();
    files.push(arg);
  }
  if (files.length === 0) failUsage();
  try {
    const dir = path.resolve(process.cwd());
    const result = verify({ dir, results: files, strict, target, probe, commit: gitCommit(dir) });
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
