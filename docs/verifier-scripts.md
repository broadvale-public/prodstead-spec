# Verifier scripts

A case with `checked_by: verifier` gets its verdict from a script. The script lives in `spec/verify/<case id>.yaml`.
`verify --target <url>` replays it against your running app. The script first makes the state the case needs, through
the app. Then it checks one thing in the last response.

- Seen means refuted. Not seen means proven.
- No model is used. You, or your agent, write the script once. A person reviews it like any other file.
- The replay talks only to the target host.

This page is taken from the code in `app/src/scripts/` and `app/src/check/scripts.ts`. The agent steps for writing a
script are in [`skills/write-script/SKILL.md`](../skills/write-script/SKILL.md).

## An example

This is `P2.1` of the notice-board example. The case:

```yaml
- id: P2.1
  given: A notice whose end date was yesterday
  do: A member opens /
  refuted_when: The board shows the notice
  checked_by: verifier
```

The script, `spec/verify/P2.1.yaml`:

```yaml
case: P2.1
hash: b158cde1c08fd5973920064eb5286db87b49df94e54d09e9a1f236f555e41e40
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

The first step creates a notice that ended yesterday. Its title is unique to this run. The second step opens the board
as a member. A working app hides the ended notice, so the title is not seen, and the case is proven.

Run it against the example app:

```
$ node app/server.mjs        # prints the port, such as 50758
$ npx prodstead-spec verify --target http://127.0.0.1:50758
ok
$ npx prodstead-spec report
...
P1.1	A posted notice reaches every member	verifier	proven
P1.2	A posted notice reaches every member	verifier	proven
P2.1	An ended notice leaves the board	verifier	proven
P3	The board opens within a set time		proven
P3.1	The board opens within a set time	verifier	proven
P4.1	Only an admin can post or remove a notice	verifier	proven
P4.2	Only an admin can post or remove a notice	verifier	proven
```

A result file is optional. With only `--target`, build cases stay not yet checked.

## Fields

| Field | Required | Rule |
| --- | --- | --- |
| `case` | Yes | The case id, such as `P2.1`. It must equal the file name without `.yaml`. |
| `hash` | Yes | 64 lower-case hex characters. The hash of the case text. See [The hash](#the-hash-and-stale-scripts). |
| `kind` | Yes | `http`, `browser` or `probe`. `probe` is read but not replayed yet. |
| `steps` | Yes | A list of at least one step |
| `assert` | Yes | A map with exactly one assertion |

Only files named like `P2.1.yaml` are scripts. `spec/verify/accepted.yaml` is the accept file, not a script.

## http steps

Each step is one HTTP request. Steps run in order. The assertion is made on the response of the last step.

| Field | Required | Rule |
| --- | --- | --- |
| `method` | Yes | Any HTTP method. It is sent in upper case. |
| `path` | One of `path` or `url` | A path on the target, such as `/notices`. |
| `url` | One of `path` or `url` | A full URL. It must be on the target host. When both are set, `url` is used. |
| `headers` | No | A map of header name to text |
| `body` | No | The request body, as text |
| `timeout_ms` | No | A whole number of at least 1. The default is 5000. |
| `save` | No | Values to keep for later steps. See below. |

- A path or URL is resolved against the target. The host and port must be the target's. Otherwise `verify` fails
  before it sends any request:
  ```
  error: P2.1 script: calls example.com, which is not the target 127.0.0.1:50758
  ```
- Redirects are followed, up to 5, on the same host only. A 307 or 308 keeps the method and body. Other redirects
  become a `GET` with no body.
- A response larger than about 1 MB stops the replay with `response is too large`.

### save

`save` keeps one value from a step's response. A later step or the assertion uses it as `{{name}}`.

This is `P1.1` of the notice-board example, written with `save`. It was run against the example app and gave
`proven`:

```yaml
case: P1.1
hash: e59cb43eaac65813baad85e1c2083ed5a82ed67100734ccfefd59acf4a532f25
kind: http
steps:
  - method: POST
    path: /notices
    headers:
      content-type: application/json
      x-role: admin
    body: '{"title":"Office closed {{run_id}}","body":"Closed","end":"{{today+30d}}"}'
    save:
      - name: title
        json: title
  - method: GET
    path: /
    headers:
      x-role: member
assert:
  lacks: "{{title}}"
