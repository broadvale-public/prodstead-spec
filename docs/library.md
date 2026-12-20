# Library

The package is also a library. A program, such as a platform that builds apps, can import the same rules the commands
use. It does not need to parse the command output.

```sh
npm install prodstead-spec
```

```js
import { check, verify, verdictFile, progress } from "prodstead-spec";
```

The package is ESM only (`"type": "module"`), needs Node 22 or later, and ships its TypeScript types. The entry point
is `dist/src/index.js`, with types in `dist/src/index.d.ts`. This page lists every export of that file in version
0.2.0.

General rules:

- Functions return data. They do not print and do not end the process.
- Only `writeTests` and `applyChange` describe files to write. They return the files. They do not write them. Your
  program decides where to put them.
- `check` and `applyChange` use a temporary folder and remove it.
- `verify` makes HTTP requests to the target, and may start a headless browser, when you pass `target`.
- A function throws `SpecToolError` when it cannot start, for example when a folder or a file it needs is missing.

`init`, and the text that `next` and `status` print, are not in the library. `progress` returns the data behind `next`
and `status`.

The package also ships the JSON Schemas in `schemas/` and the skills in `skills/`. Skills are exported as
`prodstead-spec/skills/*`.

## Functions

| Export | Signature |
| --- | --- |
| `check` | `(target: string, options?: { change?: string; addon?: string; scripts?: boolean }) => CheckResult` |
| `checkDocument` | `(kind: "idea" \| "features", text: string) => SpecError[]` |
| `cases` | `(featuresText: string) => SpecCase[]` |
| `caseHash` | `(row: { given: string; do: string; refuted_when: string; checked_by: string }) => string` |
| `caseIdsIn` | `(name: string) => string[]` |
| `readSpec` | `(dir: string) => { cases: SpecCase[]; claims: SpecClaim[] }` |
| `verify` | `(input: VerifyInput) => VerifyResult` |
| `verdictFile` | `(result: VerifyResult) => string` |
| `claimVerdict` | `(verdicts: readonly Verdict[]) => Verdict` |
| `report` | `(file: VerdictFile, form?: "text" \| "markdown") => string` |
| `progress` | `(input: { dir: string; verdictText: string \| null; commit: string \| null }) => ProgressResult` |
| `writeTests` | `(dir: string, runner: string, outDir: string) => WrittenTest[]` |
| `applyChange` | `(target: string, id: string) => ApplyResult` |

Constants and classes:

| Export | Value |
| --- | --- |
| `checkMessages` | A map from message key to message template, such as `caseVague: "{file} {expected} refuted_when uses {words}. ..."` |
| `checkCodes` | A map from message key to error code, such as `caseVague: "vague_word"` |
| `VERDICT_FORMAT` | `"prodstead-verdicts/1"` |
| `SpecToolError` | `class SpecToolError extends Error`, with `name` `"SpecToolError"` |

### check

```ts
function check(target: string, options?: { change?: string; addon?: string; scripts?: boolean }): CheckResult;

type CheckResult = {
  errors: SpecError[];
  warnings: string[];
  notes: string[];
  target: string;            // the app folder, or the spec folder when there is no app folder
};

type SpecError = { file: string; code: string; message: string };
```

The same as `prodstead-spec check`. `change` is a change id. `addon` is `"prodstead"` or left out. `scripts` adds
warnings for stale and unreadable scripts. `notes` always holds the notes; the command prints them only with
`--verbose`. The spec is valid when `errors` is empty.

`code` is a fixed name for the rule, such as `case_missing_field` or `vague_word`. The message may change between
versions. The code does not. `checkCodes` lists every code.

Throws `SpecToolError` when `target` is not a folder.

```js
const { errors } = check("my-app");
for (const e of errors) console.log(e.code, e.message);
```

### checkDocument

```ts
function checkDocument(kind: "idea" | "features", text: string): SpecError[];
```

Checks one `idea.yaml` text or one feature group text, alone, with no other files. It uses the built-in lists for
`checked_by`, vague words and bet sources. It does not check rules that need other files, such as claim id gaps or the
feature groups a bet names.

Real output:

