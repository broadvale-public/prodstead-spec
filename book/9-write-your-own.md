# 9. Write your own

## In this order

1. **The idea.** One sentence. Add what the product will not do. That line saves the most talk later.
2. **The actors.** Who starts something? Do not forget the clock and the watch.
3. **The flows, only by name.** For each actor, what do they come to do? Stop when the list is enough for you.
4. **The things.** Only what the flows need.
5. **The steps.** Run `check` now, and after each flow.
6. **Access.** `check` tells you which rules are missing. You decide the `when` lines. `check` cannot know them.
7. **`always` and `unique`.** Ask: "what would be a disaster?"
8. **Statements.** For what is left.

## Then read it as an enemy

A valid package can still allow what you do not want. Take each flow and try to build the worst product that fulfils
every line. These are the holes that people leave most often:

| The hole | What closes it |
| --- | --- |
| Anyone can change anything. The access rule has no `when`. | `when tool.owner = starter` |
| Two things in a step do not belong together | `requires loan.what = tool` |
| The value that the user typed is not stored | `ensures tool.title = asked.title` |
| A new instance belongs to nobody | `ensures tool.owner = starter` |
| Pressing twice does it twice | `once`, a state that changes, or `unique` |
| A thing can never be removed, because others point at it | `removes-each` |
| A limit stands in one flow, and another flow has no limit | Move it to `access` or `always` |

An example. This package is valid, and it is wrong:

```package
idea "A person keeps private notes."

platform web
  form website

person writer
  identity known
  uses web

thing note
  field body text
  link owner to writer one

access writer creates note
access writer reads note

flow write
  starter writer
  step save
    creates note
  end done

flow look
  starter writer
  step look
    reads note
  end done
```

Every writer can read every note. A new note can belong to another person, and its text can be anything. This one says
what was meant:

```package
idea "A person keeps private notes."

platform web
  form website

person writer
  identity known
  uses web

thing note
  field body text
  link owner to writer one

access writer creates note
  when note.owner = starter
access writer reads note
  when note.owner = starter

flow write
  starter writer
  step save
    asks body text
    creates note
    ensures note.owner = starter
    ensures note.body = asked.body
  end done

flow look
  starter writer
  step look
    reads note
  end done
```

## When to stop

Read each line and ask the question of chapter 1: if a build did not do this, would I send it back? Remove the lines
where the answer is no. When nothing is left to add and nothing is left to remove, the package is done.

More packages are in `examples/right/`.