```

| Field | Required | Rule |
| --- | --- | --- |
| `name` | Yes | Letters, digits and `_`. It may not start with a digit. |
| `json` | One source | A dot path into the JSON body, such as `notice.id` or `items.0.id`. The value must be text, a number or true/false. |
| `header` | One source | A response header name. Case does not matter. |
| `match` | One source | A regular expression. The first capture group is kept. |

Each row has exactly one source. When a save finds nothing, the replay stops with `save <name> found nothing`, and the
case stays not yet checked.

## browser steps

A `browser` script drives a headless Chromium through `playwright-core`.

```yaml
case: P2.1
hash: b158cde1c08fd5973920064eb5286db87b49df94e54d09e9a1f236f555e41e40
kind: browser
steps:
  - action: open
    path: /
  - action: wait
    text: Notices
assert:
  lacks: "Notices"
```

This script only shows the form. It was run against the notice-board app and gave `proven`, because the page shows
"Notices".

| `action` | Fields | What it does |
| --- | --- | --- |
| `open` | `path` or `url` | Opens the page and waits for the load event. The host must be the target's. |
| `click` | `text` | Clicks the element with exactly this text |
| `type` | `into`, `text` | Fills the field whose label is `into` with `text` |
| `wait` | `text` | Waits until an element with this text is visible |

- Each step may set `timeout_ms`. The default is 5000.
- The window is 1280 by 720.
- A browser step has no `headers`, `body` or `save`.
- A browser script asserts only with `contains` or `lacks`, on the visible text of the page body.

`playwright-core` is an optional dependency of the package. npm installs it when it can. It does not download a
browser. Playwright needs a Chromium build on the machine. See the Playwright docs for how to install one.

When `playwright-core` is missing, a browser script fails the run:

```
error: P2.1 script: playwright-core is not installed
```

## Assertions

`assert` holds exactly one of these. Each describes the observation in `refuted_when`.

| Assertion | Refuted when | Kinds |
| --- | --- | --- |
| `contains: <text>` | The last body holds the text | http, browser |
| `lacks: <text>` | The last body does not hold the text | http, browser |
| `status: [<code>, ...]` | The last status code is in the list | http |
| `json: { path, <op> }` | The value at the path matches the operator | http |
| `duration: { sends, percentile, over_ms }` | The percentile of response times is over the limit | http |

### contains and lacks

The text is compared with the raw response body (http) or the visible page text (browser). Values such as
`{{run_id}}` are filled in first. The match is exact and case-sensitive.

```yaml
assert:
  lacks: "Office closed {{run_id}}"     # notice-board P1.1
```

### status

A list of whole numbers.

The notice-board example `P4.1` posts a notice as a member and lists every code from 200 to 299:

```yaml
assert:
  status:
    - 200
    - 201
    # ... every code up to
    - 299
```

It is refuted when a member's post succeeds.

### json

`path` is a dot path into the last JSON body. A number part reads an array item: `items.0.title`. Exactly one operator:

| Operator | Value | Refuted when |
| --- | --- | --- |
| `equals` | Text, number, or true/false | The value equals it. Text values are filled in first. A number or true/false in the body also matches the same text. |
| `over` | Number | The value is a number and is greater |
| `under` | Number | The value is a number and is smaller |
| `missing` | `true` | The path does not exist |
| `exists` | `true` | The path exists |

This is `P1.2` of the notice-board example ("a notice with no end date is not saved"), written with `json`. The app
answers a saved notice with `{"id": ..., "title": ...}`, so an `id` in the answer means the notice was saved. It was
run against the example app and gave `proven`:

```yaml
case: P1.2
hash: 330708827d4216b002b16d002d733d6047288f88a83e129ab32346f76c2d016b
kind: http
steps:
  - method: POST
    path: /notices
    headers:
      content-type: application/json
      x-role: admin
    body: '{"title":"nodate {{run_id}}","body":"Closed"}'
assert:
  json:
    path: id
    exists: true
```

A body that is not JSON counts as a missing path. So `missing: true` is refuted, and the other operators are not.

### duration

From the notice-board example `P3.1`:

```yaml
assert:
  duration:
    sends: 300
    percentile: 95
    over_ms: 500
