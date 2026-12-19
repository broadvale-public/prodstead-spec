import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CheckMessageId } from "../src/messages.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, "../../..");
const EXAMPLE_COMMIT = "61c9457";

export function copyExample(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "prodstead-spec-test-"));
  const hold = mkdtempSync(path.join(tmpdir(), "prodstead-spec-example-"));
  try {
    const archive = execFileSync("git", ["archive", EXAMPLE_COMMIT, "skills/write-spec/example/notice-board"], {
      cwd: repoRoot,
    });
    execFileSync("tar", ["-x", "-C", hold], { input: archive });
    cpSync(path.join(hold, "skills/write-spec/example/notice-board"), dir, { recursive: true });
  } finally {
    rmSync(hold, { recursive: true, force: true });
  }
  return dir;
}

export function removeCopy(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

export function edit(dir: string, rel: string, from: string, to: string): void {
  const file = path.join(dir, rel);
  const text = readFileSync(file, "utf8");
  if (!text.includes(from)) throw new Error(`missing ${JSON.stringify(from)} in ${rel}`);
  writeFileSync(file, text.replace(from, to));
}

export function writeRel(dir: string, rel: string, text: string): void {
  const file = path.join(dir, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const design = `kind: design
stage: software_design
milestone: M1
stores_done: false
covers: [P1]
screens:
  - id: board
    title: Board
    layout: one column
    components: [notice_list, confirm_action]
    actions: [remove_notice]
states: [empty]
errors:
  - id: missing
    when: no title
    text: Title is required
contract:
  actions:
    - name: remove_notice
out_of_scope: [chat]
`;

const ui = `kind: ui
stores_done: false
tokens:
  colors:
    ink: "#111111"
    paper: "#ffffff"
  fonts:
    body: Inter
  dark:
    ink: "#ffffff"
    paper: "#111111"
text_pairs:
  - text: ink
    background: paper
components:
  - id: notice_list
    story: Shows notices
    does: Lists current notices
  - id: confirm_action
    story: Asks before a dangerous action
    does: Confirms
rules:
  - Use the ink color.
dangerous_actions:
  - remove_notice
`;

const arch = `kind: architecture
stage: software_architecture
milestone: M1
stores_done: false
covers: [P1]
components:
  - id: web
data:
  tables:
    - name: notices
network: {}
secrets: {}
cloud: {}
terraform:
  modules: []
payment:
  binding: none
support:
  widget: "off"
otlp:
  exporter: none
ui:
  components_dir: app/web
  tokens_file: spec/design/ui.yaml
  no_javascript: The board is server rendered.
  packages:
    - name: hono
      why: Routes
  browser_packages: []
  checks: [contrast]
environments:
  uat: {}
  production: {}
transactions:
  - name: post_notice
out_of_scope: [chat]
`;

export function addDesign(dir: string): void {
  writeRel(dir, "spec/design/design.yaml", design);
  writeRel(dir, "spec/design/ui.yaml", ui);
  writeRel(dir, "spec/design/architecture.yaml", arch);
}

type Apply = (dir: string) => void;

const whoBlock = `who:
  - id: admin
    who: A person in the company allowed to post and remove notices.
    needs: To post a notice once, with the date it stops applying, and know members can find it.
  - id: member
    who: A person in the company who reads notices.
    needs: One page that shows every notice that still applies, and nothing that has ended.`;

const betBlock = `bets:
  - id: B1
    bet: Members open the board on their own, without being sent the link each time.
    features: [notices]
    metric: Share of active members who opened the board at least once in the last 14 days.
    source: analytics
    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.
    review_by: "2027-06-30"`;

const caseBlock = `    cases:
      - id: P1.1
        given: An admin signed in, and a member signed in on another browser
        do: The admin posts a notice titled "Office closed Friday" with an end date 7 days ahead, then the member opens /
        refuted_when: The member's board does not show "Office closed Friday"
        checked_by: verifier
      - id: P1.2
        given: An admin signed in on the post form
        do: Submit a notice with a title and a body but no end date
        refuted_when: The notice is saved
        checked_by: verifier`;

function sourcesNoUrl(dir: string): void {
  const file = path.join(dir, "spec/research/note.md");
  const text = readFileSync(file, "utf8");
  const cut = text.indexOf("## What a person must do there");
  const head = text.slice(0, cut).replace(/https?:\/\/\S+/g, "none").replace(/\.yaml/g, "").replace(/\.md/g, "");
  writeFileSync(file, head + text.slice(cut));
}

function awsService(dir: string): void {
  edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: aws");
  edit(dir, "runtime.yaml", "    kind: worker", "    kind: service\n    dockerfile: app/web/Dockerfile\n    runs_on: ec2");
}

const setups: Record<string, Apply> = {
  missingNote: (dir) => unlinkSync(path.join(dir, "spec/research/note.md")),
  emptyNote: (dir) => writeRel(dir, "spec/research/note.md", "   \n"),
  badIdea: (dir) => writeRel(dir, "spec/idea.yaml", "bets: [\n"),
  missingHeading: (dir) => edit(dir, "spec/research/note.md", "## Question", "## Ask"),
  sourcesNoUrl,
  researchClaimId: (dir) => edit(dir, "spec/research/note.md", "## Question", "P1 is a claim\n## Question"),
  themeNoSource: (dir) => writeRel(dir, "spec/research/theme.md", "## Colors\n## Type\n## Shapes\nNo link here\n"),
  unknownFormat: (dir) => edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/99\n"),
  vagueRemoved: (dir) => {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/2\n");
    edit(dir, "spec/features/names.yaml", "      - slow\n", "");
  },
  ideaKind: (dir) => edit(dir, "spec/idea.yaml", "kind: idea", "kind: features"),
  ideaMissing: (dir) => edit(dir, "spec/idea.yaml", "problem: >", "topic: >"),
  ideaBuildState: (dir) => edit(dir, "spec/idea.yaml", "kind: idea", "kind: idea\ndone: true"),
  whoMissing: (dir) => edit(dir, "spec/idea.yaml", "    needs: To post a notice once, with the date it stops applying, and know members can find it.", "    needs:"),
  whoNoPeople: (dir) => edit(dir, "spec/idea.yaml", whoBlock, "who: []"),
  unknownMissingId: (dir) => edit(dir, "spec/idea.yaml", "  - id: pinning\n    question:", "  - id:\n    question:"),
  unknownMissingQuestion: (dir) => edit(dir, "spec/idea.yaml", "    question: Should an admin be able to pin one notice above the others? Not in the first cut.", "    question:"),
  ideaClaimField: (dir) => edit(dir, "spec/idea.yaml", "kind: idea", "kind: idea\nproposition: A claim"),
  noBets: (dir) => edit(dir, "spec/idea.yaml", "bets:\n  - id: B1", "bets: []\nunused:\n  - id: B1"),
  betNotBet: (dir) => edit(dir, "spec/idea.yaml", betBlock, "bets:\n  - not a bet"),
  betId: (dir) => edit(dir, "spec/idea.yaml", "  - id: B1", "  - id: B9"),
  betMissing: (dir) => edit(dir, "spec/idea.yaml", "    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.", "    kill_if:"),
  betKillNoNumber: (dir) => edit(dir, "spec/idea.yaml", "    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.", "    kill_if: Members stop opening the board."),
  betReviewDate: (dir) => edit(dir, "spec/idea.yaml", 'review_by: "2027-06-30"', "review_by: tomorrow"),
  betSource: (dir) => edit(dir, "spec/idea.yaml", "    source: analytics", "    source: gossip"),
  betGroup: (dir) => edit(dir, "spec/idea.yaml", "    features: [notices]", "    features: [nope]"),
  noNamesCases: (dir) => edit(dir, "spec/features/names.yaml", "  cases:", "  records:"),
  checkersEmpty: (dir) => edit(dir, "spec/features/names.yaml", "    checked_by:\n      - verifier\n      - probe\n      - build", "    checked_by: []"),
  vagueEmpty: (dir) => edit(dir, "spec/features/names.yaml", "    vague_words:\n      - fast", "    vague_words: []\n    old_words:\n      - fast"),
  noCases: (dir) => edit(dir, "spec/features/notices.yaml", "    cases:\n      - id: P1.1", "    cases: []\n    old:\n      - id: P1.1"),
  notACase: (dir) => edit(dir, "spec/features/notices.yaml", caseBlock, "    cases:\n      - just text"),
  caseId: (dir) => edit(dir, "spec/features/notices.yaml", "      - id: P1.1", "      - id: P1.9"),
  caseMissing: (dir) => edit(dir, "spec/features/notices.yaml", "        given: An admin signed in, and a member signed in on another browser", "        given:"),
  caseUnknownFields: (dir) => edit(dir, "spec/features/notices.yaml", "        checked_by: verifier\n      - id: P1.2", "        checked_by: verifier\n        note: extra\n      - id: P1.2"),
  caseChecker: (dir) => edit(dir, "spec/features/notices.yaml", "        checked_by: verifier\n      - id: P1.2", "        checked_by: human\n      - id: P1.2"),
  caseVague: (dir) => edit(dir, "spec/features/notices.yaml", 'refuted_when: The member\'s board does not show "Office closed Friday"', "refuted_when: The page is slow"),
  caseThreshold: (dir) => edit(dir, "spec/features/notices.yaml", "        threshold: p95 at most 500 ms over 300 requests", "        threshold: under the limit"),
  indexStoresDone: (dir) => edit(dir, "spec/features/index.yaml", "  stores_done: false", "  stores_done: true"),
  indexNoOrder: (dir) => edit(dir, "spec/features/index.yaml", "order:", "listing:"),
  renderChecklist: (dir) => edit(dir, "spec/features/notices.yaml", "render: checklist", "render: table"),
  groupStoresDone: (dir) => edit(dir, "spec/features/notices.yaml", "stores_done: false", "stores_done: true"),
  itemCount: (dir) => edit(dir, "spec/features/index.yaml", "    items: 3", "    items: 9"),
  itemMissing: (dir) => edit(dir, "spec/features/notices.yaml", "    title: A posted notice reaches every member", "    title:"),
  itemRefutedIf: (dir) => edit(dir, "spec/features/notices.yaml", "    reason: The board replaces the chat group only if a member finds every current notice in one place.", "    reason: The board replaces the chat group only if a member finds every current notice in one place.\n    refuted_if: It is gone."),
  itemBuildState: (dir) => edit(dir, "spec/features/notices.yaml", "    action: add\n    title: A posted notice reaches every member", "    action: add\n    status: done\n    title: A posted notice reaches every member"),
  missingFeaturesFile: (dir) => unlinkSync(path.join(dir, "spec/features/plan.yaml")),
  duplicateClaimIds: (dir) => edit(dir, "spec/features/notices.yaml", "  - id: P2", "  - id: P1"),
  claimIdShape: (dir) => edit(dir, "spec/features/notices.yaml", "  - id: P1\n", "  - id: Notice\n"),
  claimIdGaps: (dir) => edit(dir, "spec/features/notices.yaml", "  - id: P3", "  - id: P9"),
  milestonesStoresDone: (dir) => edit(dir, "spec/milestones/index.yaml", "stores_done: false", "stores_done: true"),
  milestonesNoOrder: (dir) => edit(dir, "spec/milestones/index.yaml", "order:", "listing:"),
  milestoneId: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "id: M1", "id: M9"),
  recordStoresDone: (dir) => {
    edit(dir, "spec/milestones/M1/milestone.yaml", "stores_done: false", "stores_done: true");
    edit(dir, "spec/milestones/M1/epics/E1.yaml", "stores_done: false", "stores_done: true");
  },
  milestoneNoDelivers: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "delivers:", "ships:"),
  milestoneNoEpics: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "epics:", "chapters:"),
  milestoneBuildState: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "id: M1", "id: M1\nstatus: done"),
  milestoneUnknownClaim: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "  - id: P5", "  - id: P99"),
  milestoneEmptyPart: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "    part: An ended notice stays in the notices table. Hiding it from the board is M2.", '    part: ""'),
  claimNoMilestone: (dir) => edit(dir, "spec/milestones/M1/milestone.yaml", "  - id: P1\n", "  - id: P8\n"),
  claimWholeAndAgain: (dir) => edit(dir, "spec/milestones/M2/milestone.yaml", "  - id: P3", "  - id: P1\n  - id: P3"),
  claimSinglePart: (dir) => edit(dir, "spec/milestones/M2/milestone.yaml", "  - id: P2\n    part: The board hides a notice after its end date.\n", ""),
  epicId: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "id: M1-E1", "id: M1-E9"),
  epicMilestone: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "milestone: M1", "milestone: M9"),
  epicMissingGoal: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "goal: An admin posts a notice with an end date, every member reads it at /, and only admins can write.", "goal:"),
  epicHasBuild: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "goal:", "build:\n  - A step\ngoal:"),
  epicNoStories: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "stories:", "notes:"),
  epicInlineStory: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", '  - id: M1-E1-S1\n    file: "../stories/M1-E1-S1.yaml"', "  - Write the board"),
  epicStoryMissingId: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "  - id: M1-E1-S1\n    file:", "  - id:\n    file:"),
  storyFileMissing: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "../stories/M1-E1-S1.yaml", "../stories/missing.yaml"),
  storyIdMismatch: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "id: M1-E1-S1", "id: M1-E1-S9"),
  storyEpic: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "epic: M1-E1", "epic: M1-E9"),
  storyMilestone: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "milestone: M1", "milestone: M9"),
  storyMissing: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "title: Post a notice and show it on the board", "title:"),
  storyNeedsStep: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "build:", "built:"),
  storyBuildState: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "id: M1-E1-S1", "id: M1-E1-S1\nstatus: done"),
  storyClaimNotDelivered: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S1.yaml", "claim: P1", "claim: P9"),
  storyPartialNoPart: (dir) => edit(dir, "spec/milestones/M1/stories/M1-E1-S2.yaml", "part: An ended notice stays in the notices table. Hiding it from the board is M2.", 'part: ""'),
  duplicateStoryIds: (dir) => edit(dir, "spec/milestones/M1/epics/E1.yaml", "  - id: M1-E1-S2", "  - id: M1-E1-S1"),
  designKind: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "kind: design", "kind: ui"); },
  designStage: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "stage: software_design", "stage: idea"); },
  designMissingMilestone: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "milestone: M1", "milestone:"); },
  designStoresDone: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "stores_done: false", "stores_done: true"); },
  designBuildState: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "kind: design", "kind: design\ndone: true"); },
  designCoversEmpty: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "covers: [P1]", "covers: []"); },
  designNoScreens: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "screens:", "pages:"); },
  screenMissingId: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "  - id: board", "  - id:"); },
  screenMissingTitle: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    title: Board", "    title:"); },
  designNoStates: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "states: [empty]", "states: []"); },
  errorMissing: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    text: Title is required", "    text:"); },
  designNoErrors: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "errors:", "faults:"); },
  designNoActions: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "contract:\n  actions:\n    - name: remove_notice", "contract: {}"); },
  actionMissingName: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    - name: remove_notice", "    - name:"); },
  designOutOfScope: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "out_of_scope: [chat]", "out_of_scope: []"); },
  archKind: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "kind: architecture", "kind: design"); },
  archStage: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "stage: software_architecture", "stage: idea"); },
  archMissingMilestone: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "milestone: M1", "milestone:"); },
  archStoresDone: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "stores_done: false", "stores_done: true"); },
  archBuildState: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "kind: architecture", "kind: architecture\nimplemented: true"); },
  archCoversEmpty: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "covers: [P1]", "covers: []"); },
  archNoComponents: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "components:", "parts:"); },
  componentMissingId: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  - id: web", "  - id:"); },
  archNoTables: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "data:\n  tables:\n    - name: notices", "data: {}"); },
  tableMissingName: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "    - name: notices", "    - name:"); },
  archNetwork: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "network: {}", "network: none"); },
  archSecrets: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "secrets: {}", "secrets: none"); },
  archCloud: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "cloud: {}", "cloud: none"); },
  archTerraform: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "terraform:\n  modules: []", "terraform: {}"); },
  archPayment: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  binding: none", "  binding:"); },
  archWidget: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", 'widget: "off"', "widget: maybe"); },
  archOtlp: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  exporter: none", "  exporter:"); },
  archUiEmpty: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  components_dir: app/web", "  components_dir:"); },
  archUiPackages: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  packages:", "  packs:"); },
  uiPackageNoWhy: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "      why: Routes", "      why:"); },
  archBrowserPackages: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  browser_packages: []", "  browser: []"); },
  archUiChecks: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  checks: [contrast]", "  checks: []"); },
  archUiMissing: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "ui:", "look:"); },
  archUat: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  uat: {}", "  staging: {}"); },
  archProduction: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  production: {}", "  live: {}"); },
  archNoTransactions: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "transactions:", "flows:"); },
  transactionMissingName: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "  - name: post_notice", "  - name:"); },
  archOutOfScope: (dir) => { addDesign(dir); edit(dir, "spec/design/architecture.yaml", "out_of_scope: [chat]", "out_of_scope: []"); },
  uiKind: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "kind: ui", "kind: design"); },
  uiStoresDone: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "stores_done: false", "stores_done: true"); },
  uiBuildState: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "kind: ui", "kind: ui\ndone: true"); },
  uiColor: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", '    ink: "#111111"', "    ink: black"); },
  uiNoColors: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  colors:", "  paint:"); },
  uiDarkNotMap: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  dark:", "  dark: none\n  dusk:"); },
  uiDarkColor: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", '    paper: "#111111"', '    paper: "#111111"\n    bad: white'); },
  uiDarkNoLight: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", '    paper: "#111111"', '    paper: "#111111"\n    extra: "#000000"'); },
  uiNoFonts: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  fonts:", "  type:"); },
  uiNoPairs: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "text_pairs:", "pairs:"); },
  uiPairToken: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  - text: ink", "  - text: missing"); },
  uiContrast: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", '    paper: "#ffffff"', '    paper: "#111111"'); },
  uiNoComponents: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "components:", "widgets:"); },
  uiComponentMissing: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "    does: Lists current notices", "    does:"); },
  uiDuplicateComponents: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  - id: confirm_action", "  - id: notice_list"); },
  uiNoRules: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "rules:", "notes:"); },
  uiRuleNotText: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  - Use the ink color.", "  - color: ink"); },
  screenMissingLayout: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    layout: one column", "    layout:"); },
  screenNoComponents: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    components: [notice_list, confirm_action]", "    components: []"); },
  screenUnknownComponent: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    components: [notice_list, confirm_action]", "    components: [missing]"); },
  uiNoDangerous: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "dangerous_actions:", "safe_actions:"); },
  dangerousNotAction: (dir) => { addDesign(dir); edit(dir, "spec/design/ui.yaml", "  - remove_notice", "  - explode"); },
  screenNeedsConfirm: (dir) => { addDesign(dir); edit(dir, "spec/design/design.yaml", "    components: [notice_list, confirm_action]", "    components: [notice_list]"); },
  runtimeFormat: (dir) => edit(dir, "runtime.yaml", "format: prodstead-app/1", "format: other"),
  runtimeAppId: (dir) => edit(dir, "runtime.yaml", "  id: notice-board", "  id:"),
  runtimeCloudAndClouds: (dir) => edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: cloudflare\nclouds: [aws]"),
  runtimeCloudMissing: (dir) => edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud:"),
  runtimeRowNoCloud: (dir) => edit(dir, "runtime.yaml", "cloud: cloudflare", "clouds: [cloudflare, aws]"),
  runtimeRowWrongCloud: (dir) => edit(dir, "runtime.yaml", "    kind: worker", "    kind: worker\n    cloud: aws"),
  runtimeNoUnits: (dir) => edit(dir, "runtime.yaml", "units:", "pieces:"),
  runtimeUnitKind: (dir) => edit(dir, "runtime.yaml", "    kind: worker", "    kind: lambda"),
  runtimeUnitCloudflare: (dir) => edit(dir, "runtime.yaml", "    kind: worker", "    kind: service"),
  runtimeUnitAws: (dir) => edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: aws"),
  runtimeContainer: (dir) => edit(dir, "runtime.yaml", "    kind: worker", "    kind: container"),
  runtimeServiceStart: (dir) => {
    edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: aws");
    edit(dir, "runtime.yaml", "    kind: worker", "    kind: service\n    runs_on: fargate");
  },
  runtimeRunsOnOnlyService: (dir) => edit(dir, "runtime.yaml", "    kind: worker", "    kind: worker\n    runs_on: fargate"),
  runtimeRunsOnMissing: (dir) => {
    edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: aws");
    edit(dir, "runtime.yaml", "    kind: worker", "    kind: service\n    dockerfile: app/web/Dockerfile");
  },
  runtimeRunsOnBad: (dir) => {
    edit(dir, "runtime.yaml", "cloud: cloudflare", "cloud: aws");
    edit(dir, "runtime.yaml", "    kind: worker", "    kind: service\n    dockerfile: app/web/Dockerfile\n    runs_on: lambda");
  },
  runtimeUnitPath: (dir) => edit(dir, "runtime.yaml", "    path: app/web", "    path: web"),
  runtimeDataKind: (dir) => edit(dir, "runtime.yaml", "    kind: d1", "    kind: mysql"),
  runtimeDataCloudflare: (dir) => edit(dir, "runtime.yaml", "    kind: d1", "    kind: postgres"),
  runtimeDataAws: (dir) => { awsService(dir); edit(dir, "runtime.yaml", "    kind: d1", "    kind: d1"); },
  runtimeSecret: (dir) => edit(dir, "runtime.yaml", "secrets: []", "secrets: [apiKey]"),
  runtimeNotMap: (dir) => writeRel(dir, "runtime.yaml", "- just a list\n"),
  runtimeParse: (dir) => writeRel(dir, "runtime.yaml", "units: [\n"),
  claimsRow: (dir) => {
    writeRel(dir, "spec/changes/bad/change.yaml", "id: bad\nsentence: A bad claims row\nstatus: draft\n");
    writeRel(dir, "spec/changes/bad/claims.yaml", "items:\n  - action: change\n");
  },
  claimRetired: (dir) => {
    edit(dir, "spec/idea.yaml", "kind: idea\n", "kind: idea\nformat: prodstead-spec/2\n");
    edit(dir, "spec/features/index.yaml", "order:\n", "retired:\n  - P1\norder:\n");
  },
  scriptUnknown: (dir) => writeRel(dir, "spec/verify/P99.9.yaml", "case: P99.9\n"),
  scriptCaseSentence: (dir) => writeRel(dir, "spec/verify/P2.1.yaml", [
    "case: P2.1",
    "hash: \"0000000000000000000000000000000000000000000000000000000000000000\"",
    "kind: http",
    "steps:",
    "  - method: GET",
    "    path: /",
    "assert:",
    "  contains: \"The board shows the notice\"",
    "",
  ].join("\n")),
};

