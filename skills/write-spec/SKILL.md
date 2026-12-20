---
name: write-spec
description: Write or change a spec in format prodstead-spec/2 (idea with bets, claims as falsifiable cases, milestones, epics, stories) and check it with the prodstead-spec check command.
---

# Write a Prodstead spec

An app that Prodstead builds and runs starts from a spec in Prodstead's format. The spec says what the app must
make true and how each statement could be proven false, so tests are built from it and the Verifier can check the running
app without reading the code. This file is plain markdown so any coding agent (Claude, Grok Build, Codex, Cursor) can follow
it. If you were pointed here, read this file, then the worked example at https://github.com/broadvale-public/prodstead-spec/tree/main/skills/write-spec/example/notice-board.

## When to use it

- A new app needs its first spec.
- An existing app changes: a new feature, a changed rule, a removed feature.
- An existing app is brought into Prodstead and needs its spec written from what it does today.

To bring an existing app's code into the layout first, use the `import-app` skill beside this one.

Prodstead's own spec uses the same format and the same check command. Prodstead's repo adds its own change prompts and its
own change script on top, because it also keeps an archive and guides. To change Prodstead's own spec, follow the
prompts in that repo.

## Rules that are never broken

1. Discuss first. While an idea is still under discussion with the owner, write nothing. Ask the open questions, get a yes,
   then write the files.
2. Every claim is falsifiable. A claim with no case, or a case nothing could refute, is not written.
3. No build state in the spec. Never add `done`, `implemented` or `status` to a claim, milestone, epic or story.
4. Only true things. When the format needs a number nobody gave, such as a bet's kill number or review date, pick a
   sensible default, write it, and list it in `unknowns`. Do not ask the owner about these numbers. Ask the owner only
   about product decisions: who the app is for, what it does, what is kept or removed, the price.
5. Keep pricing and selling out of the design. Write the idea, the claims, the milestones and the design from the
   problem, the people who use the app, and what it must do. Do not use a price, a pilot's terms, or the order of
   selling as an input. Such notes go in `business/`, never in `spec/`, and they do not change a claim, a constraint or
   a milestone. The owner decides the price apart from the design.
6. Run the `prodstead-spec` check command before you say the spec is done. It must print `ok`.

## Where the files go

The spec is the `spec/` folder. The code may be anywhere. The top of the repo may hold any names. A check with no
add-on applies no folder rule.

A folder with `spec/` at its top is an app folder. The app folder is the top of its own repo, or it is a folder inside
a larger repo that holds several apps (a monorepo). Both are allowed. A folder that only groups apps, such as a
vertical folder or a product folder, is a plain folder or the top of a monorepo.

```
<app folder>/              its own repo, or a folder inside a larger repo
  spec/                  the package. The Verifier reads only this.
    idea.yaml            problem, people, outcome, constraints, non-goals, bets, unknowns. format: prodstead-spec/2
    research/note.md     optional. What you opened before the idea. Write it when a source should be kept.
    features/
      index.yaml         the list of feature group files and their claim counts
      names.yaml         nouns the claims point at
      plan.yaml          optional pointer to ../milestones/index.yaml
      <group>.yaml       one area of claims (P1, P2, ...)
    milestones/
      index.yaml         delivery order
      M1/milestone.yaml  which claims M1 delivers, and its epics
      M1/epics/E1.yaml   a goal and its stories
      M1/stories/M1-E1-S1.yaml   what to build and how, for one claim
    design/              written later, at the design stages
      design.yaml        screens, states, errors, contract
      architecture.yaml  components, data, network, secrets, cloud, the numbers the four checks use
      ui.yaml            colour tokens, components, text contrast
    changes/<id>/        one change in progress (see "Changing a spec")
    archive/             earlier versions of files a change replaced
```

A `design/` folder beside `spec/` is an extra name at the top. With the add-on prodstead, check prints a warning about that name. An app's design is in `spec/design/`. Pricing, pitch and sales go in
`business/`, and scratch files go in `.work/`. Those names are not required.

