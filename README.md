# prodstead-spec

A spec format for software built with coding agents, and one tool that tells you, for every statement in the spec,
whether this commit proves it, refutes it, or has not checked it.

```
$ npx prodstead-spec verify --strict test-results/junit.xml
error: P4.1 is refuted
error: P2.3 is not yet checked
2 errors
```

Most spec formats are documents an agent reads before it writes code. prodstead-spec is that too. The difference is
that every statement is written so it can be proven false, and the tool keeps checking it after the code is written.
When the code changes and the spec does not, the build fails.

> Status: early. The format and the `check`, `verify` and `report` commands are released (`0.1.0`). Changes as small
> files, `init`, scripts for checking a running app, and probe checks are planned. See [Status](#status).

## The idea in one example

A claim is one statement about the app. It has one or more cases. A case is one test, written so a person or an agent
can build it with nothing else to read.

```yaml
- id: P2
  action: add
  title: An ended notice leaves the board
  proposition: A notice whose end date has passed is not shown on the board to anyone, and stays in the app's data for the audit.
  reason: The board must only show what is still true.
  cases:
    - id: P2.1
      given: A notice whose end date was yesterday
      do: A member opens /
      refuted_when: The board shows the notice
      checked_by: verifier
    - id: P2.2
      given: A notice whose end date was yesterday
      do: Read the notices table through the evidence probe
      refuted_when: The row for that notice is missing
      checked_by: probe
```

- `refuted_when` is the one thing you would see if the claim were false. Words that nothing can refute, such as
  *fast*, *easy* or *robust*, are refused by the check. Give a number instead.
- `checked_by` says who proves the case: `build` (a test in your test suite), `verifier` (a script run against the
  running app), or `probe` (a stored fact read from a read-only endpoint).
- A test proves a case by naming it: a test called `P2.2 an ended notice keeps its row` that passes makes `P2.2`
  proven. If it fails, `P2.2` is refuted.

## Quick start

You need Node 22 or later. Nothing else.

1. Copy the worked example to start a spec (an `init` command is planned):

   ```sh
   npx degit broadvale-public/prodstead-spec/skills/write-spec/example/notice-board my-app
   ```

2. Check the spec:

   ```sh
   npx prodstead-spec check my-app
   ```

   It prints `ok`, or one `error:` line per problem.

3. Name a case in a test, in any language. With the Node test runner:

   ```js
   test("P2.2 an ended notice keeps its row", () => { /* ... */ });
   ```

   Run your tests with JUnit XML or TAP output (most test runners can write one of them).

4. Get a verdict for every case:

   ```sh
   npx prodstead-spec verify --strict path/to/junit.xml
   npx prodstead-spec report --markdown
   ```

   `verify` writes `.prodstead/verdicts.json` and exits with 1 when a case is refuted, when a test names a case that is
   not in the spec, or (with `--strict`) when a case has no check and nobody accepted that by name in
   `spec/verify/accepted.yaml`.

To have a coding agent write the spec, point it at [`skills/write-spec/SKILL.md`](skills/write-spec/SKILL.md). The
skills are plain markdown, so Claude Code, Codex, Cursor, Grok Build and others can follow them.

## What a spec holds

A spec is a folder `spec/` beside your code. It has two parts. You may stop after the first.

| Part | Files | What it says |
| --- | --- | --- |
| Core (required) | `research/note.md`, `idea.yaml`, `features/*.yaml` | What you looked at, the problem, who it is for, the bets, and the claims with their cases |
| Delivery (optional) | `milestones/`, epics and stories | The order of delivery. Every claim is in a milestone, every story points at one claim |
| Design (optional) | `design/design.yaml`, `architecture.yaml`, `ui.yaml` | Screens, components, the numbers the checks use, colour tokens with contrast checked |

A **bet** in `idea.yaml` says what you expect people to do with the app, the metric, the number that would make you
stop, and the review date. All tests can pass while nobody uses the product. A bet is how the spec says that out loud.

## Use it as a library

```js
import { check, checkDocument, cases, verify, verdictFile, claimVerdict, report } from "prodstead-spec";

const { errors } = check("my-app");                       // errors are { file, code, message }
const docErrors = checkDocument("features", yamlText);     // one document, no folder needed
const result = verify({ dir: "my-app", results: [{ name: "r.tap", text: tapText }], commit: "abc123" });
const text = verdictFile(result);                          // you decide where to store it
```

Functions return data. They do not print, do not end the process, and `verify` writes no file. The package ships its
TypeScript types and the skill files (`prodstead-spec/skills/<name>/SKILL.md`).

## How it compares

Compared on 19 Dec 2026 with the public pages of three well-known tools. Sources are listed below the table.

| | prodstead-spec | OpenSpec | GitHub Spec Kit | Kiro specs |
| --- | --- | --- | --- | --- |
| Requirement form | Claim + cases with `given`, `do`, `refuted_when`, `checked_by` | Markdown requirement with SHALL, scenarios with WHEN/THEN | Free-form markdown with `[NEEDS CLARIFICATION]` markers | EARS: WHEN ... THE SYSTEM SHALL ... |
| Deterministic check of the spec | Yes: missing fields, vague words, claims in no milestone, bets with no number | None described on the README | AI review (`/speckit.analyze`) | AI review (Analyze Requirements) |
| Verdict per requirement on this commit | Yes, proven / refuted / not yet checked, from your test results | None described | Says scenarios become tests; no per-requirement report | Property-based tests from requirements, in the IDE, optional |
| Fails the build when spec and code drift | Yes: a refuted case, a test naming a missing case, or (strict) an unchecked case | No | No | Not described |
| Product measures after release | Bets with metric, kill number and review date | No | No | No |
| Changes to a spec | Change folder with full files today; small claim-only files planned | Delta files with ADDED sections, then archive | Not described on the pages read | Not described on the pages read |
| Agents supported | Any agent that reads markdown; generated agent files planned | 30+ assistants, generated commands | Many, with an `init` per agent | Kiro IDE, CLI, web |
| Install | `npx prodstead-spec` (Node 22) | curl script, npm, Homebrew | `uv` + Python 3.11 | Kiro product |
| Maturity | New, version 0.1.0 | 77k GitHub stars | 156k GitHub stars | Commercial product |

**Where prodstead-spec is ahead.** It is the only one of the four where the spec itself produces a pass or fail per
requirement from an ordinary test run, with no model in the loop and no IDE. A stale spec becomes a red build instead
of a stale document. Bets are also unique: none of the others writes down the number that would make you stop.

**Where it is behind today.** OpenSpec and Spec Kit have one-command setup for many agents, and OpenSpec has a small
delta format for changes. prodstead-spec has neither yet, both are planned. Checking a running app by script, which is
how `verifier` cases get a verdict, is planned too. Until then those cases are "not yet checked". Kiro already runs
generated tests against your code; prodstead-spec relies on tests you write and name.

**It is more work per requirement.** A claim with cases is longer than a SHALL sentence. That is the price of a
requirement a machine can check.

Sources: [OpenSpec README](https://github.com/Fission-AI/OpenSpec),
[Spec Kit README](https://github.com/github/spec-kit) and
[spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md),
[Kiro specs](https://kiro.dev/docs/specs/), [Kiro feature specs](https://kiro.dev/docs/specs/feature-specs/),
[Kiro correctness](https://kiro.dev/docs/specs/correctness/). Where a cell says "not described", the page we read did
not cover it; the tool may still do it.

## Status

| Piece | State |
| --- | --- |
| Format, version 1 | Released |
| `check`, `verify` for `build` cases, `report`, the library | Released in 0.1.0 |
| Format version 2 (no platform-only fields, built-in lists, schemas), small change files, `change apply` | Planned (M2) |
| `verifier` cases: scripts replayed against a running app, over HTTP and in a browser | Planned (M3) |
| `init`, files for coding agents, a GitHub Actions step, a skill for existing apps | Planned (M4) |
| `probe` cases and the probe contract | Planned (M5) |

This repo is specified in its own format: read [`spec/idea.yaml`](spec/idea.yaml) and the claims in
[`spec/features/`](spec/features/). Its CI runs `check` and `verify --strict` on its own spec on every push.

## Where it comes from

prodstead-spec is the spec format of [Prodstead](https://prodstead.broadvaleai.com), a platform that builds, checks and
releases apps. Prodstead imports this package. You do not need Prodstead to use it, and no command contacts Prodstead
or sends usage data.

## Repo layout

- `app/`: the `prodstead-spec` npm package, in TypeScript.
- `skills/write-spec/`: how to write and check a spec, with the worked example `example/notice-board/` and the field
  reference `reference/schemas.md`.
- `skills/import-app/`: how to move an existing app's code into the layout.
- `spec/`: this project's own spec.

## Licence

MIT. See [`LICENSE`](LICENSE).
