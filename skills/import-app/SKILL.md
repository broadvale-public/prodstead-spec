---
name: import-app
description: Bring an existing app's code into the Prodstead layout (spec/, app/, runtime.yaml) on a new branch, without rewriting the code, and write a short first spec of what the app does today.
---

# Import an existing app into the Prodstead layout

Use this when an app already has code and must be put into the Prodstead layout: `spec/`, `app/` and `runtime.yaml` at the
top of the app folder. You move the code, you do not rewrite it. You also write a short first spec that describes the app
**as it is today**. This file is plain markdown so any coding agent (Claude, Grok Build, Codex, Cursor) can follow it.

This skill needs no running Prodstead. To send the result to a Prodstead server, follow the page that server gives you;
it uses these same steps. To write claims from what the running app does today, use the `spec-from-app` skill. This
skill only moves the code into the layout. To write the full spec later (claims with cases, milestones, stories), use
the `write-spec` skill beside this one.

## Rules

1. **Never commit or print a secret value.** No API key, password, token, private key, `.env`, `.dev.vars`, or `*.pem`
   file goes into a commit or into anything you print. Write the secret's **name** only, such as `ANTHROPIC_API_KEY`.
2. **Do not deploy, migrate a live database, or change a live service.** Read-only commands are fine.
3. **Ask the user at most 3 short questions**, and only what you cannot find in the code. Good questions:
   "Which domain should it run on?", "Which cloud account?". Do not ask what you can read.
4. **Move the code, do not rewrite it.** Use `git mv` so every file keeps its history. Change a file's
   content only if a path inside it must change after the move, and say so in the intake report.
5. **Work only on the `prodstead-intake` branch.** Never commit to the user's main branch, and never merge the branch
   yourself. The user decides when it goes to their main branch.
6. If something is unclear, write it under "Open questions" in the intake report. Do not invent an answer.

## Steps

### A. Look at the code

Find:

- **Units**: every part that is deployed on its own, such as a web front end, an API, a worker, or a scheduled
  job. For each one, find its entry file, build command, config file, domains, and how it runs today.
- **Data**: every database, file store, or bucket, and how its schema is migrated.
- **Secrets**: every secret the code reads (for example `env.X`, `process.env.X`, `os.environ["X"]`). Names only.
- **Outside services** it calls, such as a model API, payments, or email.
- **Tests**: the commands that test it today.
- **The git repo**: the remote URL (`git remote get-url origin`), and the app folder inside the repo.

### B. Move the app into the layout

Start the branch first. Everything below happens on it.

```sh
git switch -c prodstead-intake          # or git switch prodstead-intake if it exists
```

The app folder is the folder that holds the app. It is the repo's top when the repo holds one app. It is a folder inside
the repo, for example `surya/`, when the repo holds several apps. Both are allowed.
When you finish, the app folder's top holds only these:

- `spec/`: what the app is and does.
- `app/`: all of the code, its tests, its config files, and its Dockerfiles or wrangler files.
- `runtime.yaml`: how the app builds and runs.
- Optional: `README.md`, `CLAUDE.md`, `AGENTS.md`, `.gitignore`, `business/` (pricing, pitch, sales), `.work/` (scratch,
  listed in `.gitignore`).
- At the repo's top only: the repo's own files, which are `.github/`, `.gitattributes` and `LICENSE`.

A `design/` folder beside `spec/` is an extra name at the top. With the add-on prodstead, check prints a warning about that name. Design goes in `spec/design/`.

Move every other file and folder at the app folder's top into `app/` with `git mv`:

```sh
mkdir -p app
git mv src package.json package-lock.json wrangler.jsonc app/     # every code entry at the top
```

Then fix any path that pointed across the move, such as a script in a CI file. Say what you changed.

### C. Write runtime.yaml and the first spec

`runtime.yaml`, at the app folder's top. Every path in it starts with `app/`:

```yaml
format: prodstead-app/1
app:
  name: My App                  # the name people know
  id: my-app                    # lowercase letters, digits, dashes
  repo: https://github.com/owner/repo.git
  owner: Name of the person who answers questions
cloud:
  provider: cloudflare          # cloudflare or aws
  account: the account id       # an id, not a secret
  region: auto                  # or a region name
  dns: cloudflare               # who runs DNS for the domains
units:
  - id: api
    kind: worker                # one of: service, worker, static, job
    path: app/server
    wrangler: app/server/wrangler.jsonc     # a worker, static, or job unit
    domains: [api.example.com]
    health_path: /health        # returns 200 when it works, or leave it out and add a smoke check
    deploy_order: 1
  - id: web
    kind: static
    path: app/web
    wrangler: app/web/wrangler.jsonc
    domains: [example.com]
    health_path: /
    deploy_order: 2
data:
  - { id: MAIN_DB, kind: d1, migrations: app/server/migrations }   # kind: postgres, s3, d1, r2, kv
migrations:
  how: the command that applies migrations
  add_only: true                # true if migrations never drop, rename, or change a column type
secrets:                        # names only, upper case
  - ANTHROPIC_API_KEY
commands:
  build_command: cd web && npm ci && npm run build   # runs inside app/
  test_command: cd web && npm test
```

A long-running server is a `service` unit. In place of `wrangler` it has `dockerfile: app/<path>/Dockerfile`, or `start_command: <command>` when the app has no Dockerfile, or both. It also says where it runs: on aws write `runs_on: fargate` or `runs_on: ec2`. Ask the owner which one. Do not pick it yourself. `runtime.yaml` holds no
secret value and no check target such as a latency or cost budget.

`spec/idea.yaml`, `spec/features/index.yaml`, `spec/design/design.yaml`, `spec/design/architecture.yaml`:
short YAML mappings that describe the app **as it is today**: what it is for and who uses it, what it does as
a checklist, the screens or commands a user sees, and the parts and how they talk. Mark anything you inferred
with `guess: true`.

`spec/research/tests.yaml`:

```yaml
units:
  web: { install: cd web && npm ci, test: cd web && npm test }
  api: { install: cd server && npm ci, test: cd server && npm test }
smoke:                          # checks against a running URL
  - { unit: web, get: /, expect: 200 }
```

`spec/research/intake-report.md` with these sections: What it is. What I found. What I moved. What I
changed in the code. Guesses. Risks. Open questions. Checks run.

### D. Run the app's tests

Run the test commands from `spec/research/tests.yaml` that work offline, from inside `app/`. Write the
results under "Checks run". A failing test is not a blocker. Report it.

### E. Commit

```sh
git add -A <app folder>
git commit -m "Prodstead layout: spec/, app/, runtime.yaml"
```

### F. Tell the user

Tell the user, in plain words:

- what you found,
- what you moved into `app/`, and what you changed in their code, if anything,
- the open questions from the intake report,
- that the work is on the `prodstead-intake` branch and their main branch is not changed.
