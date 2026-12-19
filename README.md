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

The licence is MIT. See `LICENSE`.
