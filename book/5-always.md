# 5. What is always true

A `requires` line guards one step of one flow. Some things must hold whatever happens. Write these in the thing.

## `always`

```part
  always loan.due > loan.asked-on
```

This is true for every loan, after every change, from every flow. A step that would break it does not happen.

`now` and `today` cannot stand here. Time passes without a change of the data, so such a line would become false
when nobody did anything.

## `unique`

```part
  unique owner title
```

No two tools have the same owner **and** the same title. Two owners can each have a "Drill". For two things that
are each unique, write two lines.

## Counting

```part
  always count loan as l <= 1
    where l.what = tool
    where l.state = agreed
```

Read it so: count the loans, call each one `l`, and take only those where both lines are true. The result is at most
one. So no tool is lent to two people.

The left side of a `where` line can also be the instance itself: `where loan.state = agreed` in the thing `loan`. Then
nothing is counted for a loan that is not agreed.

`count-other` leaves out the instance itself. Two bookings of one room never overlap:

```part bookings
  always count-other booking as b = 0
    where b.room-booked = booking.room-booked
    where b.from < booking.until
    where b.until > booking.from
```

`sum` adds up a member. The shares of an expense make its amount:

```part shared-costs
  always sum share as s of part = expense.amount
    where s.expense-of = expense
```

A count, a sum and their `where` lines can also stand in `when`, `requires`, `ensures` and `end` lines.

## "Never" is a count of zero

There is no word for "not both". Say that the number of bad ones is zero. An example: "a paste that has an end does
not end before it starts".

```
always count paste as p = 0
  where p.ends <= p.starts
```

A comparison with `nothing` is never true for `<` and its family. So a paste without an end is not counted, and that
is what you want.

With `=`, two sides that are both `nothing` are the same. In a `unique` line it is different: instances that hold
`nothing` there never clash.

## Which one to use?

| The sentence | Where it goes |
| --- | --- |
| "To cancel, there must be one hour left." | `requires`, in that flow |
| "Only the owner may ever change it." | `access`, with `when` |
| "It is never below zero." | `always` |
| "No two are the same." | `unique` |

When it must hold for every way that leads there, do not put it in `requires`.

Next: [6. Many at once, and time](6-many-and-time.md)
