# Migrating

There are three ways in, and each has a skill for your coding agent and a worked example in this repo:

| You have | Skill | Worked example |
| --- | --- | --- |
| An OpenSpec spec | [`import-spec`](../skills/import-spec/SKILL.md) | [`skills/import-spec/example/openspec/`](../skills/import-spec/example/openspec/) |
| A Spec Kit spec | [`import-spec`](../skills/import-spec/SKILL.md) | [`skills/import-spec/example/spec-kit/`](../skills/import-spec/example/spec-kit/) |
| An app with no spec | [`spec-from-app`](../skills/spec-from-app/SKILL.md) | [`skills/spec-from-app/example/existing-app/`](../skills/spec-from-app/example/existing-app/) |

The tool does not convert anything itself. Your agent follows the skill and writes the spec. `check` then catches what
the agent got wrong. Each example passes `check`. Run from a clone of this repo (the paths are shortened):

```
$ npx prodstead-spec check skills/import-spec/example/openspec
ok skills/import-spec/example/openspec
$ npx prodstead-spec check skills/import-spec/example/spec-kit
ok skills/import-spec/example/spec-kit
$ npx prodstead-spec check skills/spec-from-app/example/existing-app
ok skills/spec-from-app/example/existing-app
```

## Why a requirement must be rewritten

OpenSpec, Spec Kit and prodstead-spec state a requirement differently:

- An OpenSpec or Spec Kit scenario says what **should** happen: "WHEN a member adds oats THEN the list shows oats".
- A prodstead-spec case says what you would **see if the claim were false**: `refuted_when: The list does not show oats`.

So a scenario cannot be copied. Each one is turned around. Vague words such as "soon" or "quickly" must become numbers,
because `check` refuses them in `refuted_when`.

## From OpenSpec

Tell your agent: "Follow `.prodstead-spec/skills/import-spec/SKILL.md` for the OpenSpec spec in `openspec/`."

What the skill reads:

- Each `openspec/specs/<capability>/spec.md`, and the files under `openspec/changes/`.
- A requirement is each heading that starts with `### Requirement:`.

What it writes:

- `spec/idea.yaml` with `format: prodstead-spec/2`, `spec/features/index.yaml`, `spec/features/names.yaml`, and one
  feature group file.
- `import-map.yaml` beside the spec. One row per source requirement, with the claim ids made from it.

From the OpenSpec example, `import-map.yaml`:

```yaml
rows:
  - source: openspec/specs/shelf/spec.md
    requirement: "### Requirement: Show books that are in"
    claims: [P1]
  - source: openspec/specs/shelf/spec.md
    requirement: "### Requirement: Borrow a book"
    claims: [P2, P3]
  - source: openspec/specs/shelf/spec.md
    requirement: "### Requirement: Mark a loan late"
    claims: [P4]
  - source: openspec/changes/renew-loan/specs/shelf/spec.md
    requirement: "### Requirement: Renew a loan"
    claims: [P5]
```

One requirement may become more than one claim. "Borrow a book" says two things: the book leaves the shelf, and the loan
names the member. It became `P2` ("A borrowed book leaves the shelf") and `P3` ("A loan names the member").
The pending change `renew-loan` became the claim `P5`.

## From Spec Kit

Tell your agent: "Follow `.prodstead-spec/skills/import-spec/SKILL.md` for the Spec Kit spec in `specs/`."

What the skill reads:

- Each `specs/<feature>/spec.md`.
- A requirement is each functional requirement line with an id such as `FR-001`.

In the Spec Kit example, `specs/001-pantry-list/spec.md` has this scenario:

```
1. **Given** the list has no oats, **When** member Ada adds oats, **Then** the list shows oats
```

The skill turned it into this case, in `spec/features/pantry.yaml`:

```yaml
  - id: P1
    action: add
    title: The list shows an added item
    proposition: An item a member adds is shown on the list.
    reason: The household needs to see what to buy.
    cases:
      - id: P1.1
        given: The list has no oats
        do: Member Ada adds oats
        refuted_when: The list does not show oats
        checked_by: build
```

`import-map.yaml` keeps the whole requirement line:

```yaml
rows:
  - source: specs/001-pantry-list/spec.md
    requirement: "- **FR-001**: System MUST show an item on the list after a member adds it"
    claims: [P1]
```

`FR-003` says "the same item again soon". "Soon" is a vague word. The claim made from it says "within 1 day", and
`idea.yaml` asks a person to confirm the number:

```yaml
unknowns:
  - id: duplicate-window
    question: The source said soon. This spec uses 1 day and 2 rows. Are those the right numbers?
```

## From an app with no spec

Tell your agent: "Follow `.prodstead-spec/skills/spec-from-app/SKILL.md`."

The skill writes claims for what the app does today, not for what it should do:

1. The agent reads the app: opens its pages, calls its API, reads its tests.
2. It writes a claim only for behaviour it saw. A guess goes under `unknowns` in `idea.yaml`.
3. A case that a passing test already proves gets `checked_by: build`. The test name keeps the case id.
4. A case seen in the running app, with no test yet, gets `checked_by: verifier` and a script in `spec/verify/`.
5. It stops after the research note, the idea and the features. No milestones unless you ask.

The `existing-app` example is a tiny "lamp" server. Its spec has three claims. Two are proven by scripts against the
running app, and one by an existing test. A real run:

```
$ node app/server.mjs        # prints the port
$ npx prodstead-spec verify --strict --target http://127.0.0.1:<port> app/test-results/junit.xml
ok
$ npx prodstead-spec report
P1	The lamp page starts on		proven
P1.1	The lamp page starts on	verifier	proven
P2	Posting off is shown on the next open		proven
P2.1	Posting off is shown on the next open	verifier	proven
P3	The label for on is lamp: on		proven
P3.1	The label for on is lamp: on	build	proven
```

The existing test names its case: `P3.1 the label says lamp: on when the lamp is on`.

## After the first spec

- Run `check` until it prints `ok`.
- Run `tests` for the `build` cases that no test names yet. See [Getting started](getting-started.md).
- Write scripts for `verifier` cases. See [Verifier scripts](verifier-scripts.md).
- From now on, change the spec with change folders. See [Changes](changes.md).

`import-app` is a different skill. It moves code into the Prodstead folder layout, and is only for apps that Prodstead
will build. See [Prodstead add-on](prodstead-addon.md).
