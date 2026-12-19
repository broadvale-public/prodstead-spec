export function sampleFiles(folderName: string): Record<string, string> {
  const name = folderName.trim() === "" ? "app" : folderName.trim();
  const group = slug(name);
  return {
    "spec/idea.yaml": idea(name, group),
    "spec/research/note.md": note(name),
    "spec/features/index.yaml": index(group),
    "spec/features/names.yaml": names(),
    "spec/features/sample.yaml": claims(),
    "spec/verify/accepted.yaml": "cases: []\n",
  };
}

function slug(name: string): string {
  const value = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return value === "" ? "app" : value;
}

function idea(name: string, group: string): string {
  return [
    "kind: idea",
    "format: prodstead-spec/2",
    `problem: ${JSON.stringify(`${name} has a sample spec. Replace this sample.`)}`,
    "who:",
    "  - id: owner",
    "    who: The person who owns the app.",
    "    needs: A spec that passes check.",
    "outcome: The sample claim is replaced with a real one.",
    "how_a_claim_is_written: A claim has cases with given, do and refuted_when.",
    "constraints:",
    "  - Replace the sample claim.",
    "non_goals:",
    "  - A second product.",
    "bets:",
    "  - id: B1",
    "    bet: The owner replaces the sample.",
    `    features: [${group}]`,
    "    metric: Sample claims left.",
    "    source: records",
    "    kill_if: 0 owners replace the sample in 30 days.",
    "    review_by: \"2027-06-30\"",
    "unknowns:",
    "  - id: name",
    "    question: What should the sample claim say?",
    "next: features/index.yaml",
    "",
  ].join("\n");
}

function note(name: string): string {
  return [
    "# Research",
    "",
    "## Question",
    "",
    `What does ${name} do?`,
    "",
    "## Sources",
    "",
    "No page was opened. This note is a sample. See https://example.com/sample.",
    "",
    "## What a person must do there",
    "",
    "Replace the sample claim.",
    "",
    "## Already true there",
    "",
    "The folder exists.",
    "",
    "## Do not copy",
    "",
    "Do not keep the sample claim.",
    "",
    "## Differences that can become claims",
    "",
    "The real behaviour of the app, once it is known.",
    "",
  ].join("\n");
}

function index(group: string): string {
  return [
    "kind: features",
    "order:",
    "  - file: sample.yaml",
    `    id: ${group}`,
    "    title: Sample group to replace",
    "    items: 1",
    "",
  ].join("\n");
}

function names(): string {
  return [
    "kind: names",
    "names:",
    "  roles:",
    "    - id: owner",
    "      may: Replace the sample claim.",
    "",
  ].join("\n");
}

function claims(): string {
  return [
    "kind: features",
    "group: sample",
    "title: Sample group to replace",
    "items:",
    "  - id: P1",
    "    action: add",
    "    title: Sample claim to replace",
    "    proposition: The sample page shows the word ready.",
    "    reason: A sample claim is here so the spec passes check. Replace it.",
    "    cases:",
    "      - id: P1.1",
    "        given: The sample page is open",
    "        do: Read the sample page",
    "        refuted_when: The page does not show the word ready",
    "        checked_by: build",
    "",
  ].join("\n");
}
