# prodstead-spec

A language for writing what a software product is, before any code exists.

A text in this language is called a **package**. A package is a list of statements that its owner finds enough
to define the product. Each statement says what would refute it. A build is correct when no statement is
refuted. A coding agent decides everything that the package does not say.

**Status: version 1, draft. Not published.**

## What is here

| Path | What it is |
| --- | --- |
| `grammar/notation.txt` | How to read the grammar. Read this first. |
| `grammar/grammar.txt` | The productions: what a package is made of |
| `grammar/vocabulary.txt` | The fixed lists of words, each with its meaning |
| `grammar/rules.txt` | The numbered rules: what a production cannot say |
| `grammar/proposed.txt` | Parts that are proposed and not yet agreed |

The grammar is written in Pāṇini-Backus form: productions, and numbered rules.

## What will be here

- **The book.** It teaches the language, with full packages that are right and packages that are wrong.
- **`check`.** A small tool that reads the grammar and says if a package is valid.

Nothing else belongs here. Skills, files for coding agents and other tools are made by the people who use the
language.

## Licence

MIT. See `LICENSE`.
