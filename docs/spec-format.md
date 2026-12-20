# Spec format

A spec is a folder `spec/` of YAML files beside your code. This page lists every file and every field that `check`
reads. It is taken from the check code (`app/src/check/`) and the JSON Schemas (`app/schemas/`).

- "Required" means `check` fails without it.
- "Schema" means only your editor warns. `check` does not read that field.
- Any field this page does not list is allowed and ignored, except on a case. A case allows only its own fields.

This page describes format version 2, `format: prodstead-spec/2`. Version 1 is at the end.

## The parts of a spec

| Part | Files | Needed | Checked when |
| --- | --- | --- | --- |
| Core | `spec/idea.yaml`, `spec/features/` | Yes | Always |
| Research | `spec/research/note.md`, optional `spec/research/theme.md` | No | The file exists |
| Delivery | `spec/milestones/` | No | The folder exists |
| Design | `spec/design/design.yaml`, `architecture.yaml`, `ui.yaml` | No | That file exists |
| Verifier scripts | `spec/verify/<case id>.yaml`, `spec/verify/accepted.yaml` | No | The folder exists. See [Verifier scripts](verifier-scripts.md) and [Verdicts](verdicts.md#strict-and-the-accept-file). |
| Changes | `spec/changes/<id>/` | No | With `check --change <id>`. See [Changes](changes.md). |

`check` never reads `spec/changes/` or `spec/archive/` in a plain run.

A full example with every part up to stories is in
[`skills/write-spec/example/notice-board/spec/`](../skills/write-spec/example/notice-board/spec/).

```
spec/
  idea.yaml
  research/note.md            optional
  features/
    index.yaml
    names.yaml
    plan.yaml                 optional
    <group>.yaml              one file per feature group
  milestones/                 optional
    index.yaml
    M1/milestone.yaml
    M1/epics/E1.yaml
    M1/stories/M1-E1-S1.yaml
  design/                     optional
  verify/                     optional
  changes/<id>/               a change in progress
  archive/v001/               files a change replaced
```

## idea.yaml

The idea says what problem the app solves, for whom, and what you bet will happen. It holds no claims.

```yaml
kind: idea
format: prodstead-spec/2
problem: >
  Notices go into a chat group, scroll out of view within a day, and admins
  repeat them by hand.
who:
  - id: member
    who: A person in the company who reads notices.
    needs: One page that shows every notice that still applies.
outcome: Every member who opens the board sees a notice until its end date, and never after.
how_a_claim_is_written: A claim has cases with given, do and refuted_when.
constraints:
  - Every notice has an end date.
non_goals:
  - Chat, replies or reactions.
bets:
  - id: B1
    bet: Members open the board on their own, without being sent the link each time.
    features: [notices]
    metric: Share of active members who opened the board at least once in the last 14 days.
    source: analytics
    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.
    review_by: "2027-06-30"
unknowns:
  - id: kill_number
    question: Is 40 percent the right kill number?
next: features/index.yaml
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Yes | `idea` |
| `format` | No | `prodstead-spec/2`. Without it, the spec is read as version 1. Any other value is an error. |
| `problem` | Yes | Not empty |
| `who` | Yes | A list with at least one person. Each person has `id`, `who` and `needs`, all not empty. |
| `outcome` | Yes | Not empty |
| `how_a_claim_is_written` | Yes | Not empty |
| `constraints` | Yes | Present. The schema wants a list of at least one text. |
| `non_goals` | Yes | Present. The schema wants a list of at least one text. |
| `bets` | Yes | A list with at least one bet. See below. |
| `unknowns` | Yes | Present. Each row has `id` and `question`, both not empty. |
| `next` | Yes | Not empty. Usually `features/index.yaml`. |
| `done`, `implemented` | Never | The spec stores no build state. |
| `proposition`, `reason`, `refuted_if`, `cases` | Never | A claim belongs in `features/`. |

### Bets

A bet says what you expect people to do with the app, how you will measure it, the number that makes you stop, and the
date you will look. No test can settle a bet, so it is not a claim. `check` checks its shape. No command gives a bet a
verdict.

| Field | Required | Rule |
| --- | --- | --- |
| `id` | Yes | `B1`, `B2`, ... in order, with no gaps |
| `bet` | Yes | Not empty |
| `features` | Yes | A list of at least one feature group id from `features/index.yaml` |
| `metric` | Yes | Not empty |
| `source` | Yes | One of `records`, `telemetry`, `analytics`, `audit`, or of `names.bets.sources` when `names.yaml` sets it |
| `kill_if` | Yes | Holds at least one digit |
| `review_by` | Yes | A date like `"2027-03-31"`. Quote it. |

## features/index.yaml

The list of feature group files, in order.

```yaml
kind: features
order:
  - file: greeting.yaml
    id: greeting
    title: Greeting
    items: 1
retired:
  - P4
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `features` |
| `order` | Yes | A list with at least one row |
| `order[].file` | Yes | A file name in `features/`. The file must exist. |
| `order[].id` | Yes | The group id. Bets name it in `features`. Change files name it in `group`. |
| `order[].title` | No | Text |
| `order[].items` | Yes | The exact number of claims in that file |
| `retired` | No | Claim ids that were removed. `change apply` writes this list. See [Changes](changes.md#retired-ids). |

## features/<group>.yaml

One file for each feature group. It holds the claims.

```yaml
kind: features
group: notices
title: Notices
items:
  - id: P2
    action: add
    title: An ended notice leaves the board
    proposition: A notice whose end date has passed is not shown on the board to anyone.
    reason: The board must only show what is still true.
    cases:
      - id: P2.1
        given: A notice whose end date was yesterday
        do: A member opens /
        refuted_when: The board shows the notice
        checked_by: verifier
```

File fields:

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `features` |
| `group` | Schema | Text |
| `title` | Schema | Text |
| `items` | Yes | The claims. Their count must equal `items` in the index. |

### Claims

| Field | Required | Rule |
| --- | --- | --- |
| `id` | Yes | `P` and a number. Ids run from `P1` across all files with no gaps and no repeats. A retired id may be missing, and may not be used again. |
| `action` | Yes | Not empty. Write `add`, `change` or `remove`. |
| `title` | Yes | Not empty. It is also the title in the verdict file. |
| `proposition` | Yes | Not empty. The statement the claim makes. |
| `reason` | Yes | Not empty. Why this is a claim. |
| `cases` | Yes | At least one case |
| `refuted_if` | Never | A claim lists cases instead. |
| `done`, `implemented`, `status` | Never | The spec stores no build state. |

### Cases

A case is one test. It says what you would see if the claim were false.

| Field | Required | Rule |
| --- | --- | --- |
| `id` | Yes | The claim id, a dot, and the case number from 1, in order: `P2.1`, `P2.2` |
| `given` | Yes | Not empty. The whole setup: which user, which data. |
| `do` | Yes | Not empty. One action. |
| `refuted_when` | Yes | Not empty. The one observation that proves the claim false. No vague words. |
| `checked_by` | Yes | `build`, `verifier` or `probe`, or a value from `names.cases.checked_by` when `names.yaml` sets it |
| `threshold` | No | Holds at least one digit, such as `p95 at most 500 ms over 300 requests` |

A case may have no other field. `check` reports any other field as an error.

What each `checked_by` means:

| Value | Who gives the verdict | Status |
| --- | --- | --- |
| `build` | A test in your suite whose name holds the case id | Works |
| `verifier` | A script in `spec/verify/<case id>.yaml`, replayed against the running app | Works |
| `probe` | A stored fact read from a read-only endpoint of the app | Planned. Such a case stays not yet checked. |

See [Verdicts](verdicts.md) for the full rules.

### The vague-word rule

`check` refuses a `refuted_when` that holds a word that nothing can prove true or false. It matches whole words, and
ignores case. Only `refuted_when` is checked.

The built-in words:

> fast, faster, slow, slower, quick, quickly, easy, easily, simple, clear, clearly, proper, properly, correct,
> correctly, reasonable, appropriate, good, bad, nice, intuitive, seamless, robust, efficient, smooth, soon,
> user-friendly

The error looks like this:

```
error: greeting.yaml P1.1 refuted_when uses clear. Say what is observed, with a number where one applies.
```

A spec may add words in `names.yaml`. It cannot remove a built-in word. See below.

## features/names.yaml

The nouns the claims point at, such as roles, routes or plans. The file must exist.

```yaml
kind: names
names:
  roles:
    - id: admin
      may: Post and remove notices.
    - id: member
      may: Read the board.
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `names` |
| `names` | Schema | A map. Put any nouns here. |
| `names.cases.checked_by` | No | Replaces the list of `checked_by` values. If the key is there, the list may not be empty. |
| `names.cases.vague_words` | No | Adds words to the built-in list. A list that repeats some built-in words and leaves others out is an error. An entry `-word` is an error. |
| `names.bets.sources` | No | Replaces the list of bet sources |

Most specs leave out `names.cases` and `names.bets`. The tool has those lists built in.

## features/plan.yaml

Optional. A pointer to the delivery part. `check` does not read it.

```yaml
kind: plan
note: The delivery list is ../milestones/index.yaml. This file is only a pointer.
see: ../milestones/index.yaml
```

## research/note.md

Optional. Write it when a claim rests on a page, a file or another product you looked at. When the file exists, it
must have these six headings, exactly:

```
## Question
## Sources
## What a person must do there
## Already true there
## Do not copy
## Differences that can become claims
```

Rules:

- The text before `## What a person must do there` holds at least one URL (`http://` or `https://`) or a `.md` or
  `.yaml` path.
- No claim ids. A line that starts with `P1` and the like, or the text `id: P`, is an error.

`research/theme.md` is optional too. When it exists, it needs the headings `## Colors`, `## Type` and `## Shapes`, and a
URL or a file under `research/` (`.pdf`, `.png`, `.jpg` or `.md`).

## Milestones, epics and stories

The delivery part is optional. Without it, `next` works claim by claim. With it, `next` names the next story. A story is
done when every case of its claim is proven. No file stores that a story is done.

### milestones/index.yaml

```yaml
kind: milestones
order:
  - id: M1
    title: Post and read notices
    file: M1/milestone.yaml
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `milestones` |
| `order` | Yes | At least one row of `id`, `title` (optional) and `file`. The order is the delivery order. |

### milestones/M1/milestone.yaml

```yaml
kind: milestone
id: M1
title: Post and read notices
delivers:
  - id: P1
  - id: P2
    part: An ended notice stays in the notices table. Hiding it from the board is M2.
epics:
  - id: M1-E1
    title: The board
    file: epics/E1.yaml
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `milestone` |
| `id` | Yes | Equals the `id` in the index |
| `title` | Schema | Text |
| `delivers` | Yes | At least one row. Each `id` is a claim in the spec. `part` is optional and not empty when present. |
| `epics` | Yes | At least one row of `id`, `title` and `file`. `file` is relative to `milestones/<milestone id>/`. |
| `done`, `implemented`, `status` | Never | |

Coverage rules, across all milestones:

- Every claim is in a milestone.
- A claim with no `part` is delivered whole, by exactly one milestone.
- A claim with a `part` is split. It appears with a `part` in at least two milestones. One `part` alone is an error.

### milestones/M1/epics/E1.yaml

```yaml
kind: epic
id: M1-E1
milestone: M1
title: The board
goal: An admin posts a notice with an end date, and every member reads it at /.
stories:
  - id: M1-E1-S1
    file: "../stories/M1-E1-S1.yaml"
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `epic` |
| `id` | Yes | Equals the epic `id` in the milestone |
| `milestone` | Yes | Equals the milestone id |
| `title` | Schema | Text |
| `goal` | Yes | Not empty |
| `stories` | Yes | At least one row of `id` and `file`. `file` is relative to the epic file and must exist. A story written inline is an error. |
| `build`, `how`, `proves`, `refuted_if` | Never | An epic does not carry the build. |

### milestones/M1/stories/M1-E1-S1.yaml

```yaml
kind: story
id: M1-E1-S1
epic: M1-E1
milestone: M1
title: Post a notice and show it on the board
claim: P1
build:
  - POST /notices that saves a notice and refuses one with no ends_on.
how:
  - Refuse a notice with a missing title, body, or ends_on with a 400 and the field name.
out_of_scope:
  - M1-E1-S3 owns the role check.
refuted_if: A notice posted by an admin with an end date 7 days ahead is not on a member's board.
```

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Schema | `story` |
| `id` | Yes | Equals the `id` in the epic. Story ids are unique. |
| `epic` | Yes | Equals the epic id |
| `milestone` | Yes | Equals the milestone id |
| `title` | Yes | Not empty |
| `claim` | Yes | A claim that this milestone delivers |
| `part` | When split | Required when the milestone delivers this claim with a `part` |
| `build` | Yes | A list of at least one step, none empty. What will exist. |
| `how` | Yes | A list of at least one step, none empty. How to build it. |
| `out_of_scope` | No | A list of text |
| `refuted_if` | Yes | One sentence |
| `done`, `implemented`, `status` | Never | |

Every claim that a milestone delivers needs at least one story in that milestone.

The ids follow a pattern: milestone `M1`, epic `M1-E1` in `M1/epics/E1.yaml`, story `M1-E1-S1` in
`M1/stories/M1-E1-S1.yaml`. The pattern is a convention. `check` compares the ids, not the pattern.

## Design

Optional. `check` reads three files under `spec/design/`, each only when it exists. There is no JSON Schema for them.

These files come from the Prodstead build flow. Leave a file out if you do not need it. `architecture.yaml` has four
more rules that apply only with `--addon prodstead`. See [Prodstead add-on](prodstead-addon.md#architectureyaml).

### design/design.yaml

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Yes | `design` |
| `stage` | Yes | `software_design` |
| `milestone` | Yes | Not empty |
| `covers` | Yes | A list with at least one row |
| `screens` | Yes | At least one. Each has `id` and `title`. `ui.yaml` adds `layout` and `components`. `actions` is optional. |
| `states` | Yes | A list with at least one row |
| `errors` | Yes | At least one. Each has `id`, `when` and `text`. |
| `contract.actions` | Yes | At least one. Each has `name`. |
| `out_of_scope` | Yes | A list with at least one row |
| `done`, `implemented` | Never | |

### design/architecture.yaml

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Yes | `architecture` |
| `stage` | Yes | `software_architecture` |
| `milestone` | Yes | Not empty |
| `covers` | Yes | A list with at least one row |
| `components` | Yes | At least one. Each has `id`. |
| `data.tables` | Yes | At least one. Each has `name`. |
| `network`, `secrets`, `cloud` | Yes | Each is a map |
| `ui` | Yes | A map with `components_dir`, `tokens_file`, `no_javascript` (all not empty), `packages` (a list; each has `name` and `why`), `browser_packages` (a list), `checks` (a list with at least one row) |
| `environments.uat`, `environments.production` | Yes | Each is a map |
| `transactions` | Yes | At least one. Each has `name`. |
| `out_of_scope` | Yes | A list with at least one row |
| `done`, `implemented` | Never | |

### design/ui.yaml

| Field | Required | Rule |
| --- | --- | --- |
| `kind` | Yes | `ui` |
| `tokens.colors` | Yes | A map of at least one name to a `#rrggbb` color |
| `tokens.dark` | No | A map. Each name must also be in `tokens.colors`. Each value is `#rrggbb`. |
| `tokens.fonts` | Yes | A map with at least one row |
| `text_pairs` | Yes | At least one `{text, background}` pair of color names. The contrast must be at least 4.5 to 1, in the light theme and, when `tokens.dark` is set, in the dark theme. |
| `components` | Yes | At least one. Each has `id`, `story` and `does`. Ids are unique. |
| `rules` | Yes | A list of text. Quote a rule that holds a colon and a space. |
| `dangerous_actions` | Yes | At least one. Each is a `contract.actions` name in `design.yaml`. |
| `done`, `implemented` | Never | |

When `design.yaml` exists, `ui.yaml` also checks each screen:

- It has `layout`.
- It has `components`, and each one is a component id in `ui.yaml`.
- When a component `confirm_action` exists, a screen that lists a dangerous action in `actions` uses `confirm_action`.

## Editor support

`init` writes `.vscode/settings.json` with a `yaml.schemas` map. It maps each spec file to its schema:

- When the repo has `node_modules/prodstead-spec/schemas/` (you installed the package), it uses those local files.
- Otherwise it uses the schema files of the running version on jsDelivr, such as
  `https://cdn.jsdelivr.net/npm/prodstead-spec@0.2.0/schemas/idea.schema.json`.

The editor needs a YAML language server extension that reads `yaml.schemas`, such as the Red Hat YAML extension for
VS Code. Without it, nothing checks the files while you type.

`npx prodstead-spec init --editor` writes only this setting. It works in a repo that already has a spec. If
`.vscode/settings.json` is not plain JSON (for example, it has comments), `init --editor` prints the setting and does
not change the file.

| Schema | File pattern |
| --- | --- |
| `idea.schema.json` | `spec/idea.yaml` |
| `features-index.schema.json` | `spec/features/index.yaml` |
| `names.schema.json` | `spec/features/names.yaml` |
| `plan.schema.json` | `spec/features/plan.yaml` |
| `feature-group.schema.json` | `spec/features/!(index\|names\|plan).yaml` |
| `milestones-index.schema.json` | `spec/milestones/index.yaml` |
| `milestone.schema.json` | `spec/milestones/*/milestone.yaml` |
| `epic.schema.json` | `spec/milestones/*/epics/*.yaml` |
| `story.schema.json` | `spec/milestones/*/stories/*.yaml` |
| `change.schema.json` | `spec/changes/*/change.yaml` |
| `claims.schema.json` | `spec/changes/*/claims.yaml` |
| `accept.schema.json` | `spec/verify/accepted.yaml` |
| `script.schema.json` | `spec/verify/!(accepted).yaml` |

The schemas catch the shape of a file. Only `check` catches the rules that span files, such as claim id gaps, item
counts and milestone coverage.

## Format version 1

A spec whose `idea.yaml` has no `format` key, or `format: prodstead-spec/1`, is read as version 1. Version 1 is the
format from before 0.2.0. It has these extra rules:

- `features/index.yaml` needs `checklist: { stores_done: false }`.
- Each feature group file needs `render: checklist` and `stores_done: false`.
- `milestones/index.yaml`, each milestone, each epic, and each design file need `stores_done: false`.
- `features/plan.yaml` is required.
- `names.yaml` must hold `names.cases.checked_by` and `names.cases.vague_words`. There are no built-in lists.
- The claim ids must run from `P1` with no gaps. There are no retired ids.
- `check` always reads `runtime.yaml` in the app folder, as with `--addon prodstead`. See
  [Prodstead add-on](prodstead-addon.md).

Write new specs in version 2.
