import { createHash } from "node:crypto";

// The script hash from M3-E1-S3. caseHash stays the M1 JSON hash.
export function scriptHash(row: { given: string; do: string; refuted_when: string; checked_by: string }): string {
  const payload = [row.given, row.do, row.refuted_when, row.checked_by].map((item) => item.trim()).join("\n");
  return createHash("sha256").update(payload).digest("hex");
}