```

- The last step is sent `sends` times, one after another. The earlier steps run once.
- Only the times of the last step count.
- The percentile uses the nearest rank: sort the times, take item `ceil(percentile / 100 × sends)`.
- Refuted when that time is greater than `over_ms`.

| Field | Rule |
| --- | --- |
| `sends` | A whole number of at least 1 |
| `percentile` | A number from 0 to 100 |
| `over_ms` | A number of at least 0 |

`P3.1` creates 200 notices in 200 steps, then sends `GET /` 300 times.

## Values

Any text in a step or an assertion may hold values in double braces.

| Value | What it becomes |
| --- | --- |
| `{{name}}` | A value saved by an earlier step |
| `{{run_id}}` | 16 hex characters, new for each `verify` run, the same in every script of that run |
| `{{env.NAME}}` | The environment variable `NAME` |
| `{{today}}` | The date of the run, `YYYY-MM-DD`, in UTC |
| `{{today-Nd}}` | N days before the date of the run. N is a whole number. |
| `{{today+Nd}}` | N days after the date of the run |

- Use `{{run_id}}` in anything the script creates, such as a title. Then two runs do not share data, and the assertion
  finds only what this run made.
- Use `{{env.NAME}}` for a token or a password. Never write a secret in the file.
- Spaces inside the braces are allowed: `{{ run_id }}`.

Where values are filled in:

- http: `path`, `url`, header values, `body`, `contains`, `lacks`, the `json` `path`, and an `equals` text.
- browser: `path`, `url`, `text`, `into`, `contains`, `lacks`.

When a value is not set, the replay stops and the case stays not yet checked:

```
note: P2.1 is not yet checked: value tomorrow is not set
note: P2.1 is not yet checked: environment variable NB_PATH is not set
```

### The date of the run

The date of the run is the UTC date when `verify` starts. `--today YYYY-MM-DD` fixes it. Every script in that run sees
the same date. The verdict file records it in `today`.

```sh
npx prodstead-spec verify --target http://localhost:3000 --today 2027-01-15
```

A value that starts with `today` and is not `today`, `today-Nd` or `today+Nd` is an error when the script is read. For
example `{{today+1w}}`:

```
error: P2.1 script: date value {{today+1w}} is not {{today}}, {{today-Nd}} or {{today+Nd}}
```

A bad `--today` date stops `verify`:

```
error: today is not a YYYY-MM-DD date
```

## The hash and stale scripts

A script is written for one exact case text. `hash` records that text. When someone changes the case, the script is
stale, and `verify` does not replay it. The case stays not yet checked until someone updates the script and its hash.

The hash is the SHA-256, in hex, of these four fields, each trimmed, joined by a newline:

```
given + "\n" + do + "\n" + refuted_when + "\n" + checked_by
```

To compute it with Node:

```sh
node -e 'const c=require("crypto");console.log(c.createHash("sha256").update(["A notice whose end date was yesterday","A member opens /","The board shows the notice","verifier"].join("\n")).digest("hex"))'
```

```
b158cde1c08fd5973920064eb5286db87b49df94e54d09e9a1f236f555e41e40
```

This is not the `hash` field that the library function `cases()` returns. That one is a different hash of the same
fields. See [Library](library.md#cases).

Quote the hash if it could be read as a number. YAML reads an unquoted value of only digits as a number, and then the
script fails with `hash is missing`.

After a case changes:

```
$ npx prodstead-spec check . --scripts
warn: P2.1 script is stale
ok /path/to/notice-board

$ npx prodstead-spec verify --target http://127.0.0.1:50758
note: P2.1 script is stale
ok
```

A stale script is a warning in `check` and a note in `verify`, never an error. With `--strict`, the case then fails as not yet checked, unless it is accepted.

## What check does with scripts

`check` reads every `P<n>.<m>.yaml` in `spec/verify/`:

| Problem | Result |
| --- | --- |
| The file names a case that is not in the spec | Error: `script P9.1 is not in the spec` |
| An assertion text holds the case's `refuted_when` sentence | Error: `P2.1 assertion holds the refuted_when sentence` |
| The script is stale | Warning, only with `--scripts`: `warn: P2.1 script is stale` |
| The script cannot be read | Warning, only with `--scripts`: `warn: P2.1 script cannot be read: <reason>` |

Warnings do not fail the check.

### The script_case_sentence rule

A real app never prints the sentence of your case. A script that looks for it would never see it, so the case would
always be proven. `check` refuses such a script.

The rule compares the `refuted_when` sentence with the text of `contains`, `lacks` and a text `equals`. Case is ignored,
and so is one full stop at the end. The assertion text is compared before values are filled in.

```yaml
# refuted_when: The board still shows the notice
assert:
  contains: "The board still shows the notice."