## Scratch files

- Put temporary scripts, notes, logs and other working files in the app's `.work/<task-name>/`. The app's `.gitignore`
  lists `.work/`. A build and the Verifier never read it.
- Never make a scratch, helper or one-off folder anywhere else: not beside the app folder, and not in a parent folder.
- Keep no backup copies of a file, such as `CLAUDE.md.before-change`. Git keeps the history.
- Anything worth keeping moves into the spec or the code and is committed.

## The order of work

A spec has the idea and the features. Those are required. The research note is optional. Milestones, epics and stories
are the delivery part, and you may stop before them. Write the delivery part when the owner wants a delivery plan. The
check command checks that part only when `spec/milestones/` exists. `features/plan.yaml` is optional.

Write the stages in this order. Each one reads the one before it.

1. **Research** (`research/note.md`), optional. Write it when you opened a page, a file, or another product and a claim
   should rest on that. Skip it when the claims come from the owner and from the app itself. When you write it, record
   only what you opened, with a URL or file path. These headings, exactly: `## Question`, `## Sources`,
   `## What a person must do there`, `## Already true there`, `## Do not copy`, `## Differences that can become claims`.
   No claim ids here. Check says research was not checked when this file is absent. When the file exists, check uses these rules.
2. **Idea** (`idea.yaml`). `kind: idea`, `format: prodstead-spec/2`, and non-empty `problem`, `who` (each person has `id`, `who`, `needs`), `outcome`,
   `how_a_claim_is_written`, `constraints`, `non_goals`, `bets`, `unknowns` (each has `id`, `question`), `next`.
   No claims in the idea.
3. **Features** (`features/`). The claims. See "Writing a claim".
4. **Milestones**, then **epics**, then **stories** (`milestones/`). See "Delivering claims".
5. **Runtime** (`runtime.yaml`). Only when Prodstead will build the app. Check it with `--addon prodstead`. A check with no add-on does not read this file.
6. **Design, architecture, ui** (`spec/design/`). When development of a milestone is near. The required keys are in
   `reference/schemas.md`.

## Writing a bet

A bet is what we expect people to do with the app, and the number that would make us stop. It is not a claim: no test of the
software can settle it. Bets live in `idea.yaml` under `bets`, numbered B1, B2, ... with no gaps.

```yaml
bets:
  - id: B1
    bet: Members open the board on their own, without being sent the link each time.
    features: [notices]            # feature group ids from features/index.yaml
    metric: Share of active members who opened the board at least once in the last 14 days.
    source: analytics              # records, telemetry, analytics or audit
    kill_if: Under 40 percent of members open the board in any 14 days after the first 30 days of use.
    review_by: "2027-06-30"        # quoted date
```

`kill_if` must hold a number. While a bet is missed, no change that touches its feature groups can be approved, except a
change marked as a security fix.

## Writing a claim

A claim is a proposition, the reason it is the claim, and one or more cases. Claims are numbered P1, P2, ... across the whole
app, with no gaps and no reuse.

```yaml
  - id: P2
    action: add                    # add, change or remove
    title: An ended notice leaves the board
    proposition: A notice whose end date has passed is not shown on the board to anyone, and stays in the app's data for the audit.
    reason: The board must only show what is still true.
    cases:
      - id: P2.1
        given: A notice whose end date was yesterday
        do: A member opens /
        refuted_when: The board shows the notice
        checked_by: verifier
      - id: P2.2
        given: A notice whose end date was yesterday
        do: Read the notices table of the UAT database through the evidence probe
        refuted_when: The row for that notice is missing
        checked_by: probe
```

A case is one test. Write it so a person or a machine can build the test with nothing else to read.

