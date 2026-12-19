# prodstead-spec

Skills for working with an app in Prodstead's format. Any coding agent (Claude, Grok Build, Codex, Cursor) can follow
them. You do not need Prodstead's code to use them.

- `skills/write-spec/`: how to write and check a spec: the idea with its bets, claims as falsifiable cases,
  milestones, epics, stories and `runtime.yaml`. Start at its `SKILL.md`.
  - `example/notice-board/`: a worked example.
  - `reference/schemas.md`: the file formats.
  - `scripts/check_spec.rb`: the checker. Run `ruby skills/write-spec/scripts/check_spec.rb <app folder>`. It must
    print `ok`.
  - `validators/`: the checks the script runs. This is the only place they are kept. Prodstead runs these same files.
- `skills/import-app/`: how to bring an existing app's code into the layout (`spec/`, `app/`, `runtime.yaml`) on a new
  branch, without rewriting the code.

## Where this project is going

This repo has its own spec, in its own format, in `spec/`. Start at `spec/idea.yaml`, then read the claims in
`spec/features/`.

- The spec says what prodstead-spec must make true: one tool with no Ruby, which is also a library that a platform such as Prodstead imports, a verdict of proven, refuted or not yet
  checked for every case with no Prodstead, a small file for each change, and a format with a version.
- The spec does not say what is built. Today only the skills and the Ruby checker below exist. The commands `init`,
  `verify`, `report` and `change apply` named in the spec are not written yet.
- A spec has two parts. Part one is research, idea and features. Part two is milestones, epics and stories. A spec may
  stop after part one. This repo's own spec has both parts. The delivery order is in `spec/milestones/index.yaml`:
  M1 is the check in TypeScript and verdicts for build cases, M2 is format version 2 and small change files, M3 is
  scripts for verifier cases, M4 is the start command, the agent files and the CI step, and M5 is probe cases.

Check this repo's own spec with `ruby skills/write-spec/scripts/check_spec.rb .`. It prints `ok`, with warnings that
`skills/` is at the top and that `app/` and `runtime.yaml` do not exist yet.

The licence is MIT. See `LICENSE`.
