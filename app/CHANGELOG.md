# Changelog

## 0.2.0

- Format version 2. A spec names its version with `format: prodstead-spec/2`. Version 1 specs are still read.
- JSON Schemas for every kind of spec file, and `init --editor` to map them in VS Code.
- Change files that list only the claims a change adds, changes or removes, and `change apply`.
- `verifier` cases: scripts in `spec/verify/` replayed against the running app, over HTTP or in a headless browser.
  Assertions: `contains`, `lacks`, `status`, `json`, `duration`. Values: `{{run_id}}`, `{{today-Nd}}`, saved values
  and environment variables. `check` refuses a script that looks for the words of its own case.
- `init`: a sample spec, `AGENTS.md`, files for the agents you use, editor settings, and with `--ci` a GitHub Actions
  workflow. `init --agents` also adds or updates agent files in a repo that already has a spec. It keeps text you
  added outside its own block.
- Editor settings point at the schemas of the same version on jsDelivr when the package is not installed, so they work
  after `npx`.
- `tests`: a pending test for each `build` case, for vitest, jest, node:test, pytest and go. `verify` reads the
  underscore form of a case id (`test_P1_1`, `TestP1_1`), so pytest and Go tests get a verdict.
- A clean `check` prints one line. Notes are printed with `--verbose`.
- `verify` fails when `--target` gives no answer.
- `next` and `status`: the next story from the verdicts, and the count of done stories.
- The research note is optional.
- `runtime.yaml`, the folder rules and the Prodstead keys of `architecture.yaml` are the Prodstead add-on:
  `check --addon prodstead`.
- `verify` runs with only `--target`, and takes `--today`.
- The GitHub Actions step works in any repo, pinned to a release tag.
- New skills: `build-story`, `write-tests`, `write-script`, `spec-from-app`, `import-spec`. `init` writes the six core
  skills to `.prodstead-spec/skills/`, and the agent files name them.
- The npm page shows the full README.

## 0.1.0

- `check`: the rules of the format, in TypeScript. Milestones, epics and stories are checked only when
  `spec/milestones/` exists.
- `verify`: a verdict for every `build` case from JUnit XML or TAP results, the verdict file, `--strict` and the accept
  file, and a failed run for a test that names a case that is not in the spec.
- `report`: the verdicts as text or markdown.
- The library: `check`, `checkDocument`, `cases`, `verify`, `verdictFile`, `claimVerdict`, `report`, with types.
- The skill files ship in the package.
