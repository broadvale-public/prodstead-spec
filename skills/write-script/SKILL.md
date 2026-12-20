---
name: write-script
description: Write a verifier script for one case, replay it against the running app, and show the file for a person to review.
---

# Write a verifier script

A verifier case is checked by replaying a script against the running app. You write the script. The package does not call a model. A person reviews the file before it is committed.

Read only `spec/` and the running app. Do not open `app/`. The running app is the target URL.

## Steps

1. Read the case in `spec/features/`. Copy `given`, `do`, `refuted_when` and `checked_by` as they are. Do not change the case to make the script pass. A wrong case is changed with a change file.
2. Open the running app and do what the case says. Watch the values the app returns.
3. Write `spec/verify/<case id>.yaml`. The steps make the state in `given` through the app. The assertion names a value the app returns.
4. Replay it with `prodstead-spec verify --target <url>`. A result file is optional. With no result file, build cases stay not yet checked.
5. Show the file to a person. Commit it only after they accept it.

If the case cannot be written as one assertion from the list below, write no script. The case stays not yet checked. Say why in the review.

## The file

```yaml
case: P2.1
hash: <sha256>
kind: http
steps:
  - method: POST
    path: /notices
    headers:
      content-type: application/json
      x-role: admin
    body: '{"title":"ended {{run_id}}","body":"Old","end":"{{today-1d}}"}'
  - method: GET
    path: /
    headers:
      x-role: member
assert:
  contains: "ended {{run_id}}"
```

This is P2.1 of the notice-board example. The steps create a notice titled `ended {{run_id}}` with an end date of yesterday, then open `/` as a member. The assertion looks for that title. A working app hides an ended notice, so verify does not see the title and the case is proven. An app that still shows the title is refuted.

- `hash` is the SHA-256 of `given`, `do`, `refuted_when` and `checked_by`, trimmed, joined by newlines. When the case text changes, the hash is stale and verify does not replay the script.
- `kind` is `http` or `browser`. `probe` is not replayed yet.
- The assertion is exactly one of `contains`, `lacks`, `status`, `json` or `duration`. Seen means refuted. Not seen means proven.
- `contains` is refuted when the body of the last response holds the text. `lacks` is refuted when the body does not hold the text. A browser script uses the same two checks on the text of the page.
- `status` is a list of status codes. It is refuted when the last response status is in the list.
- `json` reads a dot path of the last response. It is refuted when that value equals, is over, is under, is missing, or exists, as the script says.
- `duration` sends the last step the given number of times. It is refuted when the given percentile of those response times is over the given milliseconds. P3.1 creates 200 current notices through the app, then uses `sends: 300`, `percentile: 95` and `over_ms: 500`.
- The assertion text is a value the app returns, such as a title the script created. It is never a sentence of the case. Check fails when the assertion text holds the `refuted_when` sentence, ignoring case and a full stop at the end.
- A title the script creates holds `{{run_id}}`, so two runs do not share data. `{{name}}` is a value saved by an earlier step. `{{env.NAME}}` reads an environment variable. Never write the secret in the file.
- `{{today}}` is the UTC date when verify starts, as `YYYY-MM-DD`. `{{today-Nd}}` is N days before that date. `{{today+Nd}}` is N days after it. N is a whole number. `prodstead-spec verify --today YYYY-MM-DD` fixes the date. Every script in that run sees the same date. The verdict file records that date. Another form is an error when the script is read.
- Use `path` on the target. Do not put another host in a step.
- An http step may set `headers`, `body` and `timeout_ms`. The default timeout is 5000 ms. `save` keeps a value for a later step: `json` (a dot path), `header`, or `match` (one capture group).
- A browser step has `action`: `open`, `click`, `type` or `wait`. `click` and `wait` use `text`. `type` uses `into` (the label) and `text`.

The worked example is https://github.com/broadvale-public/prodstead-spec/tree/main/skills/write-spec/example/notice-board. It has one script per verifier case that these assertions can express. The file app/server.mjs in that example plays the app with no dependency. Probe cases and build cases have no script.