```

```
error: P2.1 assertion holds the refuted_when sentence
1 errors
```

Assert on a value the app returns instead, such as the title the script created.

## What verify does with each script

`verify` replays the script of each `verifier` case, in case order. Scripts for other cases are not replayed.

| Situation | Verdict | Printed |
| --- | --- | --- |
| No file `spec/verify/<case id>.yaml` | not yet checked | nothing |
| The file cannot be read | not yet checked | `error: <id> script: <reason>`. The run fails. |
| The hash does not match the case | not yet checked | `note: <id> script is stale` |
| `kind: probe` | not yet checked | nothing |
| No `--target` | not yet checked | nothing |
| A step names another host | not yet checked | `error: <id> script: calls <host>, which is not the target <host>`. The run fails. |
| `playwright-core` is missing for a browser script | not yet checked | `error: <id> script: playwright-core is not installed`. The run fails. |
| The target gives no answer (connection refused, timeout, unknown host), and no script in this run has had an answer yet | not yet checked, and every later verifier case too | `error: no answer from <url>`, once. The run fails. |
| The replay could not finish for another reason: a value not set, a save that found nothing, a timeout after the app answered an earlier request | not yet checked | `note: <id> is not yet checked: <reason>` |
| The replay finished and saw the observation | refuted | `error: <id> is refuted`. The run fails. |
| The replay finished and did not see it | proven | nothing |

An app that is not running fails the run, also without `--strict`. `verify` stops replaying after the first script
that gets no answer:

```
$ npx prodstead-spec verify --target http://127.0.0.1:1
error: no answer from http://127.0.0.1:1
1 errors
```

This counts only when a script sends a request. With no verifier scripts, a wrong `--target` is not noticed.

Each replay has a time limit: the sum of the step timeouts (the last step's timeout counts once per send), plus about
1 second for http, or plus 5 seconds for a browser. After that the replay stops with `timed out`.

## Messages when a script cannot be read

These come from `verify`, and from `check --scripts`:

| Message | Cause |
| --- | --- |
| `script is not a map` | The file is not a YAML map |
| `case id is missing` | `case` is not like `P2.1` |
| `file is P2.2 but case is P2.1` | The file name and `case` differ |
| `hash is missing` | `hash` is not 64 hex characters |
| `kind <kind> is unknown` | `kind` is not `http`, `browser` or `probe` |
| `steps are missing` | No steps |
| `assert is missing` | No `assert` map |
| `assert needs one check` | `assert` has zero or more than one assertion |
| `a browser script asserts with contains or lacks` | A browser script uses another assertion |
| `a step has no method` | An http step has no `method` |
| `a step has no path` | A step has neither `path` nor `url` |
| `a step headers value is not a map` | `headers` is not a map |
| `header <name> is not text` | A header value is not text. Quote it. |
| `timeout_ms is not a positive number` | `timeout_ms` is not a whole number of at least 1 |
| `save is not a list`, `a save row is not a map`, `a save name is missing`, `save <name> needs one source`, `save <name> match is not a valid pattern` | A bad `save` row |
| `a browser step action is not open, click, type or wait` | A bad `action` |
| `an open step has no path`, `a click step has no text`, `a wait step has no text`, `a type step needs into and text` | A browser step is missing a field |
| `assert status is not a list`, `assert status is not a list of numbers` | A bad `status` |
| `assert json is not a map`, `assert json has no path`, `assert json needs one check`, `assert json equals is not a value`, `assert json <op> is not a number`, `assert json <op> is not true` | A bad `json` |
| `assert duration is not a map`, `assert duration sends is not a positive number`, `assert duration percentile is not a percent`, `assert duration over_ms is not a number` | A bad `duration` |
| `date value {{...}} is not {{today}}, {{today-Nd}} or {{today+Nd}}` | A bad date value |

## Probe scripts

Planned. A `probe` case will read a stored fact, such as a row in a table, from a read-only endpoint of the app. Today
`kind: probe` is accepted in a script file and never replayed. `--probe <url>` is accepted by `verify` and recorded in
the verdict file. A probe case is always not yet checked.
