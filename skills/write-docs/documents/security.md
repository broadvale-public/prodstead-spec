# Security

**Reader:** the security staff, and a person or a program that will test the security.

**The question behind all others:** what must be protected here, who can reach it, and what should I test first?

This document describes the product and says what to test. It does not test it. Say so at the top, with these two
sentences:

> This document was made by reading the code. It does not say that the product is secure, and it does not cover general
> attacks, such as a known hole in a library.

## Sections

1. **What is worth protecting.** Personal data, money, secrets, and actions that cannot be undone. Where each one is
   kept, and how long.
2. **The ways in.** Each route, API call, command, job, call from another system and file upload. For each: who can
   reach it, where the product finds out who asks, and where it decides if they may. Write "Not found" when there is no
   such place.
3. **Who asks.** How the product knows its users: how they sign in, how long that lasts, how it ends, and how they get
   in again after they lose the way. When there is no sign-in, say what is used in its place, such as a secret link.
4. **Who may do what.** A table with a row for each actor and thing: may create, read, change, remove, and with which
   condition. It comes from the access rules of the package.
5. **What is trusted without a check.** Data from a user, from another system or from an AI model that is used as it
   comes. Where it ends up: in the database, in a page, in a command, in a file name.
6. **Where data leaves.** Each system outside, the logs, the emails, the exports and the browser. What goes there.
7. **Secrets and settings.** The name of each secret, where it is read, and who needs it. Never the value. Settings
   that make the product less safe when they are wrong or missing.
8. **What is written down.** Which actions leave a record, and if it says who did it.
9. **What to test.** See below.

## What to test

Make this list from the package and from the sections above. Put first what would do the most harm. Each test has these
parts:

| Part | What it says |
| --- | --- |
| Number | `T1`, `T2` and so on |
| Rule | The line of the package, or the question in `questions.md`, that it comes from |
| Do | What the tester does, as which actor |
| Must happen | What a right product does |
| Code | The place that handles it |
| Expected now | What happens now, from reading the code: "Refused", "Allowed", a few words, or "Not clear" |

- Make a test for each access rule with a `when`: another actor of the same kind tries it, and must be refused.
- Make a test for each access that no rule gives, when a user could still ask for it.
- Make a test for each `requires`, `always` and `unique` line that limits something: send what breaks it, straight to the
  server and not through the screen. Put limits of the same kind into one test.
- Make a test for each way in with "Not found" in section 2.
- Make a test for each question that is about access.

At the end, say what the tester needs: which accounts, which sample data, and which parts to leave alone. Say that the
tests are for a copy of the product, and that the owner must agree first.

## Diagrams

- Section 2 and 6: a `flowchart` that shows where data goes from one side that is trusted to one that is not. Put each
  side into its own `subgraph`.
- Section 3: a `sequenceDiagram` of how a user is recognised.
