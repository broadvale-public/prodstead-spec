import type { Verdict } from "./types.js";

export function claimVerdict(verdicts: readonly Verdict[]): Verdict {
  if (verdicts.some((verdict) => verdict === "refuted")) return "refuted";
  if (verdicts.length > 0 && verdicts.every((verdict) => verdict === "proven")) return "proven";
  return "not yet checked";
}

export function claimNumber(id: string): number {
  const match = /^P(\d+)/.exec(id);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

export function caseNumber(id: string): number {
  const match = /\.(\d+)$/.exec(id);
  return match ? Number(match[1]) : 0;
}
