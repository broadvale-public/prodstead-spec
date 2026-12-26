# 4. Flows

A **flow** says what one actor does, step by step. It says what happens to the data. It does not say which screen
shows it: that comes later, from the flows.

```part
flow ask-for-a-tool
  starter neighbour
  step look
    reads tool
  step ask
    asks until date
    creates loan
    requires tool.owner != starter
    requires asked.until > today
    requires asked.until <= today + 30 days
    ensures loan.what = tool
    ensures loan.borrower = starter
    ensures loan.asked-on = today
    ensures loan.due = asked.until
    ensures loan.late = no
  end loan.state = waiting
```

## The lines of a step

| Line | What it says |
| --- | --- |
| `asks` | The actor gives a value. Later lines of the step call it `asked.until`. |
| `finds` | The step tests this thing, and shows nothing of it |
| `reads` | The actor gets what the instance holds. With names after it, only these: `reads tool title shape` |
| `creates`, `changes`, `removes` | What happens to the data. `changes` names each member that changes. |
| `requires` | Must be true before. If not, the step does not happen. |
| `ensures` | Is true after |
| `once` | This step happens at most one time for the same instance |

`asks` takes the same kinds as a field, and can be `optional`. It cannot ask for an instance or a person. An instance
is picked by the lines `finds`, `reads`, `changes` and `removes`.

A length of time is a number with `seconds`, `minutes`, `hours` or `days`.

A step happens whole or not at all. Nobody ever sees half of it. So put two changes in one step when one without
the other would be wrong:

```part
  step agree
    changes loan state
    changes tool state
    requires loan.what = tool
    requires loan.state = waiting
    requires tool.state = free
    ensures loan.state = agreed
    ensures tool.state = lent
```

When a state changes, one `requires` line says the state before and one `ensures` line says the state after.

## Which instance?

Inside one flow, `tool` means the same tool in every step. In `ask-for-a-tool`, the neighbour picks a tool in the
step `look`. In the step `ask`, `tool` is still that one.

This has one trap. When two things in a flow belong together, you must say so. In the step `agree`, the line
`requires loan.what = tool` does it. Without it, a build could lend the ladder when you agreed to lend the drill,
and no claim would be broken.

## Say what you want to be true

What you do not say is free. If the step `ask` had no line `ensures loan.due = asked.until`, a build could store any
date. So after each `creates`, go through the fields and ask: "does it matter what is in it?"

## The old value

`before` gives the value before the step:

```part shared-costs
    ensures trip.spent = before trip.spent + expense.amount
```

A line can have one plus or one minus. Chapter 8 says what to do when this is not enough.

## The end

Every flow needs an `end`. It says what is true when the flow is done. Write `end done` when there is nothing to add.

## Two mistakes that `check` finds

A `requires` line is about the time before the step. So it cannot talk about something that the step creates:

```package wrong R16
idea "A person keeps notes."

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
    requires note.body != ""
  end done
```

Use `ensures` there, or ask for the value and test `asked.body`.

And an `ensures` line can only be about a member that the step changes:

```package wrong R18
idea "A person keeps notes."

platform web
  form website

person writer
  identity known
  uses web

thing note
  field title text
  field body text

access writer changes note

flow rename
  starter writer
  step rename
    changes note title
    ensures note.body = "empty"
  end done
```

Next: [5. What is always true](5-always.md)