- `id` is the claim id, a dot, and the case number from 1 (P2.1, P2.2).
- `given` is the whole setup. Say which user and which data. Never "that user" or "those values".
- `do` is one action.
- `refuted_when` is the one observation that proves the claim false. If it has an "or", write two cases.
  It must not restate the title.
- `threshold` (optional) repeats the number, such as `p95 at most 500 ms over 300 requests`. It must hold a digit.
- `checked_by` is one of:
  - `verifier`: seen through the UAT URL or the API.
  - `probe`: a stored fact the Verifier reads through the read-only evidence probe (audit rows, app data, telemetry,
    outbound calls, Prodstead records, git refs).
  - `build`: about the code, the repo or the image. A build test names the case id.
- No other fields on a case.

Words that nothing can refute are refused in `refuted_when`: fast, slow, quick, easy, simple, clear, proper, correct,
reasonable, appropriate, good, bad, nice, intuitive, seamless, robust, efficient, smooth, soon, user-friendly (and their
-er/-ly forms). Give the number instead. The tool has this list. A spec may add a word. It cannot remove one.

Also:

- Do not write "shall".
- A table of nouns (roles, routes, plans, providers) goes in `names.yaml`; the claim points at it by name.
- A look rule is a claim only when what proves it false is something a person sees on a named screen, or a number a script
  measures.
- Do not add a claim the idea's constraints or non-goals forbid. A difference the research marked as already true is not a
  claim.

Each feature group file has `kind: features`, `group`, `title` and `items`. Do not add `render`, `stores_done` or `show`.
`features/index.yaml` lists each file with its `id`, `title` and `items` (the exact claim count). `features/names.yaml`
holds the nouns the claims point at. Do not copy `names.cases` or `names.bets` from the example. The tool already has those lists.

## Delivering claims

- Every claim is in a milestone. A claim with no `part` is delivered whole by exactly one milestone. A claim split across
  milestones appears in at least two, each listing with a `part` that says which slice.
- A milestone lists `delivers` and `epics`. An epic has a `goal` and a list of story files; it holds no build steps.
- Every claim a milestone delivers has at least one story. A story has `title`, `claim`, `build` (things that will exist),
  `how` (steps), optional `out_of_scope`, and one `refuted_if` sentence. A story for a split claim repeats the `part`.
- Ids: milestone `M1`; epic `M1-E1` in file `M1/epics/E1.yaml`; story `M1-E1-S1` in file `M1/stories/M1-E1-S1.yaml`,
  pointed to from the epic as `../stories/M1-E1-S1.yaml`.
- The index order is the delivery order.

## runtime.yaml (prodstead add-on)

The core format has no `runtime.yaml`. Write this file only when Prodstead builds the app. Check it with:

```sh
prodstead-spec check <app folder> --addon prodstead
```

That check also applies the folder rules. It warns when `app/` is missing. It warns when a name at the top is not
`spec/`, `app/`, `runtime.yaml`, `business/`, `.work/`, `README.md`, `CLAUDE.md`, `AGENTS.md`, `.gitignore`, or
`LICENSE`. A name that starts with `.` is allowed. `LICENSE` is allowed when the app folder is a git repo.

```yaml
format: prodstead-app/1
app: { id: notice-board, name: Notice Board, owner: <owner> }
cloud: cloudflare                  # or aws, or a mapping: { provider, account, region, dns }
                                   # More than one cloud: use `clouds:` (a list of those) instead of `cloud:`.
                                   # Then every unit and data row has `cloud: <provider>`.
units:                             # service, worker, static, job. Cloudflare allows worker, static, job.
                                   # aws allows service. A service is a long-running process on a port.
                                   # It has `dockerfile:`, or `start_command:` when the app has no Dockerfile.
                                   # A service also says where it runs: on aws, `runs_on: fargate` or `runs_on: ec2`.
                                   # The owner of the app picks this. Ask them. Never pick it yourself.
                                   # path is app/ for a unit that is the whole app, or a folder under it.
  - { id: web, kind: worker, path: app/web, wrangler: app/web/wrangler.jsonc, deploy_order: 1 }
data:                              # postgres, s3, d1, r2, kv. Cloudflare allows d1, r2, kv. aws allows postgres, s3.
  - { id: DB, kind: d1, migrations: app/web/migrations }
secrets: []                        # NAMES only, never values. Values are entered in cockpit.
                                   # No check targets here (latency or cost budgets). Those live in spec/design/.
commands: { build_command: ..., test_command: ... }
```