const keyToSetup: Record<CheckMessageId, string> = {
  missingPath: "missingNote",
  emptyFile: "emptyNote",
  yamlParse: "badIdea",
  missingHeading: "missingHeading",
  sourcesNoUrl: "sourcesNoUrl",
  researchClaimId: "researchClaimId",
  themeNoSource: "themeNoSource",
  unknownFormat: "unknownFormat",
  ideaKind: "ideaKind",
  ideaMissing: "ideaMissing",
  ideaBuildState: "ideaBuildState",
  whoMissing: "whoMissing",
  whoNoPeople: "whoNoPeople",
  unknownMissingId: "unknownMissingId",
  unknownMissingQuestion: "unknownMissingQuestion",
  ideaClaimField: "ideaClaimField",
  noBets: "noBets",
  betNotBet: "betNotBet",
  betId: "betId",
  betMissing: "betMissing",
  betKillNoNumber: "betKillNoNumber",
  betReviewDate: "betReviewDate",
  betSource: "betSource",
  betGroup: "betGroup",
  noNamesCases: "noNamesCases",
  checkersEmpty: "checkersEmpty",
  vagueEmpty: "vagueEmpty",
  vagueRemoved: "vagueRemoved",
  claimsRow: "claimsRow",
  claimRetired: "claimRetired",
  scriptUnknown: "scriptUnknown",
  scriptCaseSentence: "scriptCaseSentence",
  noCases: "noCases",
  notACase: "notACase",
  caseId: "caseId",
  caseMissing: "caseMissing",
  caseUnknownFields: "caseUnknownFields",
  caseChecker: "caseChecker",
  caseVague: "caseVague",
  caseThreshold: "caseThreshold",
  indexStoresDone: "indexStoresDone",
  indexNoOrder: "indexNoOrder",
  renderChecklist: "renderChecklist",
  groupStoresDone: "groupStoresDone",
  itemCount: "itemCount",
  itemMissing: "itemMissing",
  itemRefutedIf: "itemRefutedIf",
  itemBuildState: "itemBuildState",
  missingFeaturesFile: "missingFeaturesFile",
  duplicateClaimIds: "duplicateClaimIds",
  noClaims: "indexNoOrder",
  claimIdShape: "claimIdShape",
  claimIdGaps: "claimIdGaps",
  milestonesStoresDone: "milestonesStoresDone",
  milestonesNoOrder: "milestonesNoOrder",
  milestoneId: "milestoneId",
  recordStoresDone: "recordStoresDone",
  milestoneNoDelivers: "milestoneNoDelivers",
  milestoneNoEpics: "milestoneNoEpics",
  milestoneBuildState: "milestoneBuildState",
  milestoneUnknownClaim: "milestoneUnknownClaim",
  milestoneEmptyPart: "milestoneEmptyPart",
  claimNoMilestone: "claimNoMilestone",
  claimWholeAndAgain: "claimWholeAndAgain",
  claimSinglePart: "claimSinglePart",
  epicId: "epicId",
  epicMilestone: "epicMilestone",
  epicMissingGoal: "epicMissingGoal",
  epicHasBuild: "epicHasBuild",
  epicNoStories: "epicNoStories",
  epicInlineStory: "epicInlineStory",
  epicStoryMissingId: "epicStoryMissingId",
  storyFileMissing: "storyFileMissing",
  storyIdMismatch: "storyIdMismatch",
  storyEpic: "storyEpic",
  storyMilestone: "storyMilestone",
  storyMissing: "storyMissing",
  storyNeedsStep: "storyNeedsStep",
  storyBuildState: "storyBuildState",
  storyClaimNotDelivered: "storyClaimNotDelivered",
  storyPartialNoPart: "storyPartialNoPart",
  milestoneClaimNoStory: "storyClaimNotDelivered",
  duplicateStoryIds: "duplicateStoryIds",
  designKind: "designKind",
  designStage: "designStage",
  designMissingMilestone: "designMissingMilestone",
  designStoresDone: "designStoresDone",
  designBuildState: "designBuildState",
  designCoversEmpty: "designCoversEmpty",
  designNoScreens: "designNoScreens",
  screenMissingId: "screenMissingId",
  screenMissingTitle: "screenMissingTitle",
  designNoStates: "designNoStates",
  errorMissing: "errorMissing",
  designNoErrors: "designNoErrors",
  designNoActions: "designNoActions",
  actionMissingName: "actionMissingName",
  designOutOfScope: "designOutOfScope",
  archKind: "archKind",
  archStage: "archStage",
  archMissingMilestone: "archMissingMilestone",
  archStoresDone: "archStoresDone",
  archBuildState: "archBuildState",
  archCoversEmpty: "archCoversEmpty",
  archNoComponents: "archNoComponents",
  componentMissingId: "componentMissingId",
  archNoTables: "archNoTables",
  tableMissingName: "tableMissingName",
  archNetwork: "archNetwork",
  archSecrets: "archSecrets",
  archCloud: "archCloud",
  archTerraform: "archTerraform",
  archPayment: "archPayment",
  archWidget: "archWidget",
  archOtlp: "archOtlp",
  archUiEmpty: "archUiEmpty",
  archUiPackages: "archUiPackages",
  uiPackageNoWhy: "uiPackageNoWhy",
  archBrowserPackages: "archBrowserPackages",
  archUiChecks: "archUiChecks",
  archUiMissing: "archUiMissing",
  archUat: "archUat",
  archProduction: "archProduction",
  archNoTransactions: "archNoTransactions",
  transactionMissingName: "transactionMissingName",
  archOutOfScope: "archOutOfScope",
  uiKind: "uiKind",
  uiStoresDone: "uiStoresDone",
  uiBuildState: "uiBuildState",
  uiColor: "uiColor",
  uiNoColors: "uiNoColors",
  uiDarkNotMap: "uiDarkNotMap",
  uiDarkColor: "uiDarkColor",
  uiDarkNoLight: "uiDarkNoLight",
  uiNoFonts: "uiNoFonts",
  uiNoPairs: "uiNoPairs",
  uiPairToken: "uiPairToken",
  uiContrast: "uiContrast",
  uiNoComponents: "uiNoComponents",
  uiComponentMissing: "uiComponentMissing",
  uiDuplicateComponents: "uiDuplicateComponents",
  uiNoRules: "uiNoRules",
  uiRuleNotText: "uiRuleNotText",
  screenMissingLayout: "screenMissingLayout",
  screenNoComponents: "screenNoComponents",
  screenUnknownComponent: "screenUnknownComponent",
  uiNoDangerous: "uiNoDangerous",
  dangerousNotAction: "dangerousNotAction",
  screenNeedsConfirm: "screenNeedsConfirm",
  runtimeFormat: "runtimeFormat",
  runtimeAppId: "runtimeAppId",
  runtimeCloudAndClouds: "runtimeCloudAndClouds",
  runtimeCloudMissing: "runtimeCloudMissing",
  runtimeRowNoCloud: "runtimeRowNoCloud",
  runtimeRowWrongCloud: "runtimeRowWrongCloud",
  runtimeNoUnits: "runtimeNoUnits",
  runtimeUnitKind: "runtimeUnitKind",
  runtimeUnitCloudflare: "runtimeUnitCloudflare",
  runtimeUnitAws: "runtimeUnitAws",
  runtimeContainer: "runtimeContainer",
  runtimeServiceStart: "runtimeServiceStart",
  runtimeRunsOnOnlyService: "runtimeRunsOnOnlyService",
  runtimeRunsOnMissing: "runtimeRunsOnMissing",
  runtimeRunsOnBad: "runtimeRunsOnBad",
  runtimeUnitPath: "runtimeUnitPath",
  runtimeDataKind: "runtimeDataKind",
  runtimeDataCloudflare: "runtimeDataCloudflare",
  runtimeDataAws: "runtimeDataAws",
  runtimeSecret: "runtimeSecret",
  runtimeNotMap: "runtimeNotMap",
  runtimeParse: "runtimeParse",
};

export type Mutation = {
  key: CheckMessageId;
  apply: Apply;
};

export const mutations: Mutation[] = (Object.keys(keyToSetup) as CheckMessageId[]).map((key) => {
  const name = keyToSetup[key];
  const apply = setups[name];
  if (!apply) throw new Error(`no setup ${name}`);
  return { key, apply };
});
