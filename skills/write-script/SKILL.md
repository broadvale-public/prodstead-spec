---
name: write-script
description: Write a verifier script for one case, replay it against the running app, and show the file for a person to review.
---

# Write a verifier script

A verifier case is checked by replaying a script against the running app. You write the script. The package does not call a model. A person reviews the file before it is committed.

Read only `spec/` and the running app. Do not open `app/`. The running app is the target URL.

## Steps

1. Read the case in `spec/features/`. Copy `given`, `do`, `refuted_when` and `checked_by` as they are. Do not change the case to make the script pass. A wrong case is changed with a change file.
2. Open the running app and do what the case says. Watch the answer.
3. Write `spec/verify/<case id>.yaml`.
4. Replay it with `prodstead-spec verify --target <url> <result file>`.
5. Show the file to a person. Commit it only after they accept it.

## The file

```yaml
case: P2.1
hash: <sha256>
kind: http
steps:
  - method: GET
    path: /
assert:
  contains: "The board shows the notice"
```

- `hash` is the SHA-256 of `given`, `do`, `refuted_when` and `checked_by`, trimmed, joined by newlines. When the case text changes, the hash is stale and verify does not replay the script.
- `kind` is `http` or `browser`. `probe` is not replayed yet.
- `assert.contains` is text in the last answer when the claim is false. If verify sees it, the case is refuted. If verify does not see it, the case is proven.
- Use `path` on the target. Do not put another host in a step.
- An http step may set `headers`, `body` and `timeout_ms`. `save` keeps a value for a later step: `json` (a dot path), `header`, or `match` (one capture group). A later step writes `{{name}}`. `{{env.NAME}}` reads an environment variable. Never write the secret in the file.
- A browser step has `action`: `open`, `click`, `type` or `wait`. `click` and `wait` use `text`. `type` uses `into` (the label) and `text`.
- `assert.status` is optional. The status must match before the text is checked.

The notice-board example has one script per verifier case, and `app/server.mjs` plays the app with no dependency.
