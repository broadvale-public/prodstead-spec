# prodstead-spec

Two things that work together:

1. **Skills that read a repo and write its documents**: user flows, high-level design, low-level design, and security with
   a list of what to test. With diagrams, and with the file and line for each fact.
2. **A language for writing what a software product is**, exactly enough that a check can say "this build breaks it".

**Status: version 1, draft 7. It can still change.** New here? Read this page, and then
[chapter 1 of the book](book/1-a-package.md).

## See it first

We used the skills on five famous open source products. Open one, no install needed:

| Sample | What it is | A question it answers | Documents |
| --- | --- | --- | --- |
| **[Excalidraw](samples/excalidraw/README.md)** | A drawing board for several people | When two people change one shape at the same moment, who wins? | [flows](samples/excalidraw/docs/user-flows.md) · [HLD](samples/excalidraw/docs/hld.md) · [LLD](samples/excalidraw/docs/lld.md) · [questions](samples/excalidraw/questions.md) |
| **[Uptime Kuma](samples/uptime-kuma/README.md)** | Checks your websites and tells you when one is down | When do you get a message, and when does it stay quiet? | [flows](samples/uptime-kuma/docs/user-flows.md) · [HLD](samples/uptime-kuma/docs/hld.md) · [LLD](samples/uptime-kuma/docs/lld.md) · [questions](samples/uptime-kuma/questions.md) |
| **[Ollama](samples/ollama/README.md)** | Runs AI models on your own computer | When the memory is full, which model leaves first? | [flows](samples/ollama/docs/user-flows.md) · [HLD](samples/ollama/docs/hld.md) · [LLD](samples/ollama/docs/lld.md) · [questions](samples/ollama/questions.md) |
| **[Umami](samples/umami/README.md)** | Counts the visits of a website, without a cookie | How does it know the same visitor again? | [flows](samples/umami/docs/user-flows.md) · [HLD](samples/umami/docs/hld.md) · [LLD](samples/umami/docs/lld.md) · [questions](samples/umami/questions.md) |
| **[Memos](samples/memos/README.md)** | Short notes on your own server | What happens to a note that you write without a network? | [flows](samples/memos/docs/user-flows.md) · [HLD](samples/memos/docs/hld.md) · [LLD](samples/memos/docs/lld.md) · [questions](samples/memos/questions.md) |

Each fact has a link to the line of code on GitHub. HLD is the high-level design, LLD the low-level design.

There is no security document in the samples. It says what to test first, so it could help an attacker. Make it for your own
product, and keep it private.

## Get documents for a repo that you have

In Claude Code:

```
/plugin install prodstead-spec --marketplace broadvale-public/prodstead-spec
```

Then open your repo and ask: "Read this repo and write its documents."

With another coding agent, clone this repo, and tell the agent to follow `skills/read-repo/SKILL.md` and then
`skills/write-docs/SKILL.md`. You need Python 3, and Rust (`cargo`) to check the package.

You get a folder `.prodstead/` in your repo. It is not in git until you decide it.

| File | For | What it answers |
| --- | --- | --- |
| `docs/user-flows.md` | Product owner, UX designer | What can each user do, and what happens then? |
| `docs/hld.md` | Architect, head of technology | What are the big parts, and what is hard to change? |
| `docs/lld.md` | Staff engineers | Where do I make a change, and what will it break? |
| `docs/security.md` | Security staff, testers | What must be protected, who can reach it, what do I test first? |
| `questions.md` | You | Where does the product disagree with itself? |
| `product.package` | You and your agents | What is this product, exactly? |

- The skills only read. They do not run your product.
- A small script checks that each file and line exists, and that the words quoted as evidence stand there. It cannot know
  if a sentence is true. Read a document before you trust it.
- The security document says what to test. It does not say that the product is secure, and it does not look for known
  holes in libraries. Your security tools do that.
- To get a document for another reader, add one outline to `skills/write-docs/documents/`.

The rest of this page is about the language.

## Who the language is for

You build a product with AI coding agents, alone or in a small team. The agents write more code than you can read.
You need to say exactly what must be true about the product, and later ask: **does this build break anything I
said?**

## Why use the language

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

- **You want a way of working for your coding agent today.** The language and the skills describe a
  product. They have no commands for planning, no tasks and no form for a change of a package.
- **You want a test tool that works at once.** [`verify`](verify/README.md) compares a build with its package, but somebody
  must first write a small adapter for the product. It is new, and was tried on few products.
- **The hard part of the product is not in its data and flows**, such as a game, a video tool, or a page where only the
  look matters.
- **You need something that many people have used.** This is a draft. We wrote packages for five open source products
  to test the language. No product has been built from a package yet.

## Other projects

They are good, and one of them may fit you better.

| Project | What it is | Use it, and not this, when |
| --- | --- | --- |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Requirements and scenarios in Markdown, and a way to propose, make and archive each change | You have a code base and want your agent to agree with you on each change before it writes code |
| [Spec Kit](https://github.com/github/spec-kit) | Ready processes for a coding agent: from a spec to a plan, to tasks, to code, and others for bugs and ideas | You want a guided way from an idea to code, and prose is exact enough |
| [Kiro](https://kiro.dev) | A coding agent, in an editor, a terminal and the web. It makes requirements, a design and tasks before the code, and can turn requirements into tests with random inputs | You want all of this in one product, and the tests made for you |
| [Allium](https://github.com/juxt/allium) | A language for behaviour, with a checker, and skills that write a spec from code, make tests from it, and find where the two differ. **The nearest to this one.** | You want your agent to write tests from your spec |
| [Gherkin](https://cucumber.io/docs/gherkin/) | Examples as given, when, then, which Cucumber runs as tests | A set of examples says enough, and you want to run them |
| [Quint](https://github.com/quint-co/quint), [TLA+](https://lamport.azurewebsites.net/tla/tla.html), [Alloy](https://alloytools.org) | Languages with tools that search a design for a state that breaks a rule. Quint can also test the code against the design. | The hard part is the design itself, such as many machines that must agree |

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
| [`verify/`](verify/README.md) | The tool that compares a running build with a package. Its code is in `check/`. |
| `skills/` | `read-repo` writes a package from a repo. `write-docs` writes the documents. `verify-build` compares a package with a running build. |
| `samples/` | What the skills wrote for five open source products |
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

The language does not depend on the skills. You can use it alone, and write your own skills for it.

## Compare a build with its package

```
cargo run --release --manifest-path check/Cargo.toml --bin verify -- my.package --requests 2000 -- python3 adapter.py
```

`verify` makes random requests to a running build, as every kind of person in the package. After each one it looks at the data
before and after, and says which claim the build breaks. The adapter knows your product; the skill `verify-build` writes it with
you. [verify/README.md](verify/README.md) says how it works.

We tried it on [Memos](samples/memos/verify). Our package was valid, and still wrong in five places. After we corrected it, `verify`
found nothing in Memos itself, and it found each of ten faults that we planted in copies of Memos.
We did the same for [Uptime Kuma](samples/uptime-kuma/verify), [Umami](samples/umami/verify), [Ollama](samples/ollama/verify) without
a real model, and [Excalidraw](samples/excalidraw/verify) in a real browser. Each time our package was valid and wrong in some places, and it is corrected now. The runs also
showed places where the product itself may do something that nobody wants. They are in the `questions.md` of each sample, with
"Seen by: a run".

## Licence

MIT. See `LICENSE`.
