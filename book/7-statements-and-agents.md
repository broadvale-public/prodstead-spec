# 7. Statements and agents

Flows and `always` lines are exact. Some claims cannot be written like that: "it is easy to see", "the answer is
polite", "it still works on a slow network". These are **statements**. They are prose, and a checker judges them.

```part
statement a-late-loan-is-easy-to-see about see-what-i-borrowed
  given "A neighbour has one loan that is late and two loans that are not."
  do "The neighbour looks at the loans on a phone."
  refuted-when "The late loan looks the same as the other two."
  checked-by verifier
```

- `given` is how things stand at the start.
- `do` is what the checker does.
- `refuted-when` is what the checker must see to say "this is wrong".
- `checked-by` is `verifier`, an agent that uses the product and never sees the code, or `build`, a test in the code.

`refuted-when` is the most important line. Write something that two people would see in the same way. "The page is not
nice" is a bad line. "The late loan looks the same as the other two" is a good one.

When a flow or an `always` line can say it, do not write a statement. An exact line is a claim about every
case. A statement is only about the case that it describes.

## Agents

An agent is an AI that works inside the product. You write what it may do, and how its work is judged.

```part
agent describer
  judged-by details-are-true
```

It has access rules and flows, like a person. They are its limits. This agent can change a tool, and only its details:

```part
flow describe
  starter describer
  step look
    reads tool title shape
  step write
    changes tool details
    requires tool.details = nothing
    ensures tool.details != nothing
```

An agent does not always give the same answer. So its statement runs over a list, and says how many must be good:

```part
statement details-are-true about describe
  given "A neighbour has the app open."
  over test-tools pass 3
  do "The neighbour adds a tool with the title of the item, and waits until the tool has details."
  refuted-when "The details say something about the tool that nobody can know from its title and condition."
  checked-by verifier
```

Put hard cases in the list. This one has a title that makes no sense.

When an agent may only propose, give the thing a state such as `proposed`, and let a flow of a person change it.

An agent outside the product, which calls it for somebody, is a `program`.

Next: [8. From a package to a build](8-from-a-package-to-a-build.md)
