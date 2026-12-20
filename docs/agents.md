# Agents and skills

prodstead-spec does not call a model. Your own coding agent writes the spec, the tests and the scripts. The tool then
checks the work. To help the agent, `init` writes instruction files, and the package ships skills: plain markdown steps
that any agent can follow.

## What init writes for each agent

`init` always writes `AGENTS.md` and the six skill files in `.prodstead-spec/skills/`. It writes the other files only for the agents you pick.

| `--agents` id | File | Read by |
| --- | --- | --- |
| `agents-md` | `AGENTS.md` | Codex, Amp, Jules, opencode, Zed, Aider and other agents that read `AGENTS.md`. Always written. |
| `claude-code` | `.claude/commands/prodstead-spec.md` | Claude Code, as a slash command |
| `cursor` | `.cursor/rules/prodstead-spec.mdc` | Cursor, as a rule with `alwaysApply: true` |
| `gemini-cli` | `.gemini/commands/prodstead-spec.toml` | Gemini CLI, as a command |
| `github-copilot` | `.github/prompts/prodstead-spec.prompt.md` | GitHub Copilot, as a prompt file |
| `windsurf` | `.windsurf/workflows/prodstead-spec.md` | Windsurf, as a workflow |
| `cline` | `.clinerules/prodstead-spec.md` | Cline |
| `kiro` | `.kiro/steering/prodstead-spec.md` | Kiro, as a steering file |
| `roo-code` | `.roo/commands/prodstead-spec.md` | Roo Code, as a command |
| `opencode` | `.opencode/command/prodstead-spec.md` and `.opencode/commands/prodstead-spec.md` | opencode. Both folder names are written, because opencode reads both. |

How `init` picks:

- `AGENTS.md` is always written.
- With no `--agents`, it writes a file for each agent whose folder already exists in the repo. For example, a repo with
  `.cursor/` gets `.cursor/rules/prodstead-spec.mdc`.
- `--agents claude-code,gemini-cli` adds those agents. Folders that already exist still count.
- `--agents all` writes every file in the table.
- An unknown id is a usage error (exit 2).

A run in a repo that already had `.cursor/`:

```
$ npx prodstead-spec init --agents claude-code,gemini-cli
ok /path/to/agents-demo
```

```
.claude/commands/prodstead-spec.md
.cursor/rules/prodstead-spec.mdc
.gemini/commands/prodstead-spec.toml
.gitignore
.prodstead-spec/skills/build-story/SKILL.md
.prodstead-spec/skills/import-spec/SKILL.md
.prodstead-spec/skills/spec-from-app/SKILL.md
.prodstead-spec/skills/write-script/SKILL.md
.prodstead-spec/skills/write-spec/SKILL.md
.prodstead-spec/skills/write-tests/SKILL.md
.vscode/settings.json
AGENTS.md
spec/features/index.yaml
spec/features/names.yaml
spec/features/sample.yaml
spec/idea.yaml
spec/verify/accepted.yaml
```

In a repo that already has `spec/`, `init --agents <ids>` writes only the agent files and the skill files. It does not touch
`spec/`, `.gitignore` or `.vscode/settings.json`. Plain `init` with no `--agents` still refuses such a repo:

```
$ npx prodstead-spec init
error: spec/ already exists
$ npx prodstead-spec init --agents claude-code
ok /path/to/my-app
```

You can run it again at any time, for example after you update the package.

### The skill files

`init` writes the six core skills as single files:

```
.prodstead-spec/skills/build-story/SKILL.md
.prodstead-spec/skills/import-spec/SKILL.md
.prodstead-spec/skills/spec-from-app/SKILL.md
.prodstead-spec/skills/write-script/SKILL.md
.prodstead-spec/skills/write-spec/SKILL.md
.prodstead-spec/skills/write-tests/SKILL.md
```

- Only the `SKILL.md` files are copied. The worked examples and `reference/schemas.md` stay in this repo. The copies
  link to them by URL on GitHub, such as
  `https://github.com/broadvale-public/prodstead-spec/tree/main/skills/write-spec/example/notice-board`.
