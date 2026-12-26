# 8. From a package to a build

## What is free

A build can do more than the package says. Nobody can list all the features of a product, and you need not try. A
button that gets dark, a sort order, a new setting: all free.

There is one limit. **The data that the package describes changes only through a flow of the package.** It is also
shown only through a step that reads it. So:

- The builder adds a colour setting: free. The package has no word about it.
- The builder adds "import tools from a file": refuted. It creates tools, and no flow of the package does that. When
  you want it, write the flow.

This is what makes the access rules worth something. Without it, an extra feature could go around them.

## The three results

| Result | When |
| --- | --- |
| **refuted** | A check saw that one or more claims are false |
| **passed** | Every claim was checked, and no check saw a fault |
| **not checked** | Everything else |

"Passed" is a record of the checks that ran. It is not a proof. No build is called correct.

A verifier uses the product from the outside, so it cannot see all of the stored data. For "passed", tests inside
the build must run too.

## What a package does not promise

A flow says what may happen, and what is true when it does. It does not say that it happens. "The clock marks late
loans" is refuted by a build that marks a wrong loan. It is not refuted by a build whose clock never runs. When
this matters, write a statement:

```
statement the-clock-does-run about mark-late-loans
  given "A loan that is agreed was due yesterday, and it is 08:10."
  do "The borrower looks at the loan."
  refuted-when "The loan is not marked as late."
  checked-by build
```

## What the language cannot say yet

Version 1 has no way to write these exactly. Use a statement.

- "or" inside one line. Often two flows, or two access rules, do the same job.
- Multiply, divide and round.
- The order of a list.
- Calendar months and weekdays.
- A value that is worked out when it is read, such as a balance.
- How fast, how many at once, how often it may fail.

`grammar/proposed.txt` has the full list, and says what each one needs before it can come in.

`grammar/meaning.txt` says exactly what every line claims. When this book and that file do not agree, the file is
right.

Next: [9. Write your own](9-write-your-own.md)
