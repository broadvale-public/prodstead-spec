# CLI

One command, `prodstead-spec`, with eight subcommands. Run it with `npx prodstead-spec <command>`, or install the
package and run `prodstead-spec <command>`. It needs Node 22 or later.

This page is checked against the usage text and `app/src/cli.ts` of version 0.2.0.

```
usage: prodstead-spec check <app folder | spec root> [--change <id>] [--addon prodstead] [--scripts] [--verbose]
usage: prodstead-spec verify [--strict] [--target <url>] [--probe <url>] [--today <date>] [result file...]
usage: prodstead-spec report [--markdown] [verdict file]
usage: prodstead-spec change apply <id> [app folder]
usage: prodstead-spec init [folder] [--agents <id,id|all>] [--editor]
usage: prodstead-spec init [folder] --ci
usage: prodstead-spec tests --runner <id> [--out <folder>] [app folder]
    --out is optional. It defaults to <app folder>/tests.
usage: prodstead-spec next [app folder]
usage: prodstead-spec status [app folder]
```

The tool prints this usage text, and exits with `2`, for an unknown command, an unknown flag, a missing flag value, or
a folder that does not exist. There is no `--help` or `--version` flag.

An **app folder** is a folder that holds `spec/`.

## Commands

| Command | What it does | Writes files |
| --- | --- | --- |
| `init` | Writes a sample spec, `AGENTS.md`, agent files, the skill files and editor settings. Or only agent files, only the editor settings, or only a CI workflow. | Yes |
| `check` | Checks the spec | No |
| `tests` | Writes a pending test for each `build` case that no test names | Yes, new files only |
| `verify` | Gives every case a verdict | `.prodstead/verdicts.json` |
| `report` | Prints the verdict file | No |
| `next` | Prints the next story or claim | No |
| `status` | Prints done stories per milestone and claims per verdict | No |
| `change apply` | Applies a change to the live spec | Yes |

## init

```
prodstead-spec init [folder] [--agents <id,id|all>] [--editor]
prodstead-spec init [folder] --ci
```

| Argument | Meaning |
| --- | --- |
| `folder` | The folder to write into. It must exist. Default: the current folder. |
| `--agents <ids>` | Comma-separated agent ids, or `all`. See [Agents and skills](agents.md). In a folder that holds `spec/`, writes only the agent files and the skill files. |
| `--editor` | Write only `.vscode/settings.json`. Works when `spec/` exists. Changes nothing under `spec/`. `--agents` is ignored. |
| `--ci` | Write only `.github/workflows/prodstead-spec.yml`. Works when `spec/` exists. May not be combined with `--agents` or `--editor`. |

With no flag at all, `init` refuses a folder that already holds `spec/`:

```
error: spec/ already exists
```

Without `--editor` or `--ci`, it writes:

- `spec/idea.yaml`, `spec/features/index.yaml`, `spec/features/names.yaml`, `spec/features/sample.yaml`: a sample spec
  that passes `check`.
- `spec/verify/accepted.yaml` with `cases: []`.
- `.gitignore` with the line `.prodstead/`. An existing `.gitignore` keeps its lines.
- `.vscode/settings.json` with `yaml.schemas`. The schema paths point at `node_modules/prodstead-spec/schemas/` when
  that folder exists, and at jsDelivr for the running version otherwise. Other settings in an existing file are kept.
  If that file is not plain JSON, the setting is printed and the file is not changed.
- `AGENTS.md`, and the agent files.
- `.prodstead-spec/skills/<skill>/SKILL.md`: the six core skills. A rerun replaces them. When an old `skills/` folder
  is at the top, `init` prints `skills/ at the top can be removed.` and leaves it.

It prints `ok <folder>`.

## check

```
prodstead-spec check <app folder | spec root> [--change <id>] [--addon prodstead] [--scripts]
```

| Argument | Meaning |
| --- | --- |
| `<app folder \| spec root>` | Required. A folder that holds `spec/`, a folder named `spec`, or any folder that holds the spec files directly. |
| `--change <id>` | Check the spec as it would be with `spec/changes/<id>/` laid over it. The id may not hold `/` or `..`. See [Changes](changes.md). |
| `--addon prodstead` | Also apply the Prodstead folder rules and check `runtime.yaml`. `prodstead` is the only add-on. See [Prodstead add-on](prodstead-addon.md). |
| `--scripts` | Also print a warning for each verifier script that is stale or cannot be read |
| `--verbose` | Also print the notes: what was counted, and which optional parts were skipped |

`check` copies the spec to a temporary folder and never changes it.

Output:

- `note:` lines, only with `--verbose`.
- `warn:` lines: advice, from the add-on and from `--scripts`. They do not fail.
- `ok <folder>` and exit `0`, or one `error:` line per problem, then `<n> errors`, and exit `1`. Errors go to stderr.

A clean check prints one line:

```
$ npx prodstead-spec check .
ok /path/to/my-app
```

A failing check:

```
$ npx prodstead-spec check .
error: greeting.yaml P1.1 refuted_when uses clear. Say what is observed, with a number where one applies.
1 errors
```

