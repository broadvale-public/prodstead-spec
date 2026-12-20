# CI

Run `check` and `verify --strict` on every push. Then a stale spec, a refuted case, or a case with no check fails the
build.

## GitHub Actions

### Write the workflow with init --ci

```sh
npx prodstead-spec init --ci
```

```
Edit the test command and the result file path in .github/workflows/prodstead-spec.yml. They are placeholders.
ok /path/to/my-app
```

It writes `.github/workflows/prodstead-spec.yml`:

```yaml
name: prodstead-spec

on:
  push:
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Test
        # placeholder: edit this command. Init does not know the project's test runner.
        run: npm test
      - name: Check and verify
        uses: broadvale-public/prodstead-spec/.github/actions/prodstead-spec@v0.2.0
        with:
          app: .
          # placeholder: edit this path. Init does not know the result file path.
          results: test-results/junit.xml
```

Edit the two placeholders:

1. `run: npm test` must run your tests and write JUnit XML or TAP.
2. `results` must be the path of that file.

`init --ci` works in a repo that already has a spec. It refuses to overwrite an existing workflow file. It cannot be
combined with `--agents` or `--editor`.

### The action

`broadvale-public/prodstead-spec/.github/actions/prodstead-spec@v0.2.0` is a composite action. It needs Node on the
runner. `actions/setup-node` gives it.

| Input | Required | Default | What it is |
| --- | --- | --- | --- |
| `app` | No | `.` | The app folder: the folder that holds `spec/`. Commands run from here. |
| `results` | Yes | | Test result files, separated by spaces. Paths are relative to `app`. |
| `target` | No | `""` | The URL of a running app. Needed for `verifier` cases. |
| `probe` | No | `""` | The probe URL. Recorded only. Probe cases are planned. |

What it runs, from the `app` folder:

1. `prodstead-spec check <app>`
2. `prodstead-spec verify --strict [--target <target>] [--probe <probe>] <results...>`
3. `prodstead-spec report --markdown .prodstead/verdicts.json`, added to the job summary

The job fails when step 1 or step 2 fails. Step 2 runs even when step 1 fails, so you always get the verdict table.

The verdict table in the job summary looks like this:

```
| id | title | checker | verdict |
| --- | --- | --- | --- |
| P1 | The greeting names the person |  | proven |
| P1.1 | The greeting names the person | build | proven |
| P1.2 | The greeting names the person | build | proven |
```

Refuted rows come first, then not yet checked, then proven.

### How the action finds the command

In this order:

1. The `PRODSTEAD_CLI` environment variable: a path to a `cli.js` file. It is run with Node.
2. A built CLI in the same checkout as the action, at `app/dist/src/cli.js`. This is how this repo tests its own action.
3. `npx --yes prodstead-spec@<version>`, where the version is the `PRODSTEAD_SPEC_VERSION` line in the action's
   `action.yml`.

In your repo, step 3 applies. The release tag pins the action and the package together: the `@v0.2.0` action runs
`prodstead-spec@0.2.0`.

### Verifier cases in CI

To give verifier cases a verdict, start your app in an earlier step and pass its URL:

```yaml
      - name: Start the app
        run: npm start &          # your command
      - name: Check and verify
        uses: broadvale-public/prodstead-spec/.github/actions/prodstead-spec@v0.2.0
        with:
          results: test-results/junit.xml
          target: http://localhost:3000
```

Make sure the app is listening before the step runs. If nothing answers at `target`, `verify` prints
`no answer from <url>` and the job fails.

A script reads secrets with `{{env.NAME}}`. Set them as `env:` on the step, from GitHub secrets.

## Other CI systems

Run the same two commands from the app folder. Pin the version:

```sh
npx prodstead-spec@0.2.0 check .
npx prodstead-spec@0.2.0 verify --strict test-results/junit.xml
```

Add `--target <url>` for verifier cases. To get the markdown table for a report page or a comment:

```sh
npx prodstead-spec@0.2.0 report --markdown
```

Both commands exit with `0` when nothing failed and `1` when something did. See [CLI](cli.md#exit-codes).

Notes:

- `verify` reads the spec in the current folder and writes `.prodstead/verdicts.json` there. Run it from the app
  folder.
- The verdict file records `git rev-parse HEAD`. Make sure the CI checkout is a git repo, so the commit id is not empty.
- `check` and `verify` send no data anywhere. `verify` talks only to the `--target` host.
