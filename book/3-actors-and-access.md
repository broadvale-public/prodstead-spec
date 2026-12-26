# 3. Actors and access

Nothing happens in a product by itself. Something starts it. That is an **actor**. There are five kinds:

| Actor | What it is |
| --- | --- |
| `person` | A human |
| `program` | Another program that calls the product |
| `agent` | An AI agent that works inside the product |
| `clock` | A time of the day |
| `watch` | Something that becomes true in the stored data |

People often forget the last two. Ask: "what must happen when nobody is there?"

## Persons

```part
person neighbour
  identity known
  uses phone-app
```

`known` means that the product can tell one neighbour from another. It does not say how: a password, a code on the
phone, or only the device. When it matters how, write a statement (chapter 7).

`not-known` means that the product cannot tell them apart, such as visitors of a public page. A link cannot point at
such a person, because there is nobody to point at.

Make two persons only when they do different things. A borrower and an owner are the same neighbour on different
days, so there is one person here.

## Where persons come from

A flow cannot create, pick or remove a person. The package does not say how somebody becomes a neighbour or a doctor.
That is the choice of the builder.

Does your product need to control it, or to store something about a person? Then add a thing for it, with a link:

```
thing doctor-record
  field title text
  link doctor to physician one
```

Now a flow can create the record, pick it and remove it. Other things link to the record, not to the person.

## Programs

```part stock
platform stock-api
  form service-with-no-screens

program shop-system
  uses stock-api
```

A program has no `identity` line. The product can always tell one program from another.

## Access

```part
access neighbour changes tool
  when tool.owner = starter
```

`starter` is the one who started the flow. So this says: a neighbour may change only a tool that is their own.

- The four words are `creates`, `reads`, `changes` and `removes`.
- What no access line allows is not allowed.
- Two lines `when` in one rule mean "and": both must be true.
- Two rules mean "or": one is enough.

Here is the "or". The borrower may read a loan, and so may the owner of the tool:

```part
access neighbour reads loan
  when loan.borrower = starter
access neighbour reads loan
  when loan.what.owner = starter
```

`loan.what.owner` follows the links: from the loan to its tool, and from there to its owner.

Access is about a whole thing, not about one field. Is one field more secret than the others, such as the note of a
doctor? Put it in its own thing, with its own rules. When only one flow must show less, name the fields in its `reads`
line (chapter 4).

A clock and a watch have no access rules. What they do is only in their flows.

Next: [4. Flows](4-flows.md)
