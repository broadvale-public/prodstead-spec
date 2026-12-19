# Spec file schemas

What each file must hold for the check command to pass. Paths are inside the app's `spec/`. The worked example in
`../example/notice-board/` shows every file up to stories filled in.

## research/note.md

Markdown with these six headings, exactly: `## Question`, `## Sources`, `## What a person must do there`,
`## Already true there`, `## Do not copy`, `## Differences that can become claims`. The Sources section has at least one URL
or a `.md`/`.yaml` path. No claim ids (`P1`, `id: P`).

Optional `research/theme.md` (when the look changes): headings `## Colors`, `## Type`, `## Shapes`, and a source URL or a
file under `research/`.

## idea.yaml

| Key | Rule |
|---|---|
| `kind` | `idea` |
| `app_id`, `summary` | the app id; one sentence |
| `problem`, `outcome`, `how_a_claim_is_written` | non-empty text |
| `who` | list of `{id, who, needs}` |
| `constraints`, `non_goals` | non-empty lists of decided rules / things it will not do |
| `bets` | list of `{id: B1.., bet, features: [group ids], metric, source, kill_if (holds a number), review_by: "YYYY-MM-DD"}` |
| `unknowns` | list of `{id, question}` |
| `next` | `features/index.yaml` |
| never | `done`, `implemented`, `proposition`, `reason`, `refuted_if`, `cases` |

`source` is one of `names.bets.sources`: records, telemetry, analytics, audit.

## features/index.yaml

`kind: features`, `checklist.stores_done: false`, and `order`: a list of `{file, id, title, items}` where `items` is the
exact number of claims in that file. `features/names.yaml` and `features/plan.yaml` must exist.

## features/<group>.yaml

`kind: features`, `group`, `title`, `render: checklist`, `stores_done: false`, `show`, `items`. Each item:

| Key | Rule |
|---|---|
| `id` | `P` + number. All ids across files run P1 to the last with no gaps or repeats |
| `action` | add, change or remove |
| `title`, `proposition`, `reason` | non-empty |
| `cases` | at least one case |
| never | `refuted_if`, `done`, `implemented`, `status` |

Each case: `id` (`P7.1`, `P7.2`, in order), `given`, `do`, `refuted_when`, `checked_by` (verifier, probe or build), and
optionally `threshold` (must hold a digit). No other fields. `refuted_when` may not use a word in `names.cases.vague_words`.

## features/names.yaml

`kind: names`, `render: false`, and `names:` holding the app's nouns plus `names.cases` (fields, `checked_by`,
`vague_words`, evidence kinds) and `names.bets` (fields, `sources`, verdicts). Copy `names.cases` and `names.bets` from the
example unchanged.

## features/plan.yaml

```yaml
kind: plan
render: false
note: The delivery list is ../milestones/index.yaml. This file is only a pointer.
see: ../milestones/index.yaml
```

## milestones/index.yaml

`kind: milestones`, `stores_done: false`, `order`: list of `{id: M1, title, file: M1/milestone.yaml}` in delivery order.

## milestones/M<n>/milestone.yaml

`kind: milestone`, `id` (matches the index), `stores_done: false`, `delivers`: list of `{id: P<n>}` or
`{id: P<n>, part: <slice>}`, `epics`: list of `{id: M<n>-E<k>, title, file: epics/E<k>.yaml}`.

Every claim is delivered whole by exactly one milestone, or in parts by two or more. A single `part` fails.

## milestones/M<n>/epics/E<k>.yaml

`kind: epic`, `id: M<n>-E<k>`, `milestone: M<n>`, `title`, `goal`, `stores_done: false`, `stories`: list of
`{id: M<n>-E<k>-S<j>, file: "../stories/M<n>-E<k>-S<j>.yaml"}`. Never `build`, `how`, `proves`, `refuted_if`.

## milestones/M<n>/stories/M<n>-E<k>-S<j>.yaml

`kind: story`, `id`, `epic`, `milestone`, `title`, `claim` (a claim this milestone delivers), `part` (when that delivery has
one), `stores_done: false`, `build` (non-empty list), `how` (non-empty list), optional `out_of_scope`, `refuted_if` (one
sentence). Every delivered claim has at least one story.

## design/design.yaml

`kind: design`, `stage: software_design`, `milestone`, `stores_done: false`, `covers` (non-empty), `screens` (each `id`,
`title`, `layout`, `components`, optional `actions`), `states` (non-empty), `errors` (each `id`, `when`, `text`),
`contract.actions` (each `name`), `out_of_scope` (non-empty).

## design/architecture.yaml

`kind: architecture`, `stage: software_architecture`, `milestone`, `stores_done: false`, `covers`, `components` (each
`id`), `data.tables` (each `name`), `network`, `secrets`, `cloud` (maps), `terraform.modules` (list), `payment.binding`,
`support.widget` (on or off), `otlp.exporter`, `ui` (`components_dir`, `tokens_file`, `no_javascript`, `packages` each with
`name` and `why`, `browser_packages`, `checks`), `environments.uat` and `environments.production`, `transactions` (each
`name`), `out_of_scope`. The numbers the four release checks use (secure, scalable, elastic, maintainable) are declared
here; a check with no declared number fails.

## design/ui.yaml

`kind: ui`, `stores_done: false`, `tokens.colors` (`#rrggbb` each), optional `tokens.dark` (overrides of existing names),
`tokens.fonts`, `text_pairs` (`{text, background}` token names, at least 4.5 to 1 in light and dark), `components` (each `id`,
`story`, `does`, unique ids), `rules` (list of strings; quote one that has ": "), `dangerous_actions` (names from
`design.yaml` contract actions). Every screen in `design.yaml` uses only components listed here; a screen showing a dangerous
action uses `confirm_action` when that component exists.

## changes/<id>/change.yaml

`id`, `sentence`, `asked_by`, `asked_on`, `decisions` (list), `status` (draft, then applied), `archive` (the version the
replaced files went to, once applied). The other files in the folder are whole files at their live paths. `preview/` and
`screenshots/` are working files and are never copied into the live spec.