Every error has a fixed code, such as `vague_word`. The CLI prints only the message. The library returns both. See
[Library](library.md#check).

## tests

```
prodstead-spec tests --runner <id> --out <folder> [app folder]
```

| Argument | Meaning |
| --- | --- |
| `--runner <id>` | Required. `vitest`, `jest`, `node`, `pytest` or `go`. Another value is a usage error. |
| `--out <folder>` | Optional. Where to write the test files. A relative path is taken from the current folder. When left out, `<app folder>/tests`. |
| `app folder` | Default: the current folder |

| Runner | File name | Pending form |
| --- | --- | --- |
| `vitest` | `<group id>.test.ts` | `it.todo(...)`, importing `it` from `vitest` |
| `jest` | `<group id>.test.ts` | `it.todo(...)` |
| `node` | `<group id>.test.mjs` | `test(..., { todo: true }, ...)` from `node:test` |
| `pytest` | `test_<group id>.py` | a function with `@pytest.mark.skip` |
| `go` | `<group id>_test.go` | a function that calls `t.Skip` |

Rules:

- One file per feature group, with one pending test per `build` case. Other cases are left out.
- Each test holds the case id, and `given`, `do`, `refuted_when` and `threshold` as comments.
- A case is left out when any file under `--out` already holds its id.
- A file that already exists is never changed.
- It prints each new file, relative to the app folder, then `ok <folder>`.

`verify` reads the pytest and Go names `test_P1_1` and `TestP1_1` as `P1.1`. See
[Verdicts](verdicts.md#test-names).

## verify

```
prodstead-spec verify [--strict] [--target <url>] [--probe <url>] [--today <date>] [result file...]
```

| Argument | Meaning |
| --- | --- |
| `result file...` | JUnit XML or TAP files. Any number. |
| `--strict` | A case that is not yet checked fails the run, unless `spec/verify/accepted.yaml` names it |
| `--target <url>` | The running app. Verifier scripts are replayed against it. |
| `--probe <url>` | The probe URL. Recorded in the verdict file only. Probe cases are planned. |
| `--today <YYYY-MM-DD>` | The date of the run, for `{{today}}` values. Default: today in UTC. |

At least one result file, `--target` or `--probe` is needed. With none of them, it is a usage error.

`verify` takes no folder argument. It reads the spec of the current folder (`./spec/`, or the current folder itself if
there is no `spec/`). It writes `.prodstead/verdicts.json` in the current folder, also when a case fails. It writes no file when it
stops early, for example on a missing or unreadable result file. It records
`git rev-parse HEAD` of the current folder as the commit.

Output: `note:` lines, then `ok` and exit `0`, or one `error:` line per problem, then `<n> errors`, and exit `1`.

See [Verdicts](verdicts.md) and [Verifier scripts](verifier-scripts.md).

## report

```
prodstead-spec report [--markdown] [verdict file]
```

| Argument | Meaning |
| --- | --- |
| `verdict file` | Default: `.prodstead/verdicts.json` in the current folder |
| `--markdown` | Print a markdown table. Default: tab-separated text. |

One row per claim and per case. Rows are sorted: refuted first, then not yet checked, then proven. Inside each, by
claim and case number. A claim row has an empty checker.

```
P1	The greeting names the person		refuted
P1.2	The greeting names the person	build	refuted
P1.1	The greeting names the person	build	proven
```

## next

```
prodstead-spec next [app folder]
```

Prints the next story whose cases are not all proven, with its build steps and each case with its verdict. Without
`spec/milestones/`, it prints the next claim that is not proven. It reads `<app folder>/.prodstead/verdicts.json` and
trusts it only for the current commit. See [Verdicts](verdicts.md#how-next-and-status-use-verdicts).

```
next: P1
cases:
- P1.1 proven
- P1.2 refuted
```

## status

```
prodstead-spec status [app folder]
```

Prints, for each milestone, the done stories out of the total, then the claims by verdict.

```
M1: 0 of 4 stories done
M2: 0 of 2 stories done
claims: 0 proven, 0 refuted, 5 not yet checked
```

`next` and `status` exit `0` whatever the verdicts are. They are for reading, not for failing a build.

## change apply

```
prodstead-spec change apply <id> [app folder]
```

| Argument | Meaning |
| --- | --- |
| `<id>` | The change folder name under `spec/changes/`. It may not hold `/` or `..`. |
| `app folder` | Default: the current folder |

Runs `check --change <id>`. If it passes, writes the change into the live spec, archives what it replaced, and prints
`applied <id> <version>`. See [Changes](changes.md#apply-a-change).

## Exit codes

| Code | When |
| --- | --- |
| `0` | The command did what it was asked and nothing failed |
| `1` | The spec is not valid, a case is refuted, a test names a case that is not in the spec, `--target` gives no answer, a verifier script cannot be read or names another host, or (with `--strict`) a case is not yet checked and not accepted. Also: a file the command needs is missing or cannot be read, plain `init` finds `spec/`, `init --ci` finds the workflow already there, `change apply` finds the change already applied. |
| `2` | Unknown command, unknown flag, missing flag value, wrong number of arguments, or a folder that does not exist |

Messages for problems go to stderr. `ok` lines, notes, warnings and reports go to stdout.
