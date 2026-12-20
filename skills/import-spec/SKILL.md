---
name: import-spec
description: Turn an OpenSpec spec or a Spec Kit spec into a prodstead spec of claims and cases, then check it.
---

# Import a spec

Use this when a spec already exists as OpenSpec or Spec Kit. Read that spec. Write a prodstead spec from it. Do not start the claims from nothing.

## Find the requirements

OpenSpec. Read each `openspec/specs/<capability>/spec.md`. Also read the files under `openspec/changes/`. A requirement is each heading that starts with `### Requirement:`.

Spec Kit. Read each `specs/<feature>/spec.md`. A requirement is each functional requirement line with an id such as `FR-001`.

## Write the claims

A source scenario says what should happen. A case says what would be seen if the claim were false.

1. Write `refuted_when` as the opposite of the observation in the scenario.
2. Where the source uses a vague word, put a number in `refuted_when`. Do not copy the vague word. Record that number in `idea.yaml` under `unknowns`.
3. One source requirement may become more than one claim. Split it when it states two behaviors.
4. Number the claims P1, P2, and so on, with no gaps. Each claim has at least one case. A case has `given`, `do`, `refuted_when` and `checked_by`.
5. Do not write "shall" in the prodstead spec.

## Write the import map

Write `import-map.yaml` beside the produced spec. Each row has the source file, the source requirement, and the claim ids made from it. Every requirement is a row. Every claim id in the map is a claim in the spec.

```yaml
rows:
  - source: openspec/specs/shelf/spec.md
    requirement: "### Requirement: Show books that are in"
    claims: [P1]
```

For Spec Kit, `requirement` is the whole line, such as `- **FR-001**: System MUST show an item on the list after a member adds it`.

## Write the rest of the spec

The produced spec uses `format: prodstead-spec/2`. Write `spec/idea.yaml`, `spec/features/index.yaml`, `spec/features/names.yaml`, and one feature group file. The research note is optional. Milestones are optional.

## Check

Run `prodstead-spec check` on the folder that holds the produced spec. Fix every error before you stop. The command must exit 0.

## Worked examples

- https://github.com/broadvale-public/prodstead-spec/tree/main/skills/import-spec/example/openspec holds a small OpenSpec spec, the spec this skill produced, and `import-map.yaml`.
- https://github.com/broadvale-public/prodstead-spec/tree/main/skills/import-spec/example/spec-kit holds the same for a small Spec Kit spec.
