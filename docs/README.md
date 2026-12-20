# prodstead-spec docs

The [README](../README.md) has the short version. These pages hold the full reference.

| Page | What it covers |
| --- | --- |
| [Getting started](getting-started.md) | A first walk-through in an empty repo: init, check, a claim, tests, verify, next. |
| [Spec format](spec-format.md) | Every file and every field of a spec, and which fields are required. |
| [Verdicts](verdicts.md) | How each case gets a verdict, test names, result files, the verdict file, `--strict`, and how `next` uses verdicts. |
| [Verifier scripts](verifier-scripts.md) | The full reference for `spec/verify/<case id>.yaml`: steps, saved values, assertions, dates, the hash. |
| [Changes](changes.md) | Change folders, `check --change`, `change apply`, the archive and retired ids. |
| [Agents and skills](agents.md) | What `init` writes for each coding agent, and what each skill is for. |
| [CI](ci.md) | The GitHub Action, `init --ci`, and other CI systems. |
| [CLI](cli.md) | Every command, every flag, and the exit codes. |
| [Library](library.md) | Every exported function, with its input and output types. |
| [Migrating](migrating.md) | From OpenSpec, from Spec Kit, and from an app that has no spec yet. |
| [Prodstead add-on](prodstead-addon.md) | `check --addon prodstead`: the folder rules and `runtime.yaml`. |
