import { execFileSync } from "node:child_process";
import path from "node:path";
import { repoRoot } from "./mutate.js";

export function cliPath(): string {
  return path.join(repoRoot, "app/dist/src/cli.js");
}

export function runCli(args: string[], cwd: string, env?: NodeJS.ProcessEnv): { code: number; out: string; err: string } {
  try {
    const out = execFileSync(process.execPath, [cliPath(), ...args], {
      cwd,
      env: env ?? process.env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return { code: 0, out, err: "" };
  } catch (error) {
    const failed = error as { status?: number; stdout?: string; stderr?: string };
    return { code: failed.status ?? 1, out: failed.stdout ?? "", err: failed.stderr ?? "" };
  }
}
