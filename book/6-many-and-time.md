# 6. Many at once, and time

## Each-lines

`reads tool` is about one tool, which the actor picks. An each-line is about every instance that fits.

```part
  step look
    reads-each loan as l
      where l.borrower = starter
      where l.state = agreed
```

All of them, and no other. When none fits, that is fine too. To show only some fields, name them after the alias:
`reads-each loan as l due late`.

There are four: `creates-each`, `reads-each`, `changes-each` and `removes-each`.

`removes-each` cleans up what points at a thing that goes away:

```part
  step remove
    asks sure yes-or-no
    removes tool
    removes-each loan as l
      where l.what = tool
    requires asked.sure = yes
    requires tool.state = free
```

Without it, a tool that was ever lent could never be removed, because its old loans point at it.

Do you want to keep the old loans? Then make the link `one-or-none`, and let the step set it to `nothing` with
`changes-each`.

An each-line does not leave out what the actor may not touch. When one of the instances has no access, the whole step
does not happen. So write the limit in a `where` line.

## Clocks

```part
clock morning
  at 08:00 Asia/Kolkata
```

```part
flow mark-late-loans
  starter morning
  step mark
    changes-each loan as l late
      where l.state = agreed
      where l.due < today
      ensures l.late = yes
```

`today` is a date and `now` is a moment. You can add a length of time: `now + 30 minutes`, `today - 7 days`.

A clock names its time zone. For `today` in other flows, the builder chooses the zone. When it matters, write a
statement, or use `now`, which is the same moment everywhere.

Data does not change because time passes. A loan does not become late at midnight. It becomes late when the clock
marks it. When it must be right at every moment, compare with `today` in the step that uses it.

## Watches

A watch starts a flow for an instance when something is true in the data:

```part stock
watch low-stock
  when item.in-stock < item.lowest
  when item.on-order = no
```

The flow must make one of these lines false. Otherwise the watch can start it again and again. Here the flow sets
`on-order` to `yes`:

```part stock
  step ask
    changes item on-order
    creates reorder
    requires item.on-order = no
    ensures item.on-order = yes
    ensures reorder.what = item
```

Next: [7. Statements and agents](7-statements-and-agents.md)
