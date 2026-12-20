# Changes

Once a spec is in use, you change it with a change folder, not by editing the live files. A change folder holds only
what changes. `check --change` checks the spec as it would be after the change. `change apply` writes it into the
live spec and keeps a copy of what it replaced.

Everything on this page was run with version 0.2.0. Long paths are shortened.

## The change folder

```
spec/changes/<id>/
  change.yaml      what was asked, by whom, and the state of the change
  claims.yaml      only the claims this change adds, changes or removes
  ...              optional: whole files at their live paths, such as idea.yaml or milestones/M2/milestone.yaml
```

The `<id>` is a folder name. It may not hold `/` or `..`.

### change.yaml

```yaml
id: add-farewell
sentence: The app says goodbye by name.
asked_by: Ada
asked_on: "2026-12-20"
decisions:
  - A guest gets "Goodbye, guest".
status: draft
```

| Field | Required | Rule |
| --- | --- | --- |
| `id` | Schema | The change id |
| `sentence` | Schema | The ask, in one sentence |
| `asked_by` | No | Who asked |
| `asked_on` | No | When. Quote the date. |
| `decisions` | No | A list of what was decided |
| `status` | Schema | `draft`. `change apply` sets it to `applied`. |
| `archive` | No | `change apply` writes the archive version here, such as `v001` |

`change apply` needs `change.yaml` to exist, and refuses a change whose `status` is already `applied`. It does not read
the other fields. Your editor checks them against `change.schema.json`.

### claims.yaml

```yaml
items:
  - id: P2
    action: add
    group: greeting
    claim:
      title: The farewell names the person
      proposition: farewell() returns a line that holds the name it was given.
      reason: A person must see that the app knows who is leaving.
      cases:
        - id: P2.1
          given: The name Ada
          do: Call farewell("Ada")
          refuted_when: The result does not hold "Ada"
          checked_by: build
```

| Field | Required | Rule |
| --- | --- | --- |
| `items` | Yes | A list of claim rows |
| `items[].id` | Yes | A claim id, such as `P2` |
| `items[].action` | Yes | `add`, `change` or `remove` |
| `items[].group` | Yes | A group `id` from `features/index.yaml`. The claim goes into that group's file. |
| `items[].claim` | For `add` and `change` | The whole claim: `title`, `proposition`, `reason`, `cases`, and any other claim fields. Do not repeat `id`. |

You may also put the claim fields directly on the row, beside `id`, `action` and `group`, instead of under `claim`.

What each action does:

| Action | Rule | Effect |
| --- | --- | --- |
| `add` | The id is not in the group file yet | Inserts the claim in id order |
| `change` | The id is in the group file | Replaces the whole claim |
| `remove` | The id is in the group file | Takes the claim out and adds its id to `retired` in `features/index.yaml` |

A claim the change does not list stays as it is. `items` in `features/index.yaml` is updated for you.

New ids continue after the highest id ever used, live or retired.

### Other files in the change folder

A change that also edits the idea, the names or the delivery part holds the whole new file at its live path, inside the
change folder. For example `spec/changes/<id>/idea.yaml` or `spec/changes/<id>/milestones/M2/milestone.yaml`. These
files replace the live files.

These are never copied: `change.yaml`, `claims.yaml`, and anything under `.merged/`, `preview/` or `screenshots/` in the
change folder.

When the spec has milestones, a change that adds or removes a claim must also update the milestone that delivers it.
Otherwise the milestone coverage rules fail, and `change apply` writes nothing.

## Check a change

```sh
npx prodstead-spec check . --change add-farewell
```

```
ok /path/to/change-demo
```

With `--verbose`, the first note says which change was laid over the spec:

```
note: checked the live spec with changes/add-farewell/ laid over it
note: spec/research/note.md is not written, so research was not checked
note: stopped after features: spec/milestones/ is not written, so milestones, epics and stories were not checked
note: 2 claims, 3 cases, 0 milestones, 0 epics, 0 stories
note: skipped design: spec/design/design.yaml is not written yet
note: skipped architecture: spec/design/architecture.yaml is not written yet
note: skipped ui: spec/design/ui.yaml is not written yet
ok /path/to/change-demo
```

`check` copies the live spec to a temporary folder, lays the change over it, and checks the result. It never changes
your files.

Errors in `claims.yaml` look like this:

```
error: claims.yaml claim P3 names unknown group nope
```

Other `claims.yaml` errors: `is not a list of claims`, `has a row that is not a claim`, `has a row with no claim id`,
`claim <id> needs an action of add, change or remove`, `claim <id> needs a group`, `claim <id> names missing file <file>`,
`claim <id> is not in <file>`, `claim <id> is already in <file>`, `claim <id> needs the whole claim`.

## Apply a change

```sh
npx prodstead-spec change apply add-farewell
```

```
applied add-farewell v001
```

`change apply`:

1. Refuses a change whose `change.yaml` says `status: applied`.
2. Runs `check --change <id>`. If it fails, it prints the errors and writes nothing.
3. Writes the new claims into the live group files and updates `features/index.yaml`.
4. Copies every live file it replaced to `spec/archive/<version>/`, at the same path. Versions are `v001`, `v002`, ...
5. Sets `status: applied` and `archive: <version>` in `change.yaml`.

After the apply above:

```yaml
# spec/changes/add-farewell/change.yaml
id: add-farewell
sentence: The app says goodbye by name.
asked_by: Ada
asked_on: "2026-12-20"
decisions:
  - A guest gets "Goodbye, guest".
status: applied
archive: v001
```

```
spec/archive/v001/features/greeting.yaml
spec/archive/v001/features/index.yaml
```

The change folder stays, as a record. Applying it again fails:

```
$ npx prodstead-spec change apply add-farewell
error: change add-farewell is already applied
1 errors
```

The app folder is the current folder, or the folder you name: `change apply <id> [app folder]`.

## Retired ids

A removed claim's id is never used again. This keeps old test names, old verdict files and old links from pointing at
a different claim.

Remove a claim:

```yaml
# spec/changes/drop-farewell/claims.yaml
items:
  - id: P2
    action: remove
    group: greeting
```

```
$ npx prodstead-spec change apply drop-farewell
applied drop-farewell v002
```

`features/index.yaml` now lists the id under `retired`:

```yaml
kind: features
order:
  - file: greeting.yaml
    id: greeting
    title: Greeting
    items: 1
retired:
  - P2
```

`check` then allows the gap at `P2`, and refuses any claim that uses `P2`:

```
error: claim P2 is retired
1 errors
```

A gap that is not in `retired` is still an error. Here the file holds `P1` and `P4`, and only `P2` is retired:

```
error: claim ids must be P1 through P4 with no gaps
1 errors
```

After you remove a claim, also remove the tests that name its cases. A test that names a missing case fails `verify`.
See [Verdicts](verdicts.md#a-test-that-names-a-missing-case).