The app never holds a model key or payment provider key; AI and billing go through the Harness. Access rules (roles,
routes) are kept on the app's settings page in Prodstead, not in the spec; a route with no rule is refused.

## Changing a spec

Never edit the live files for a change. Make `spec/changes/<id>/` with:

- `change.yaml`: `id`, `sentence` (the owner's ask in one sentence), `asked_by`, `asked_on`, `decisions` (what the owner
  decided), `status: draft`.
- `claims.yaml`: one row per claim this change adds, changes or removes. A row has `id`, `action` (`add`, `change` or
  `remove`), `group`, and for `add` and `change` the whole claim under `claim`. A claim the change does not list stays
  as it is. This is the only file beside `change.yaml` when the change is claims alone.
- A whole file at the live path when the change also edits the idea, the names or the delivery part
  (`changes/<id>/idea.yaml`, `changes/<id>/milestones/M3/...`).
- New claim ids continue after the highest id ever used, live or retired. Never renumber or reuse an id.
- `action: remove` takes the claim out. Apply records the id under `retired` in `features/index.yaml`. Check allows that gap. Check refuses a claim that uses a retired id, and a gap that is not retired. When the spec has milestones, the change must also update the milestone that delivered the claim, or apply writes nothing.

Check the live spec with the change laid over it, then apply it:

```sh
prodstead-spec check <app folder> --change <id>
prodstead-spec change apply <id> <app folder>
```

Apply runs that check. When check fails it writes nothing. When check passes it writes the claims into the live group
files, copies the text it replaced to `spec/archive/<version>/` (versions are v001, v002, ...) at the same path, and
sets `status: applied` and `archive: <version>` in `change.yaml`.

## Check it

The command is `prodstead-spec check`. This repo ships that package in `app/`. From this repo's top, after `npm ci` and `npm run build` in `app/`:

```sh
node <this repo>/app/dist/src/cli.js check <app folder>
```

When the package is on the path, the same command is `prodstead-spec check <app folder>`.

It copies the spec to a temp folder (never edits it), runs the research note when `spec/research/note.md` exists, runs idea and features, runs milestones, epics and stories
when `spec/milestones/` exists, and runs design, architecture and ui when those files exist. When the research note is absent it says research was not checked. A check with no add-on applies no folder rule and does not read `runtime.yaml`. With `--addon prodstead` it reads `runtime.yaml` and applies the Prodstead folder rules. A spec states `format: prodstead-spec/2` in `idea.yaml`. A spec with no format key is read as the older format. A version the tool does not know is refused.
It prints `ok` and exits 0, or prints one `error:` line per problem and exits 1. Fix every error; warnings are advice.

## Before you say it is done

- The check command prints `ok`.
- Every case can be turned into a test without asking anyone a question.
- Numbers you invented (bet kill numbers, thresholds) are listed in `unknowns` for the owner to confirm.
- Nothing in the spec stores whether work is done.
- The work is committed the way the app's own `CLAUDE.md` or `AGENTS.md` says (which branch, and with or without a pull
  request).

## Files here

- `SKILL.md`: this file.
- The worked example: https://github.com/broadvale-public/prodstead-spec/tree/main/skills/write-spec/example/notice-board. A small made-up app with a complete spec up to stories, and its runtime.yaml. It passes the check.
- `reference/schemas.md`: every file's fields in one place, including design, architecture and ui.
- The check command is the `prodstead-spec` package in this repo's `app/` folder.
