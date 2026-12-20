# Verdicts

`verify` gives every case one of three verdicts for the current commit:

| Verdict | Meaning |
| --- | --- |
| `proven` | The check ran and did not see the observation in `refuted_when`. |
| `refuted` | The check ran and saw the observation in `refuted_when`. |
| `not yet checked` | No check ran for this case on this commit. It is never shown as proven. |

No model is used. The same spec, the same test results and the same answers from the app give the same verdicts.

## How each `checked_by` gets a verdict

| `checked_by` | What `verify` reads | Proven when | Refuted when | Otherwise |
| --- | --- | --- | --- | --- |
| `build` | The result files you pass | At least one test names the case id, and every such test passed | A test that names the case id failed | Not yet checked: no test names it, or every such test was skipped |
| `verifier` | `spec/verify/<case id>.yaml` and `--target <url>` | The replayed script did not see the observation | The replayed script saw the observation | Not yet checked: no script, a stale script, no `--target`, or the replay could not finish |
| `probe` | Nothing yet | Planned | Planned | Always not yet checked |

A claim's verdict comes from its cases:

- Refuted when any case is refuted.
- Proven when every case is proven.
- Otherwise not yet checked.

The details for `verifier` scripts are in [Verifier scripts](verifier-scripts.md).

## Test names

A test gives a verdict to every case id in its name.

- A case id is `P`, a number, a dot and a number, such as `P5.1`.
- The character before `P` may not be a letter, a digit or `_`. So `xP5.1` and `test_P5.1` do not name `P5.1`.
- The character after the last number may not be a digit. So `P5.10` names `P5.10`, not `P5.1`.
- A Python or Go function name cannot hold a dot, so `P1_1` also names `P1.1`, and so does `TestP1_1`. `P2_10` names
  `P2.10`. An underscore id inside a longer word, such as `fooP1_1` or `P1_1extra`, does not count.
- One test may name more than one case: `test("P5.1 and P5.2 refuse a post with no end date")`.
- Many tests may name the same case. Then every one of them must pass.

Good names:

```js
test("P5.1 a post with no end date is refused", ...)
it("P2.1 hides an ended notice", ...)
describe("P3.1", () => { it("p95 is at most 500 ms", ...) })   // only if your reporter puts the describe text in the name
```

For JUnit, the id must be in the `name` attribute of `<testcase>`. The `classname` attribute is not read. Check what your
reporter writes into `name`.

### A test that names a missing case

When a test names a case id that is not in the spec, `verify` fails, with or without `--strict`:

```
$ npx prodstead-spec verify test-results/u.tap
error: test P9.1 removed case names P9.1, which is not in the spec
1 errors
```

This also counts for a skipped test. It catches a test that still points at a removed or renumbered case.

### Pending tests from the `tests` command

`tests` writes one pending test per `build` case. Each test name holds the case id, so the id reaches the result file:

| Runner | File | Pending form | Test name |
| --- | --- | --- | --- |
| `vitest` | `<group>.test.ts` | `it.todo(...)` | `P1.1 <do>` |
| `jest` | `<group>.test.ts` | `it.todo(...)` | `P1.1 <do>` |
| `node` | `<group>.test.mjs` | `test(..., { todo: true }, ...)` | `P1.1 <do>` |
| `pytest` | `test_<group>.py` | `@pytest.mark.skip(reason="P1.1 <do>")` | function `test_P1_1` |
| `go` | `<group>_test.go` | `t.Skip("P1.1 <do>")` | function `TestP1_1` |

A TAP file with the pytest and Go names, run with the walk-through spec:

```
TAP version 13
1..2
ok 1 - test_P1_1
not ok 2 - TestP1_2
```

```
$ npx prodstead-spec verify u.tap
note: the commit id is empty
error: P1.2 is refuted
1 errors
```

## Result files

`verify` reads JUnit XML and TAP. It looks at the text to decide which one a file is. Any other file is an error:

```
error: /path/to/my-app/test-results/x.json is not a JUnit or TAP result file
```

You may pass more than one file. All tests from all files count together.

### JUnit XML

A file is JUnit when it starts with `<` and holds `<testsuites`, `<testsuite` or `<testcase`.

| `<testcase>` holds | Status |
| --- | --- |
| `status="skipped"` or a `<skipped>` child | skipped |
| `status="failed"` or `status="error"`, or a `<failure>` or `<error>` child | failed |
| none of these | passed |

Most runners write JUnit XML:

| Runner | How |
| --- | --- |
| node:test | `node --test --test-reporter=junit --test-reporter-destination=test-results/junit.xml` |
| vitest | `vitest run --reporter=junit --outputFile=test-results/junit.xml` |
| jest | the `jest-junit` reporter |
| pytest | `pytest --junitxml=test-results/junit.xml` |
| go | a converter such as `go-junit-report` |

Check your runner's docs for the exact flags.

### TAP

A file is TAP when it starts with `TAP version` or `1..`, or has a line that starts with `ok` or `not ok`.

```
TAP version 13
1..3
ok 1 - P1.1 Call greet('Ada')
not ok 2 - P1.2 Call greet('')
ok 3 - P1.3 old test # SKIP
```

- `ok` is passed. `not ok` is failed.
- A `# SKIP` or `# TODO` directive is skipped.
- The number and the `- ` before the name are dropped.
- YAML blocks between `---` and `...` are ignored.
- Indented lines (subtests) count too.

## The verdict file

