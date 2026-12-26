# User flows

**Reader:** the product owner, the UX designer, and a new person in the team. They may not read code.

**The question behind all others:** what can each kind of user do here, and what happens then?

## Sections

1. **The product in short.** What it is for, who uses it, where they meet it.
2. **The actors.** Each one, with what they come to do. Do not forget the clock, other programs and AI agents.
3. **All flows.** A table: the flow, who starts it, where it starts, what is different after it.
4. **The main flows, one by one.** Take the ones without which the product has no use. For each:
   - What the user sees and does, step by step.
   - What is stored or changed.
   - What can stop it, and what the user is told then.
   - What happens after it, also when the user is not there.
5. **The life of things.** For each thing that goes through a life, also when the code keeps it in a date or a flag: how it moves from one to the next, and who moves it.
6. **What the product does not let you do**, when a user would expect it.

## Diagrams

- Section 4: for each main flow, a `flowchart` from the user's side, with the choices and the ends that go wrong. Use the
  words of the user, and not the names of functions.
- Section 5: a `stateDiagram-v2` for each life with three states or more, or with a way back.

In this document, put the places in the code at the end of each section and not inside the sentences.
