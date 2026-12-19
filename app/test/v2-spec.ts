import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type V2Case = {
  id: string;
  given?: string;
  do?: string;
  refuted_when: string;
  checked_by?: string;
  threshold?: string;
};

export type V2Claim = {
  id: string;
  title?: string;
  proposition?: string;
  reason?: string;
  cases: V2Case[];
};

const NOTE = `# Research

## Question

What does the sample do?

## Sources

See https://example.com/sample

## What a person must do there

Read the page.

## Already true there

The page loads.

## Do not copy

No editor.

## Differences that can become claims

A sample claim.
`;

export function writeV2App(dir: string, claims: V2Claim[], options?: {
  vagueWords?: string[];
  prodsteadFields?: boolean;
  plan?: boolean;
}): void {
  const spec = path.join(dir, "spec");
  const features = path.join(spec, "features");
  mkdirSync(features, { recursive: true });
  mkdirSync(path.join(spec, "research"), { recursive: true });
  writeFileSync(path.join(spec, "research", "note.md"), NOTE);
  const fields = options?.prodsteadFields === true;
  writeFileSync(path.join(spec, "idea.yaml"), [
    "kind: idea",
    "format: prodstead-spec/2",
    "problem: People lose the sample.",
    "who:",
    "  - id: owner",
    "    who: The person who owns the app.",
    "    needs: A spec that passes check.",
    "outcome: The sample claim can be replaced.",
    "how_a_claim_is_written: A claim has cases with given, do and refuted_when.",
    "constraints:",
    "  - One sample claim.",
    "non_goals:",
    "  - A second product.",
    "bets:",
    "  - id: B1",
    "    bet: The owner replaces the sample.",
    "    features: [app]",
    "    metric: Sample claims left.",
    "    source: records",
    "    kill_if: 0 owners replace the sample in 30 days.",
    "    review_by: \"2027-06-30\"",
    "unknowns:",
    "  - id: name",
    "    question: What is the app name?",
    "next: features/index.yaml",
    "",
  ].join("\n"));
  const show = fields ? "render: checklist\nstores_done: true\nshow:\n  - title\n" : "";
  const items = claims.map((claim) => {
    const cases = claim.cases.map((row) => {
      const lines = [
        `      - id: ${row.id}`,
        `        given: ${row.given ?? "The sample page"}`,
        `        do: ${row.do ?? "Open the sample page"}`,
        `        refuted_when: ${row.refuted_when}`,
        `        checked_by: ${row.checked_by ?? "build"}`,
      ];
      if (row.threshold !== undefined) lines.push(`        threshold: ${row.threshold}`);
      return lines.join("\n");
    }).join("\n");
    return [
      `  - id: ${claim.id}`,
      "    action: add",
      `    title: ${claim.title ?? "Sample claim " + claim.id}`,
      `    proposition: ${claim.proposition ?? "The sample page shows the sample word."}`,
      `    reason: ${claim.reason ?? "A sample has to be replaced."}`,
      "    cases:",
      cases,
    ].join("\n");
  }).join("\n");
  writeFileSync(path.join(features, "app.yaml"), `kind: features\ngroup: app\ntitle: App\n${show}items:\n${items}\n`);
  const indexShow = fields ? "checklist:\n  render: checklist\n  show: [title]\n  stores_done: true\n" : "";
  writeFileSync(path.join(features, "index.yaml"), `kind: features\n${indexShow}order:\n  - file: app.yaml\n    id: app\n    title: App\n    items: ${claims.length}\n`);
  const vague = options?.vagueWords;
  const casesBlock = vague === undefined
    ? ""
    : `  cases:\n    vague_words:\n${vague.map((word) => `      - ${word}`).join("\n")}\n`;
  writeFileSync(path.join(features, "names.yaml"), `kind: names\nnames:\n  roles:\n    - id: owner\n      may: Use the app.\n${casesBlock}`);
  if (options?.plan === true) {
    writeFileSync(path.join(features, "plan.yaml"), "kind: plan\nnote: The delivery list is ../milestones/index.yaml.\nsee: ../milestones/index.yaml\n");
  }
}
