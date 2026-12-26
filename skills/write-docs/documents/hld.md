# High-level design

**Reader:** the architect, the head of technology, and a senior engineer who joins.

**The question behind all others:** what are the big parts, why are they there, and what would be hard to change?

## Sections

1. **The system in short.** What it does, how big it is, and its shape in one sentence.
2. **What is around it.** The actors, and each system outside that it talks to: for what, in which direction, and what
   happens when that system does not answer.
3. **The parts.** Everything that runs or stores by itself. For each: its job, what it is built with, what it depends
   on, and whether it holds data.
4. **How the parts talk.** Each connection: who starts it, what goes over it, and if the caller waits.
5. **The data.** Which part owns which thing. Where the same data is kept two times, and which copy is right.
6. **The two or three flows that explain the design.** The ones that go through the most parts.
7. **How it runs.** Where each part runs, how it gets its settings, and how a new version goes out.
8. **When something fails.** For each part: what stops, what goes on, and what can be lost.
9. **The decisions that shape it.** What was chosen, what it makes easy, and what it makes hard. Say where the reason
   is written, or mark it as probable.
10. **The limits.** What breaks first when there is ten times more use or data. Say what you conclude it from.

## Diagrams

- Section 2: a `flowchart` with the product as one box, and what is around it.
- Section 3 and 4: a `flowchart` with the parts and the connections. Write on each arrow what goes over it.
- Section 6: a `sequenceDiagram` for each flow, between parts and not between functions.