`verify` writes `.prodstead/verdicts.json` in the current folder. `init` adds `.prodstead/` to `.gitignore`, so the file
is not committed.

This is the file from the [walk-through](getting-started.md), after the tests passed:

```json
{
  "format": "prodstead-verdicts/1",
  "commit": "36711374b06e6189e1dbf752be10b65e8c2d1f6e",
  "target": "",
  "probe": "",
  "today": "2026-12-20",
  "cases": [
    {
      "id": "P1.1",
      "claim": "P1",
      "title": "The greeting names the person",
      "checker": "build",
      "verdict": "proven"
    },
    {
      "id": "P1.2",
      "claim": "P1",
      "title": "The greeting names the person",
      "checker": "build",
      "verdict": "proven"
    }
  ],
  "claims": [
    {
      "id": "P1",
      "title": "The greeting names the person",
      "verdict": "proven"
    }
  ]
}
```

| Field | What it holds |
| --- | --- |
| `format` | Always `prodstead-verdicts/1` for this version |
| `commit` | The output of `git rev-parse HEAD` in the current folder. Empty when there is no git repo or no commit, and then `verify` prints `note: the commit id is empty`. |
| `target` | The `--target` URL, or empty |
| `probe` | The `--probe` URL, or empty. Recorded only. Probe cases are planned. |
| `today` | The date of the run, `YYYY-MM-DD` in UTC, or the `--today` date |
| `cases[]` | One row per case, ordered by claim number and case number |
| `cases[].title` | The title of the case's claim. A case has no title of its own. |
| `cases[].checker` | The case's `checked_by` |
| `cases[].person`, `cases[].reason` | Only in a `--strict` run, only for a case that is not yet checked and is named in the accept file |
| `claims[]` | One row per claim, with its verdict |

`report` prints this file as text or markdown. See [CLI](cli.md#report).

## What fails a run

`verify` exits with `1` and prints one `error:` line for each of these:

- A case is refuted.
- A test names a case id that is not in the spec.
- `--target` gives no answer: nothing listens there, or it times out. `verify` prints `no answer from <url>` once.
- A verifier script cannot be read, or names a host that is not the target, or needs `playwright-core` and it is not
  installed. See [Verifier scripts](verifier-scripts.md#what-verify-does-with-each-script).
- With `--strict`: a case is not yet checked and the accept file does not name it.
- With `--strict`: the accept file has a bad row.

It writes the verdict file in every case, also when it fails. Things that do not fail the run are printed as `note:`
lines, such as a stale script or a value that is not set.

## Strict and the accept file

Without `--strict`, a case that is not yet checked does not fail the run. With `--strict`, it does, unless
`spec/verify/accepted.yaml` names it with a person and a reason:

```yaml
cases:
  - id: P1.2
    person: Ada Lovelace
    reason: The guest line waits for the sign-in work.
```

```
$ npx prodstead-spec verify --strict test-results/one.tap
ok
```

The verdict stays `not yet checked`. The verdict file shows who accepted it and why:

```json
{
  "id": "P1.2",
  "claim": "P1",
  "title": "The greeting names the person",
  "checker": "build",
  "verdict": "not yet checked",
  "person": "Ada Lovelace",
  "reason": "The guest line waits for the sign-in work."
}
```

Rules for the accept file:

- It is read only with `--strict`.
- It needs a `cases` list. `init` writes `cases: []`.
- Each row needs `id`, `person` and `reason`. A missing person or reason is an error.
- An `id` that is not in the spec is an error.
- An accepted case that is proven or refuted is shown with its real verdict. The accept row has no effect.

A row with no person and no reason:

```
error: accept file case P1.2 has no person
error: accept file case P1.2 has no reason
error: P1.2 is not yet checked
3 errors
```

Remove a row in the commit that adds the case's test or script.

## How next and status use verdicts

`next` and `status` read `.prodstead/verdicts.json` in the app folder. They trust the file only when its `commit` is the
current `git rev-parse HEAD`.

| Verdict file | What `next` and `status` do | Line they print first |
| --- | --- | --- |
| Missing | Every case is not yet checked | `no verdict file was found` |
| From another commit | Every case is not yet checked | `verdicts are from another commit` |
| No git repo | The file is used as it is | `no git repo, so the verdict file is taken as current` |
| From this commit | The file is used | nothing |

A story is done when its claim has at least one case and every case of that claim is proven in the verdict file of the
current commit. The stories of one claim become done together. No file in the spec stores that a story is done, and a
spec that tries to (a `done`, `implemented` or `status` field) fails `check`.

`next` with milestones, from the notice-board example, before any verify run:

```
$ npx prodstead-spec next
no verdict file was found
next: M1-E1-S1
claim: P1
build:
- A notices table in D1 with id, title, body, ends_on, created_by, created_at.
- POST /notices that saves a notice and refuses one with no ends_on.
- The board at / that lists notices, newest first.
cases:
- P1.1 not yet checked
- P1.2 not yet checked
```

- With `spec/milestones/`, `next` prints the first story, in milestone order, that is not done. When all are done, it
  prints `every story is done`.
- Without `spec/milestones/`, it prints the first claim that is not proven. When all are proven, it prints
  `every claim is proven`.

`status` prints, for each milestone, the stories that are done out of the total, then the claims by verdict:

```
$ npx prodstead-spec status
no verdict file was found
M1: 0 of 4 stories done
M2: 0 of 2 stories done
claims: 0 proven, 0 refuted, 5 not yet checked
```
