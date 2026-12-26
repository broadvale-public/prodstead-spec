# verify

`check` reads the text of a package. `verify` compares a package with **a running build**. It makes random requests, as
every kind of person in the package, and looks at the stored data before and after each one. Then it says which claims of
the package the build breaks.

```
cargo run --release --manifest-path check/Cargo.toml --bin verify -- my.package --requests 2000 -- python3 adapter.py
```

It knows nothing about your product. You give it an **adapter**: a small program, in any language, that knows how to ask for
each step and how to read the data. The skill `verify-build` writes one with you. A whole example is in
[samples/memos/verify](../samples/memos/verify).

Use a copy with test data. `verify` creates, changes and removes a lot.

## What the result says

| Word | Meaning |
| --- | --- |
| REFUTED | A claim that the build broke, who asked, and the first request that showed it |
| NOT REFUTED | It looked at the right place, and saw no fault. That is not a proof. |
| NOT CHECKED | Nothing looked at it |
| NOTES | Places where the build is stricter than the package, or says yes and does nothing |

A refuted claim is a fault in the build **or in the package**. You decide which one. The exit code is 0 when nothing is refuted,
1 when something is, and 2 when it could not run.

The numbers M2, M10, M11 and M12 in the result are the ones in [grammar/meaning.txt](../grammar/meaning.txt).

## The messages

The adapter reads one JSON message on each line of its input, and answers with one line. It judges nothing. To stop
with a message, it answers `{"error": "..."}`.

**`{"do": "start"}`** The adapter prepares the build and its people. The answer:

| Key | What |
| --- | --- |
| `people` | For each actor of the package, the ids of who can play it: `{"member": ["user-2", "user-3"], "visitor": [null]}`. `null` is a person who is not known, a clock or a watch. One id can stand under two actors. A flow whose starter is not here is not tried. |
| `platform` | The platform of the package through which the adapter asks |
| `values` | Optional. Values to try for an asks line, by its name or by `flow.step.name`: `{"email": ["m{n}@example.test"]}`. `{n}` becomes a new number each time. |
| `others` | Optional. Names of requests that the build knows and that are not a step of the package |
| `shakes` | Optional. `true` when the adapter can change settings that no flow of the package changes |

**`{"do": "store"}`** The answer is all data that the package describes, read directly from the database when you can:
`{"store": {"memo": {"m1": {"content": "hello", "creator": "user-2", "state": "active"}}}}`. Each thing is there, also
when it has no instance, and each instance has every member of the thing.

| Kind | As JSON |
| --- | --- |
| text, item, state | text. A state has the key `state`. |
| yes-or-no | `"yes"`, `"no"`, `true` or `false` |
| number, money, span | number. A span is in seconds. |
| moment | number: the seconds since 1970 |
| date, time | `"2026-12-26"`, `"17:05"` |
| file | any text that is the same only for the same bytes, such as a hash |
| link | the id of the target. For count "many", a list of ids. |
| nothing | `null` |

**`{"do": "step", "flow": "...", "step": "...", "who": "user-2", "asked": {...}, "picked": {"memo": "m1"}}`** The adapter asks
the build for this step, as this person. It asks also when it should not be allowed: that is the point. The answer:

| Key | What |
| --- | --- |
| `done` | `true` when the build said yes |
| `reply` | What the build said, in a few words |
| `gave` | For a step that reads: what the reply gave of the stored data, such as `[{"thing": "memo", "id": "m1", "holds": {"content": "hello"}}]`. Take it from the reply, never from the database. |
| `skip` | `true` when the adapter did not ask. For a pick that would break the test, such as removing a test person, or one that the build gives no way to ask for. Never because the build would refuse it. The result counts the skips. |

`picked` leaves out a thing that has no instance yet.

**`{"do": "other", "name": "...", "seed": 5}`** The adapter makes this request with choices of its own, made from the seed. It answers
like a step, and says also `who` asked and what was `asked`.

**`{"do": "shake", "seed": 5}`** The adapter sets the settings anew, from the seed. The answer is `{}`.

**`{"do": "statement", "name": "..."}`** The adapter tries a statement of the package. The answer is
`{"refuted": false, "why": "..."}`. When nobody wrote this check, `refuted` is `null`.

## What it does not do yet

- It does not look at the marks of `once`, the minute of a clock, or the first store of a build (M5).
- It does not look at the `when` lines of a watch, or at the platform of a request.
- It judges what a reply gives by the person, not by the flow. When one flow may give something to a person, another flow that gives
  it to the same person is not refuted.
- `today` is the day in UTC.
- Two moments that are less than two seconds apart count as the same.
- An adapter asks through one platform. The `uses` lines of the other platforms stay NOT CHECKED.
- It makes one request at a time. Faults that need two at the same moment stay hidden.
- It does not make a long example shorter.
