# 1. A package

Software exists in two forms. One is the idea of what it is. The other is the code that runs.

A **package** is the first form, written so that it can be tested. It is a list of claims about a product. You
decide which claims you need. When a build fulfils all of them, it is good enough for you. What you did not write
is the choice of the one who makes the build.

So before you write a line, ask one question: **if a build did not do this, would I send it back?** If yes, write
it. If no, leave it out.

## The smallest package

```package
idea "A person keeps one note."

platform web
  form website

person writer
  identity known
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

It has six kinds of parts:

| Part | What it says |
| --- | --- |
| `idea` | What the product is for. It is for the reader, and claims nothing. |
| `platform` | Where people or programs meet the product |
| `person` | One kind of actor. An actor starts flows. The others are `program`, `agent`, `clock` and `watch` (chapter 3). |
| `thing` | What the product stores |
| `access` | Who may do what with which thing |
| `flow` | What one actor does, step by step |

There are two more: `list` (chapter 2) and `statement` (chapter 7).

A package names no screen, no button, no provider and no programming language.

## How it is written

- One line is one part. The first word says what kind of part it is.
- Two spaces more at the start mean "this belongs to the line above".
- A name has small letters, digits and hyphens: `skip-a-day`.
- These words are taken, so nothing can have them as its name: `state`, `starter`, `done`, `product`, `yes`, `no`,
  `nothing`, `asked`, `before`, `now`, `today`. For a state that means "done", use `finished`.
- Prose stands in double quotes, on one line.
- `--` starts a comment.

You choose the order of the parts. Only the order of the steps in a flow has a meaning.

- Every flow has an `end` line. When there is nothing to say, it is `end done`.

## The idea and the platforms

The idea can say more, also only for the reader:

```part
idea "Neighbours lend their tools to each other, and everyone knows who has what."
  who "People who live in one street."
  outcome "A tool comes back to its owner, and nobody has to ask around for it."
  will-not-do "It does not take payments."
```

A platform has one of these forms: `website`, `installable-web-app`, `native-app`, `desktop-app`,
`command-line-tool`, `library`, `service-with-no-screens`, `inside-a-host-product`, `software-on-a-device`.
`grammar/vocabulary.txt` says what each one is. Programs usually use a `service-with-no-screens`.

## Check it

```
check my.package
```

The tool says `valid`, or it names the line and the rule. Here is a package that is not valid:

```package wrong R23
idea "A person keeps one note."

platform web
  form website

person writer
  identity known
  uses web

thing note
  field body text

flow write
  starter writer
  step save
    creates note
  end done
```

```
note.package:16: R23 no access rule says "writer creates note"
```

All the rules are in `grammar/rules.txt`.

`check` looks only at the package. "Valid" means that the package is well written. It does not mean that it is what
you want, or that a build does it.

## The example of this book

The next chapters show parts of one package: neighbours who lend tools to each other. The whole package is in
`examples/right/tool-shelf.package`. Keep it open beside the book.

Next: [2. Things](2-things.md)
