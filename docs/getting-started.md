# Getting started

This page takes you from an empty folder to a claim whose cases are proven by your tests. It takes about ten minutes.

You need Node 22 or later and git.

Every command and every output on this page is real. It was run with version 0.2.0. Long folder paths in the output
are shortened to `/path/to/my-app`.

The tests on this page use `node:test`, because it needs no install. Any test runner that writes JUnit XML or TAP works
the same way.

## 1. Make a repo and run init

```sh
mkdir my-app && cd my-app && git init
npx prodstead-spec init
```

```
ok /path/to/my-app
```

`init` wrote these files:

```
.gitignore                 holds .prodstead/, where verify writes the verdict file
.vscode/settings.json      maps each spec file to its JSON Schema
AGENTS.md                  instructions and skills for coding agents
.prodstead-spec/skills/    the six core skills, one SKILL.md each
spec/idea.yaml             the problem, the people, the bets
spec/features/index.yaml   the list of claim files
spec/features/names.yaml   the nouns the claims point at
spec/features/sample.yaml  one sample claim
spec/verify/accepted.yaml  cases you accept as not checked, for --strict
```

`init` refuses a folder that already has `spec/`, unless you only ask for agent files with `--agents`. See
[Agents and skills](agents.md) for `--agents`, and [CI](ci.md) for `--ci`.

## 2. Check the sample spec

```sh
npx prodstead-spec check .
```

```
ok /path/to/my-app
```

A clean check prints one line. `--verbose` also prints notes that say what was counted and which optional parts are
not there yet:

```
$ npx prodstead-spec check . --verbose
note: spec/research/note.md is not written, so research was not checked
note: stopped after features: spec/milestones/ is not written, so milestones, epics and stories were not checked
note: 1 claims, 1 cases, 0 milestones, 0 epics, 0 stories
note: skipped design: spec/design/design.yaml is not written yet
note: skipped architecture: spec/design/architecture.yaml is not written yet
note: skipped ui: spec/design/ui.yaml is not written yet
ok /path/to/my-app
```

Only `error:` lines fail the check.

## 3. Write a real claim

Replace the sample. Delete `spec/features/sample.yaml` and write `spec/features/greeting.yaml`:

```yaml
kind: features
group: greeting
title: Greeting
items:
  - id: P1
    action: add
    title: The greeting names the person
    proposition: greet() returns a line that holds the name it was given, and a line for a guest when the name is empty.
    reason: A person must see that the app knows who they are.
    cases:
      - id: P1.1
        given: The name Ada
        do: Call greet("Ada")
        refuted_when: The result is not clear
        checked_by: build
      - id: P1.2
        given: An empty name
        do: Call greet("")
        refuted_when: The result is not "Hello, guest"
        checked_by: build
```

Point the index at the new file. `items` is the number of claims in the file:

```yaml
kind: features
order:
  - file: greeting.yaml
    id: greeting
    title: Greeting
    items: 1
```

In `spec/idea.yaml`, the bet lists the feature groups it covers. Change `features: [my-app]` to `features: [greeting]`.

Run the check:

```
$ npx prodstead-spec check .
error: greeting.yaml P1.1 refuted_when uses clear. Say what is observed, with a number where one applies.
1 errors
```

"Clear" is a vague word. Nothing can prove "not clear" true or false. Say what you would see instead:

```yaml
        refuted_when: The result does not hold "Ada"
```

```
$ npx prodstead-spec check .
ok /path/to/my-app
```

The full list of vague words is in [Spec format](spec-format.md#the-vague-word-rule).

## 4. Write the pending tests

```sh
npx prodstead-spec tests --runner node --out test
```

```
test/greeting.test.mjs
ok /path/to/my-app
```

The file holds one pending test for each `build` case. The test name starts with the case id:

```js
import test from "node:test";

test("P1.1 Call greet('Ada')", { todo: true }, () => {
  // given: The name Ada
  // do: Call greet("Ada")
  // refuted_when: The result does not hold "Ada"
});

test("P1.2 Call greet('')", { todo: true }, () => {
  // given: An empty name
  // do: Call greet("")
  // refuted_when: The result is not "Hello, guest"
});
```

`tests` never changes a file that exists. Run it again and it writes nothing new. Other runners: `vitest`, `jest`,
`pytest`, `go`. See [CLI](cli.md#tests).

## 5. Run the pending tests and verify

Commit first. The verdict file records the commit it was made for.

```sh
git add -A && git commit -m "spec"
mkdir -p test-results
node --test --test-reporter=junit --test-reporter-destination=test-results/junit.xml "test/*.test.mjs"
npx prodstead-spec verify --strict test-results/junit.xml
```

```
error: P1.1 is not yet checked
error: P1.2 is not yet checked
2 errors
```

A pending test is skipped, and a skipped test gives no verdict. So both cases are *not yet checked*. With `--strict`,
that fails the run. Without `--strict`, verify prints `ok` and only a refuted case fails.

## 6. Fill the tests and write the code

Fill each test so that it fails when the `refuted_when` observation is seen. This is `test/greeting.test.mjs`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { greet } from "../src/greet.mjs";

test("P1.1 Call greet('Ada')", () => {
  assert.match(greet("Ada"), /Ada/);
});

test("P1.2 Call greet('')", () => {
  assert.equal(greet(""), "Hello, guest");
});
```

Write `src/greet.mjs` with a bug, to see a refuted case:

```js
export function greet(name) {
  return `Hello, ${name}`;
}
```

Commit, run the tests, and verify:

```
$ npx prodstead-spec verify test-results/junit.xml
error: P1.2 is refuted
1 errors
```

`report` prints the verdict file. Refuted rows come first:

```
$ npx prodstead-spec report
P1	The greeting names the person		refuted
P1.2	The greeting names the person	build	refuted
P1.1	The greeting names the person	build	proven
```

## 7. Fix the code and verify again

```js
export function greet(name) {
  return name === "" ? "Hello, guest" : `Hello, ${name}`;
}
```

Commit, run the tests, and verify:

```
$ npx prodstead-spec verify --strict test-results/junit.xml
ok
```

```
$ npx prodstead-spec report --markdown
| id | title | checker | verdict |
| --- | --- | --- | --- |
| P1 | The greeting names the person |  | proven |
| P1.1 | The greeting names the person | build | proven |
| P1.2 | The greeting names the person | build | proven |
```

## 8. Ask what is next

```
$ npx prodstead-spec next
every claim is proven

$ npx prodstead-spec status
claims: 1 proven, 0 refuted, 0 not yet checked
```

This spec has no `spec/milestones/`, so `next` works claim by claim. With milestones, it names the next story. See
[Verdicts](verdicts.md#how-next-and-status-use-verdicts).

Verdicts belong to one commit. After a new commit, the old verdict file is stale, and `next` treats every case as not
yet checked until you verify again:

```
$ git commit --allow-empty -m "next change"
$ npx prodstead-spec next
verdicts are from another commit
next: P1
cases:
- P1.1 not yet checked
- P1.2 not yet checked
```

## The loop from here

1. Write or change a claim. For a spec that is already in use, write a change file. See [Changes](changes.md).
2. Run `check`.
3. Run `tests` to get a pending test for each new `build` case. Fill it.
4. For a case you can only see in the running app, use `checked_by: verifier` and write a script. See
   [Verifier scripts](verifier-scripts.md).
5. Run your tests with JUnit or TAP output, then `verify`.
6. Run `next`.

To run the same steps on every push, see [CI](ci.md).