```js
checkDocument("features", `kind: features
group: g
title: G
items:
  - id: P1
    action: add
    title: T
    proposition: X
    reason: Y
    cases:
      - id: P1.1
        given: a
        do: b
        refuted_when: The page is slow
        checked_by: build
`);
```

```js
[
  {
    file: 'g.yaml',
    code: 'vague_word',
    message: 'g.yaml P1.1 refuted_when uses slow. Say what is observed, with a number where one applies.'
  }
]
```

An empty text gives an `empty_file` error. Text that is not YAML gives a `yaml_parse` error.

### cases

```ts
function cases(featuresText: string): SpecCase[];

type SpecCase = {
  id: string;            // "P1.1"
  claim: string;         // "P1"
  title: string;         // the claim's title
  given: string;
  do: string;
  refuted_when: string;
  checked_by: string;
  threshold?: string;
  hash: string;          // caseHash of the four fields
};
```

Reads the cases of one feature group text. It does not validate them. Throws `SpecToolError` when the text is not YAML.

Real output, for the walk-through's `greeting.yaml`:

```js
{
  id: 'P1.1',
  claim: 'P1',
  title: 'The greeting names the person',
  given: 'The name Ada',
  do: 'Call greet("Ada")',
  refuted_when: 'The result does not hold "Ada"',
  checked_by: 'build',
  hash: '10893908d280e018af66e0ef0b0223d12667a7920576939e676f23a3ed3280fa'
}
```

