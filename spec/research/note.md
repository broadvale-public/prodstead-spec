# Research

## Question

Teams that build software with coding agents write a spec first. What do the known spec-driven frameworks make a person
do today, what do people say is wrong with them, and which differences can become claims for prodstead-spec?

## Sources

Read in this repo and in Prodstead's repo, 2026-12-19:

- skills/write-spec/SKILL.md, skills/write-spec/reference/schemas.md, and the Ruby checker that was then at
  skills/write-spec/scripts/check_spec.rb (removed in M1-E1-S7). The format and the checker as they were then.
- Prodstead's app/src/lib/server/verifier.ts and build_cases.ts (private repo broadvale/software-prodstead). How a case
  gets a verdict in Prodstead today.

Web search summaries, 2026-12-19. Only the summary of each page was read, not the page itself:

- https://dev.to/willtorber/spec-kit-vs-bmad-vs-openspec-choosing-an-sdd-framework-in-2026-d3j
- https://ssojet.com/blog/best-spec-driven-development-tools.md
- https://www.thoughtworks.com/radar/tools/openspec
- https://arxiv.org/html/2602.00180v1
- https://arxiv.org/pdf/2608.25202
- https://oreilly.com/radar/the-right-amount-of-spec-for-agentic-development
- https://dev.to/kunalsharda/spec-driven-development-with-ai-is-real-now-the-stale-spec-is-the-part-nobody-fixed-2001
- https://www.scrum.org/resources/blog/spec-driven-development-isnt-waterfall-unless-youre-using-it-way

No other framework was installed or run for this note.

## What a person must do there

- In GitHub Spec Kit, OpenSpec, Kiro and BMAD: write requirements and acceptance criteria as prose, then a plan, then
  tasks, and let an agent write the code.
- Read the code or the agent's own report to learn whether a criterion holds. No tool gives a verdict for each criterion.
- Update the spec by hand when the code changes. When nobody does, the spec is stale and nothing fails.
- In prodstead-spec today: install Ruby, copy a full file for each change, apply the change by hand, and write all five
  levels (idea, features, milestones, epics, stories) for every app. A verdict for a case exists only inside Prodstead.

## Already true there

- Spec Kit, OpenSpec and BMAD install with one command and add commands to the common coding agents.
- OpenSpec keeps each change in its own folder and archives it after it is applied.
- The summaries name Spec Kit as the most used, and say it is heavy for a small change.
- prodstead-spec already refuses a claim with no case, a case with a missing field, and a word such as fast in
  refuted_when. It already has bets with a kill number. It already keeps build state out of the spec.

## Do not copy

- Many agent roles that hand work to each other, as in BMAD.
- An editor of our own, as Kiro is.
- Code generated from the spec, as Tessl does. prodstead-spec proves claims. It does not write the app.
- A spec that must answer every question before any code is written.

## Differences that can become claims

- Every case ends proven, refuted or not yet checked, from a tool that runs with no Prodstead.
- A case with no test, and a test that names a case that does not exist, fail the run. So a stale spec breaks the build.
- A script that checks a case is a file a person can review, and it is replayed with no model.
- A spec may stop after features. Milestones, epics and stories are a second part.
- A change holds only the claims it changes, and one command applies it.
- One install command with no Ruby, and commands for the common coding agents.
- The format has a version and no field that only Prodstead uses. runtime.yaml is a Prodstead add-on.
- prodstead-spec has its own spec in its own format, and its own tool proves it.
