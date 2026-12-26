# prodstead-spec

A language for writing what a software product is, before any code exists.

A text in this language is called a **package**. A package holds the things a product stores, the actors, what
each actor does step by step, who may do what with which thing, and statements in prose that a checker tries on
a build.

A package makes claims about a build. `grammar/meaning.txt` lists them. A check can refute a claim. A check can
never prove one. A build that is checked gets one of three results:

- **refuted**: one or more claims are refuted.
- **passed**: every claim was covered by one or more checks, and no check refuted it. This is a record of the
  checks that ran. It does not say that the claims are true.
- **not checked**: every other case. This includes a build where only some claims were checked.

No build is called correct. What a package does not state is the choice of the one who makes the build.

**Status: version 1, draft 7. Not published.**

## What is here

| Path | What it is |
| --- | --- |
| `grammar/notation.txt` | How a package is written as text, and how to read the grammar. Read this first. |
| `grammar/grammar.txt` | The productions: the form of a package |
| `grammar/vocabulary.txt` | The fixed lists of words |
| `grammar/rules.txt` | 26 numbered tests on a package. A program can answer each one from the text. |
| `grammar/meaning.txt` | 23 numbered sentences: what a build holds, the two moves that change it, and what a package claims |
| `grammar/proposed.txt` | Parts that are not in the language yet, and what each one still needs |
| `grammar/proposed-vocabulary.txt` | Word lists for the proposed parts |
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

## What will be here

- **The book.** It teaches the language, with more packages that are right and wrong.

Nothing else belongs here. Skills, files for coding agents and other tools are made by the people who use the
language.

## Licence

MIT. See `LICENSE`.