`hash` is not the hash that a verifier script stores. The script hash is a different hash of the same four fields.
The library has no function for it. See [Verifier scripts](verifier-scripts.md#the-hash-and-stale-scripts).

### caseHash

```ts
function caseHash(row: { given: string; do: string; refuted_when: string; checked_by: string }): string;
```

The SHA-256, in hex, of `JSON.stringify({ given, do, refuted_when, checked_by })`. It is the `hash` in `SpecCase`. Use it
to see whether a case's text changed.

### caseIdsIn

```ts
function caseIdsIn(name: string): string[];
```

The case ids in a test name, by the rule `verify` uses. See [Verdicts](verdicts.md#test-names). Real output:

```js
caseIdsIn("P1.1 and P1.2, not xP1.3 or P1.10x")   // [ 'P1.1', 'P1.2', 'P1.10' ]
caseIdsIn("test_P1_1")                            // [ 'P1.1' ]
caseIdsIn("TestP2_10")                            // [ 'P2.10' ]
caseIdsIn("fooP1_1 P1_1extra")                    // []
```

### readSpec

```ts
function readSpec(dir: string): { cases: SpecCase[]; claims: SpecClaim[] };

type SpecClaim = { id: string; title: string };
```

Reads every case and claim of a spec, in index order. `dir` is an app folder or a spec folder. It does not validate.
Throws `SpecToolError` when `features/index.yaml` is missing.

### verify

```ts
function verify(input: VerifyInput): VerifyResult;

type VerifyInput = {
  dir: string;                 // app folder or spec folder
  results: ResultSource[];     // JUnit XML or TAP
  strict?: boolean;
  target?: string;             // URL of the running app, for verifier scripts
  probe?: string;              // recorded only
  today?: string;              // "YYYY-MM-DD"; default: today in UTC
  commit?: string;             // you pass it; verify runs no git command
};

type ResultSource = string | { name: string; text: string };   // a file path, or the text itself

type VerifyResult = {
  verdict: VerdictFile;
  problems: string[];          // the error lines the command prints
  notes: string[];             // the note lines the command prints
  exitStatus: 0 | 1;
};
```

The same rules as `prodstead-spec verify`. It writes no file. When `target` gives no answer, `problems` holds
`no answer from <url>`. When `commit` is empty or left out, `notes` holds
`the commit id is empty`.

Throws `SpecToolError` when `features/index.yaml` is missing, a result file is missing or is not JUnit or TAP, or
`today` is not a valid date.

Real output, with the walk-through spec, one passing TAP test, and `strict: true`:

```js
const v = verify({
  dir: "my-app",
  results: [{ name: "r.tap", text: "TAP version 13\n1..1\nok 1 - P1.1 x\n" }],
  commit: "abc123",
  strict: true,
});
// v.exitStatus === 1
// v.problems  → [ 'P1.2 is not yet checked' ]
// v.notes     → []
```

### verdictFile

```ts
function verdictFile(result: VerifyResult): string;
```

The text of `.prodstead/verdicts.json` for a `verify` result: pretty JSON with a final newline. Write it where you
want. The format is in [Verdicts](verdicts.md#the-verdict-file).

```ts
type VerdictFile = {
  format: string;              // "prodstead-verdicts/1"
  commit: string;
  target: string;
  probe: string;
  today: string;
  cases: CaseVerdict[];
  claims: ClaimVerdictRow[];
};

type CaseVerdict = {
  id: string;
  claim: string;
  title: string;
  checker: string;
  verdict: Verdict;
  person?: string;
  reason?: string;
};

type ClaimVerdictRow = { id: string; title: string; verdict: Verdict };

type Verdict = "proven" | "refuted" | "not yet checked";
```

### claimVerdict

```ts
function claimVerdict(verdicts: readonly Verdict[]): Verdict;
```

A claim's verdict from its cases' verdicts: `refuted` if any is refuted, `proven` if there is at least one and all are
proven, otherwise `not yet checked`.

```js
claimVerdict(["proven", "not yet checked"])   // 'not yet checked'
```

### report

```ts
function report(file: VerdictFile, form?: "text" | "markdown"): string;
```

The text that `prodstead-spec report` prints. `form` defaults to `"text"`. See [CLI](cli.md#report).

### progress

```ts
function progress(input: { dir: string; verdictText: string | null; commit: string | null }): ProgressResult;

type ProgressResult = {
  freshness: "current" | "missing" | "other" | "no-git";
  delivery: boolean;                 // spec/milestones/ exists
  stories: ProgressStory[];          // in milestone order
  nextStory: ProgressStory | null;
  claims: ProgressClaim[];
  nextClaim: ProgressClaim | null;   // the first claim that is not proven
  milestones: ProgressMilestone[];
};

type ProgressStory = { id: string; milestone: string; claim: string; title: string; build: string[]; done: boolean };
type ProgressClaim = { id: string; title: string; verdict: Verdict; cases: ProgressCase[] };
type ProgressCase = { id: string; verdict: Verdict };
type ProgressMilestone = { id: string; done: number; total: number };
```

The data behind `next` and `status`. `verdictText` is the content of the verdict file, or `null` when there is none.
`commit` is the current commit, or `null` when there is no git repo. The verdicts are used only when the file's commit
equals `commit`, or when `commit` is `null`. Otherwise every case counts as not yet checked.

Of these types, only `ProgressResult` is exported by name. In TypeScript, use `Parameters<typeof progress>[0]` for the
input.

Real output, after the `verify` call above:

```js
const p = progress({ dir: "my-app", verdictText: verdictFile(v), commit: "abc123" });
// p.freshness → 'current'
// p.delivery  → false
// p.nextClaim → { id: 'P1', title: 'The greeting names the person', verdict: 'not yet checked',
//                 cases: [ { id: 'P1.1', verdict: 'proven' }, { id: 'P1.2', verdict: 'not yet checked' } ] }
```

### writeTests

```ts
function writeTests(dir: string, runner: string, outDir: string): WrittenTest[];

type WrittenTest = { path: string; text: string };   // path is relative to outDir
```

The files `prodstead-spec tests` would write. `runner` is `vitest`, `jest`, `node`, `pytest` or `go`. It leaves out a
file that already exists in `outDir`, and a case whose id any file under `outDir` already holds. Throws
`SpecToolError` for an unknown runner or a missing `features/index.yaml`.

### applyChange

```ts
function applyChange(target: string, id: string): ApplyResult;

type ApplyResult = {
  files: { path: string; text: string }[];   // paths are relative to the spec folder
  archive: string;                           // the archive version, such as "v001"
  errors: SpecError[];
};
```

The same result as `prodstead-spec change apply`, without writing. When `errors` is empty, write each file under the
spec folder to apply the change. `files` holds the new live files, the archived old files under `archive/<version>/`,
and the updated `changes/<id>/change.yaml`. Errors include the `check --change` errors, a missing `change.yaml`
(`missing_path`), and a change that is already applied (`already_applied`).
