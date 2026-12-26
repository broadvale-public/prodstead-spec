# prodstead-spec

A language for writing what a software product is, before any code exists.

**Status: version 1, draft 7. Not published.** New here? Read this page, and then
[chapter 1 of the book](book/1-a-package.md).

## Who it is for

You build a product with AI coding agents, alone or in a small team. The agents write more code than you can read.
You need to say exactly what must be true about the product, and later ask: **does this build break anything I
said?**

## Why use it

Take one sentence: "A room is never booked twice for the same time." In prose, each agent reads it in its own way, and
an example covers only one case. In this language it is one line with three conditions. It is about every booking, from
every part of the product:

```
always count-other booking as b = 0
  where b.room-booked = booking.room-booked
  where b.from < booking.until
  where b.until > booking.from
```

- **You write only what matters to you.** The rest is the choice of the builder. You name no screens, no providers and
  no programming language.
- **A program finds mistakes in the text**, such as a flow that nobody has access to, or a change of state that is not
  allowed.
- **It is written down what makes a build wrong**, and where a check must look to see it.
- **What cannot be exact is still there.** It is a statement in prose, with the words that say when it is refuted.

## When to use it, and when not

Use it when wrong data or wrong access would hurt: bookings, money, private notes, approvals, an AI agent that may
change things.

Do not use it when:

- **You want a way of working for your coding agent today.** This is only a language and a checker. It has no commands
  for planning, no tasks and no form for a change of a package.
- **You want a tool that tests your build.** `check` reads only the package. There is no tool here yet that compares a
  package with a build.
- **The hard part of the product is not in its data and flows**, such as a game, a video tool, or a page where only the
  look matters.
- **You need something that many people have used.** This is a draft. We wrote packages for five open source products
  to test the language. No product has been built from a package yet.

## Other projects

They are good, and one of them may fit you better.

| Project | What it is | Use it, and not this, when |
| --- | --- | --- |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Requirements and scenarios in Markdown, and a way to propose, make and archive each change | You have a code base and want your agent to agree with you on each change before it writes code |
| [Spec Kit](https://github.com/github/spec-kit) | Steps for a coding agent: from a spec to a plan, to tasks, to code | You want a guided way from an idea to code, and prose is exact enough |
| [Kiro](https://kiro.dev) | A code editor that makes requirements, a design and tasks before the code | You want all of this inside one editor |
| [Allium](https://github.com/juxt/allium) | A language for behaviour, with a checker, and skills that make tests from a spec. **The nearest to this one.** | You want tests from your spec now |
| [Gherkin](https://cucumber.io/docs/gherkin/) | Examples as given, when, then, which Cucumber runs as tests | A set of examples says enough, and you want to run them |
| [Quint](https://github.com/quint-co/quint), [TLA+](https://lamport.azurewebsites.net/tla/tla.html), [Alloy](https://alloytools.org) | Languages with tools that search a design for a state that breaks a rule | The hard part is the design itself, such as many machines that must agree |

You can use two together. For example, keep a package as the description of the product, and use OpenSpec or Spec Kit to
plan the work.

This table is from December 2026, and is based on what each project says about itself. If a line is wrong, please open
an issue.

## What a package is

A text in this language is called a **package**. A package holds the things a product stores, the actors, what
each actor does step by step, who may do what with which thing, and statements in prose that a checker tries on
a build.

A package makes claims about a build. `grammar/meaning.txt` lists them. A check can refute a claim. A check can
never prove one. A build that is checked gets one of three results:

- **refuted**: one or more claims are refuted.
- **passed**: every claim was covered by one or more checks, and no check refuted it. This is a record of the
  checks that ran. It does not say that the claims are true.
- **not checked**: every other case. This includes a build where only some claims were checked.

No build is called correct. What a package does not state is the choice of the one who makes the build. So a build
can have more features than the package says. One limit stays: the data that the package describes changes only
through a flow of the package.

## What is here

| Path | What it is |
| --- | --- |
| `grammar/notation.txt` | How a package is written as text, and how to read the grammar. Read this before the other files in `grammar/`. |
| `grammar/grammar.txt` | The productions: the form of a package |
| `grammar/vocabulary.txt` | The fixed lists of words |
| `grammar/rules.txt` | 26 numbered tests on a package. A program can answer each one from the text. |
| `grammar/meaning.txt` | 23 numbered sentences: what a build holds, the two moves that change it, and what a package claims |
| `grammar/proposed.txt` | Parts that are not in the language yet, and what each one still needs |
| `grammar/proposed-vocabulary.txt` | Word lists for the proposed parts |
| `book/` | Teaches the language, in nine short chapters |
| `check/` | The tool that reads a package and says if it is valid |
| `examples/right/` | Valid packages |
| `examples/wrong/` | Packages that are not valid. The first line of each names what it fails. |

The grammar is written in Pāṇini-Backus form: productions, and numbered rules.

## A small package

```
idea "A person keeps one note."

platform web
  form website

person writer
  identity not-known
  uses web

thing note
  field body text

access writer creates note

flow write
  starter writer
  step save
    creates note
  end done
```

## Check a package

You need Rust (`cargo`). The tool uses no other library.

```
cargo install --path check
check my.package
```

It prints `my.package: valid`, or one line for each problem: the file, the line, the rule and one sentence.

```
my.package:14: R8 "writer" is not a known party
```

`FORM` in place of a rule means that the text does not have the form in `notation.txt` and `grammar.txt`. The exit
code is 0 when all packages are valid, 1 when one or more are not, and 2 when a file cannot be read.

`check` reads only the package. It never looks at a build.

## What is not here

Skills, files for coding agents and other tools are not part of this repo. The people who use the
language make them.

## Licence

MIT. See `LICENSE`.
