---
name: spec-from-app
description: Write the core part of a spec from what an existing app does today. Stop after the idea and the features.
---

# Write a spec from an existing app

Use this when the app already runs and you need claims for what it does today. The `import-app` skill moves code into the layout. This skill does not move code.

## Rules

1. Write a claim only for behaviour you saw. You saw it on a page, in an API response, or in a test that already passes. If you did not see it, do not write the claim.
2. Put what you could not see under `unknowns` in `idea.yaml`. A guess is not a claim.
3. Stop after part one. Part one is the research note, the idea and the features. Do not write milestones, epics or stories unless the owner asks.
4. A case that a test already proves uses `checked_by: build`. The test name keeps that case id. Write the case from the test. Do not change the test to fit a new sentence.
5. A case you saw in the running app, and no test names yet, uses `checked_by: verifier`. Write `spec/verify/<case id>.yaml` for it. Follow `skills/write-script/SKILL.md`.
6. Do not change the case text to make a script or a test pass. A wrong case is changed with a change file.

## Steps

1. Read the app. Open its pages, call its API, and read its tests. Write down what you saw.
2. Write `spec/research/note.md`. Record only what you opened, with a URL or a file path. Use the six headings in `skills/write-spec/SKILL.md`. Do not put a claim id in the note.
3. Write `spec/idea.yaml` with `format: prodstead-spec/2`. List what you could not see under `unknowns`.
4. Write `spec/features/`. One claim for each behaviour you saw. Each case has `given`, `do` and `refuted_when`.
5. Run `prodstead-spec check`. It must print `ok`.
6. Stop. Ask the owner before you write a milestone.

## Do not

- Do not write a claim for behaviour you did not see.
- Do not write milestones, epics or stories unless the owner asks.
- Do not move files into `app/`. That is the `import-app` skill.

## Worked example

https://github.com/broadvale-public/prodstead-spec/tree/main/skills/spec-from-app/example/existing-app
