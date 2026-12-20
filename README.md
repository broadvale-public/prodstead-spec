# prodstead-spec

[![npm](https://img.shields.io/npm/v/prodstead-spec)](https://www.npmjs.com/package/prodstead-spec)
[![check](https://github.com/broadvale-public/prodstead-spec/actions/workflows/check.yml/badge.svg)](https://github.com/broadvale-public/prodstead-spec/actions/workflows/check.yml)
[![licence](https://img.shields.io/badge/licence-MIT-blue)](https://github.com/broadvale-public/prodstead-spec/blob/main/LICENSE)

**Your spec, proven on every commit.**

Other spec tools help a coding agent start. prodstead-spec tells you, on every commit after that, whether the code
still does what the spec says. Each requirement gets a verdict: **proven**, **refuted** or **not yet checked**. A
refuted requirement fails the build. No AI model gives a verdict. Your test results and replayed scripts do.

```
$ npx prodstead-spec verify --strict --target http://localhost:3000 test-results/junit.xml
error: P2.1 is refuted
error: P4.3 is not yet checked
2 errors
```

## Prodstead and prodstead-spec

- **[Prodstead](https://prodstead.broadvaleai.com)** is a platform by Broadvale AI. It takes an AI-built app from
  pilot to production. It releases the app to your own cloud and checks every version. It adds sign-in, access rules,
  observability, an LLM gateway and security scanning. Nothing goes live until a named person approves. Prodstead is
  in development.
- **prodstead-spec** is the spec format and checker inside Prodstead. Prodstead uses it to decide whether a version
  does what its spec says. We made it a separate, free, MIT-licensed tool, because every team that builds with
  coding agents has the same problem.

You do not need Prodstead to use prodstead-spec. It runs on your laptop and in any CI. No command contacts Prodstead
or sends usage data. Prodstead's own rules are an add-on, and you only see them if you turn it on.

## Why it is different

Spec-driven development has one weak point. The spec is right on day one and wrong three weeks later. Nobody
notices, because nothing checks it. prodstead-spec is built to remove that weak point.

- **Every requirement can be proven false.** Each case says what you would see if the requirement were broken.
  `check` refuses words that nothing can test, such as *fast*, *easy* or *robust*.
- **Every requirement gets a verdict on every commit.** Verdicts come from your normal test run and from scripts
  replayed against your running app. They do not come from a model reading your code.
- **Drift is a red build.** A refuted case fails CI. So does a test that names a case that no longer exists. With
  `--strict`, so does a case that nothing checks, unless a named person accepted it with a reason.
- **The task list cannot lie.** `next` gives the first story whose cases are not yet proven. Nobody ticks a box by
  hand.
- **Works with the agent you already use.** `init` writes `AGENTS.md` and files for Claude Code, Cursor, Gemini CLI,
  GitHub Copilot, Windsurf, Cline, Kiro, Roo Code and opencode.
- **Plain files, one small tool.** YAML in a `spec/` folder next to your code. One npm package with one required dependency.
  No IDE, no account, no server.
- **It checks itself.** This repo is specified in its own format. Its CI runs `check` and `verify --strict` on its own
  spec on every push.

## Start in two minutes

You need Node 22 or later.

```sh
mkdir my-app && cd my-app && git init
npx prodstead-spec init          # a sample spec, AGENTS.md, editor settings
npx prodstead-spec check .       # prints ok
npx prodstead-spec tests --runner vitest --out test   # a pending test for each build case
npx prodstead-spec next .        # what to build next, with each case and its verdict
```

Then repeat:

1. Write or change a claim in `spec/features/`.
2. Run `tests` to get a pending test for each new `build` case. Fill it in, or ask your agent to.
3. Run your tests with JUnit XML or TAP output.
4. Run `verify` with the result file. It fails on a refuted case.
5. Run `next` to see what to build next.

The [getting started guide](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/getting-started.md)
walks through this with real output.

## A claim

```yaml
- id: P2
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

`checked_by` says how the case gets its verdict:

| `checked_by` | What gives the verdict | Status |
| --- | --- | --- |
| `build` | A test whose name holds the case id, such as `test("P5.1 a post with no end date is refused")` | Works |
| `verifier` | A script in `spec/verify/<case id>.yaml`, replayed against your running app over HTTP or in a headless browser | Works |
| `probe` | A stored fact read from a read-only endpoint of your app | Planned |

The script for P2.1 makes a notice that ended yesterday, opens the board as a member, and looks for it:

```yaml
case: P2.1
hash: b158cde1...          # the case text it was written for; a changed case makes the script stale
kind: http
steps:
  - method: POST
    path: /notices
    headers: { x-role: admin, content-type: application/json }
    body: '{"title":"ended {{run_id}}","end":"{{today-1d}}"}'
  - method: GET
    path: /
    headers: { x-role: member }
assert:
  contains: "ended {{run_id}}"   # seen means refuted
```

## Compared with other spec tools

Compared on 20 Dec 2026 with the public docs of each tool. Sources are below the table.

| | prodstead-spec | OpenSpec | GitHub Spec Kit | Kiro specs | Best, and why |
| --- | --- | --- | --- | --- | --- |
| Requirement form | Claim with cases: `given`, `do`, `refuted_when`, `checked_by` | Markdown, SHALL, with WHEN/THEN scenarios | Free markdown, with `[NEEDS CLARIFICATION]` markers | EARS: WHEN ... THE SYSTEM SHALL ... | **prodstead-spec.** Each case says what would prove it false and what checks it. So a machine can test it. A SHALL sentence still needs a person to decide what "done" means. |
| Checking the spec itself | Rules in code: fields, vague words, scripts, plan coverage | `openspec validate`: structure, and deltas against the main specs | AI review (`/speckit.analyze`) | AI review (Analyze requirements) | **prodstead-spec.** Its rules check meaning, not only structure: vague words, scripts that look for the words of their own case, and plans that leave a claim out. They give the same answer on every run. An AI review can differ between runs. |
| A verdict for each requirement on this commit | Yes, from test results and replayed scripts | No | No | Property-based tests, in the IDE only, optional | **prodstead-spec.** It is the only one that gives every requirement a verdict on every commit, in any CI, with no IDE. |
| Spec and code drift fails CI | Yes | No | No | Not described | **prodstead-spec.** It is the only one that turns a stale spec into a red build. |
| What to build next | `next`, from the verdicts | `tasks.md` checklist | `tasks.md` | `tasks.md` with live status | **prodstead-spec.** A checklist is ticked by a person or an agent, and can be wrong. `next` is computed from verdicts, so it cannot be wrong. |
| Changes | Claim-only change files, `change apply`, archive | Delta files, then archive | A spec and a branch per feature | Edit the spec | **prodstead-spec.** Like OpenSpec, a change lists only what it changes. In addition, `check --change` checks the spec as it would be after the change, and a removed id is never used again. |
| Generated tests | A pending test per case; an agent fills it; only a test that ran gives a verdict | No | "Acceptance scenarios become tests", written by the agent | Property-based tests, generated by Kiro | **prodstead-spec.** Each test is tied to one case by its id. A test counts only after it ran and passed in your normal test run. Kiro's tests run only inside Kiro. |
| Agents | `AGENTS.md`, read by Codex, Amp, Jules, Zed, Aider and others, plus files for 9 agents | 30+ | 40+ | Kiro IDE, CLI and web | **Even.** The common agents read `AGENTS.md` or one of our 9 files. OpenSpec and Spec Kit write a separate file for more agents, but those files hold the same instructions. |
| Product numbers after release | Bets with a metric, a kill number and a review date | No | No | No | **prodstead-spec.** It is the only one that writes down how you will know the product works for people, not only that the code passes. |
| Install | `npx prodstead-spec`, Node 22 | npm, Homebrew, curl script | `uv`, Python 3.11 | Kiro app | **prodstead-spec and OpenSpec.** Both need one command and Node. Spec Kit needs Python and `uv`. Kiro needs its app. |

**In short:** prodstead-spec is the only one of the four that keeps checking the spec after the first build. Every
requirement gets a verdict on every commit, from your own tests and scripts, with no model in the loop.

**What it costs.** A claim with cases takes more writing than a SHALL sentence. That is the price of a requirement a
machine can check. `probe` cases, which read stored facts from the running app, are planned and not built yet.

Already using OpenSpec or Spec Kit? The `import-spec` skill turns your spec into claims and cases. See
[migrating](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/migrating.md).

Sources: [OpenSpec README](https://github.com/Fission-AI/OpenSpec) and [CLI docs](https://github.com/Fission-AI/OpenSpec/blob/main/docs/cli.md),
[Spec Kit README](https://github.com/github/spec-kit), [spec-driven.md](https://github.com/github/spec-kit/blob/main/spec-driven.md) and
[integrations](https://github.github.io/spec-kit/integrations/index.html), [Kiro specs](https://kiro.dev/docs/specs/),
[correctness](https://kiro.dev/docs/specs/correctness/) and [analyze requirements](https://kiro.dev/docs/specs/analyze-requirements/).
Where a cell says "not described", the docs we read did not cover it. The tool may still do it.

## Documentation

| Page | What it covers |
| --- | --- |
| [Getting started](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/getting-started.md) | A first spec, tests and verdicts, step by step |
| [Spec format](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/spec-format.md) | Every file and field: idea, bets, claims, cases, milestones, design |
| [Verdicts](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/verdicts.md) | How each case gets its verdict, `--strict`, the verdict file |
| [Verifier scripts](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/verifier-scripts.md) | Steps, assertions, values, browser scripts |
| [Changes](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/changes.md) | Change files and `change apply` |
| [Coding agents](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/agents.md) | Agent files and the skills |
| [CI](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/ci.md) | The GitHub Action, and other CI systems |
| [Commands](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/cli.md) | Every command, flag and exit code |
| [Library](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/library.md) | Every function, with types |
| [Migrating](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/migrating.md) | From OpenSpec, Spec Kit, or an existing app |
| [Prodstead add-on](https://github.com/broadvale-public/prodstead-spec/blob/main/docs/prodstead-addon.md) | Extra rules for apps that Prodstead runs |

## Status

Version `0.2.0`. Everything on this page works, except `probe` cases, which are planned. See the
[changelog](https://github.com/broadvale-public/prodstead-spec/blob/main/app/CHANGELOG.md).

## Licence

MIT. See [`LICENSE`](https://github.com/broadvale-public/prodstead-spec/blob/main/LICENSE).
