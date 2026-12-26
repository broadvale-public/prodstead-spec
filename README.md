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

**Status: version 1, draft 6. Not published.**

## What is here

| Path | What it is |
| --- | --- |
| `grammar/notation.txt` | How a package is written as text, and how to read the grammar. Read this first. |
| `grammar/grammar.txt` | The productions: the form of a package |
| `grammar/vocabulary.txt` | The fixed lists of words |
| `grammar/rules.txt` | 24 numbered tests on a package. A program can answer each one from the text. |
| `grammar/meaning.txt` | 23 numbered sentences: what a build holds, the two moves that change it, and what a package claims |
| `grammar/proposed.txt` | Parts that are not in the language yet, and what each one still needs |
| `grammar/proposed-vocabulary.txt` | Word lists for the proposed parts |
| `examples/right/` | Valid packages |
| `examples/wrong/` | Packages that are not valid. The first line of each names what it fails. |

The grammar is written in Pāṇini-Backus form: productions, and numbered rules.

## A small package

```
idea "A person keeps one note."

platform web
  form website

person writer
  identity not-signed-in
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

## What will be here

- **The book.** It teaches the language, with more packages that are right and wrong.
- **`check`.** A small tool that reads a package and says if it is valid.

Nothing else belongs here. Skills, files for coding agents and other tools are made by the people who use the
language.

## Licence

MIT. See `LICENSE`.