- A path from one skill to another points at `.prodstead-spec/skills/...`.
- These files belong to the tool. A second `init` run replaces them, so do not edit them.
- `import-app` is not copied.
- `.gitignore` does not list `.prodstead-spec/`. Commit it, so every agent in the team reads the same steps.
- The Prodstead add-on does not warn about `.prodstead-spec/`.

Older versions of `init` wrote a `skills/` folder at the top of the repo. `init` does not delete it. It prints:

```
$ npx prodstead-spec init --agents claude-code
skills/ at the top can be removed.
ok /path/to/my-app
```

### What the files hold

Each file holds the same text, between two markers:

```
<!-- prodstead-spec:start -->
# prodstead-spec

Commands:
- prodstead-spec check
- prodstead-spec verify
- prodstead-spec tests
- prodstead-spec next
- prodstead-spec status
- prodstead-spec change apply

Work through the stories with .prodstead-spec/skills/build-story/SKILL.md.
...
<!-- prodstead-spec:end -->
```

After the header comes the full text of the six core skills: `write-spec`, `build-story`, `write-tests`,
`write-script`, `spec-from-app` and `import-spec`. `import-app` is not in these files, because it is only for the
Prodstead layout.

- A file such as `AGENTS.md` may hold your own text too. When the file exists, `init` adds the block at the end and
  keeps your text. When the markers are already there, a rerun replaces only the text between them. Text after the
  end marker stays.
- The Cursor, Copilot and Gemini files get the front matter or TOML wrapper those tools need.
- Windsurf limits a workflow to 12000 characters. Its file holds a short list of steps that points at the skill files,
  not their full text.

## The skills

The skills are in [`skills/`](../skills/) in this repo, in `node_modules/prodstead-spec/skills/` when the package is
installed, and in your repo's `.prodstead-spec/skills/` after `init`. Each is one `SKILL.md`. Tell your agent to read
the one you need, for example: "Follow `.prodstead-spec/skills/write-spec/SKILL.md`."

| Skill | Use it when | What the agent does |
| --- | --- | --- |
| [`write-spec`](../skills/write-spec/SKILL.md) | You start a new spec, or change one | Writes the idea, the bets and the claims, and later milestones, epics and stories. Changes a spec with a change folder. Runs `check` until it prints `ok`. Has a worked example, `example/notice-board/`, and a field reference, `reference/schemas.md`. |
| [`build-story`](../skills/build-story/SKILL.md) | The spec is written and you want the agent to build it | Runs `next`, builds that story, runs `tests`, fills the tests, runs the suite and `verify`, then runs `next` again. Stops when every story is done. Never edits a case to make a test pass. |
| [`write-tests`](../skills/write-tests/SKILL.md) | There are pending tests from `tests` | Fills one pending test: sets up `given`, does `do`, and asserts that the `refuted_when` observation is absent. Keeps the case id in the test name. Removes the pending mark. |
| [`write-script`](../skills/write-script/SKILL.md) | A case is `checked_by: verifier` | Opens the running app, writes `spec/verify/<case id>.yaml`, replays it with `verify --target`, and shows the file to a person before it is committed. Reads only `spec/` and the running app. |
| [`spec-from-app`](../skills/spec-from-app/SKILL.md) | An app exists and has no spec | Writes a claim only for behaviour it saw: on a page, in an API response, or in a passing test. Stops after the idea and the features. Has a worked example, `example/existing-app/`. |
| [`import-spec`](../skills/import-spec/SKILL.md) | You have an OpenSpec or a Spec Kit spec | Rewrites each requirement as claims and cases, writes `import-map.yaml`, and runs `check`. Has a worked example for each tool. |
| [`import-app`](../skills/import-app/SKILL.md) | Only when the app will be built by Prodstead | Moves existing code into the Prodstead layout (`spec/`, `app/`, `runtime.yaml`) on a new branch, and writes a short first spec. You do not need it to use prodstead-spec. See [Prodstead add-on](prodstead-addon.md). |

See [Migrating](migrating.md) for `spec-from-app` and `import-spec` in more detail.

## Rules every skill follows

- No model is called by the tool. The agent writes; the tool checks.
- A case is never changed to make a test or a script pass. A wrong case is changed with a change folder.
- The spec stores no build state. No `done` flag anywhere.
- A person reviews a verifier script before it is committed.
