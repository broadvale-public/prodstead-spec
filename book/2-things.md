# 2. Things

A **thing** is what the product stores. The product stores many **instances** of it: `tool` is a thing, and the
drill of your neighbour is one instance.

## Fields

```part
thing tool
  field title text
  field shape one-of condition
  field details text optional
```

A field holds one value. These are the kinds:

| Kind | Holds |
| --- | --- |
| `text`, `text-any-case` | Characters. For the second, "News" and "news" are the same. |
| `number`, `money` | A number. All money in one package is in one currency. |
| `yes-or-no` | `yes` or `no` |
| `date`, `time`, `moment` | A day, a time of the day, or both together |
| `span` | A length of time |
| `file` | A file |
| `one-of` and a list | One item of that list |

A field always has a value, unless it says `optional`. Then it can hold `nothing`.

## Lists

A list is fixed. It is part of the product, and nobody changes it while the product runs.

```part
list condition
  item good "Works like new"
  item worn "Works, and looks old"
  item broken "Does not work"
```

Is it something that a user or an admin can add to? Then it is not a list. Make it a thing.

## Links

A link points from one instance to another one, or to a person, a program or an agent.

```part
  link what to tool one
  link borrower to neighbour one
```

The last word says how many: `one`, `one-or-none` or `many`.

Write a link on one side only. A loan points at its tool, so the tool needs no link to its loans.

A link never points at something that is gone. So a tool cannot be removed while a loan points at it, unless the
same step also removes the loan, or changes the link. Chapter 6 shows how.

`check` cannot warn you about this. For each `removes` line, look for the links that point at that thing.

## States

Use states when an instance moves through a life, and not every move is allowed.

```part
  state waiting start
  state agreed
  state refused
  state over
  change waiting to agreed
  change waiting to refused
  change agreed to over
```

A new loan is `waiting`. A refused loan stays refused for ever, because no `change` line leads out of it.

Do not use a state for something that is only a fact. "Late" is a `yes-or-no` field here, because a loan can be
agreed and late at the same time.

## What to leave out

Store what the product must know. Do not write ids, the time of the last change or indexes, unless a claim needs
them. The builder adds them.

Next: [3. Actors and access](3-actors-and-access.md)
