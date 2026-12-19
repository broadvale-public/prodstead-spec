---
name: build-story
description: Drive an agent through the stories. Run next, build that story, prove its cases, then run next again.
---

# Build the next story

A story is never marked done by hand. It is done when its cases are proven. Do not write a done flag into the spec.

## Steps

1. Run `prodstead-spec next <folder>`.
2. Stop when next says every story is done.
3. Build the story it names. Follow its build steps.
4. Run `prodstead-spec tests --runner <id> --out <folder>` to write a pending test for each build case of that story that no test names yet.
5. Fill those tests. Set up the given, do the do, and assert that the refuted_when observation is absent.
6. Run the test suite.
7. Run `prodstead-spec verify` on the result file.
8. Run `prodstead-spec next <folder>` again.

`prodstead-spec status <folder>` prints how many stories are done in each milestone. It does not change a story.

## When a case looks wrong

Stop and ask the person. Never change a case to make a test pass. A wrong case is changed with a change file, then `prodstead-spec change apply`.

Do not run verify to decide the next story. next and status only read the verdict file.
