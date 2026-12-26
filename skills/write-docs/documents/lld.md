# Low-level design

**Reader:** the staff software engineer and the staff data engineer. They will change this code next week.

**The question behind all others:** where do I make a change, and what will it break?

## Sections

1. **The map of the code.** The folders that matter, what belongs in each, and which way the dependencies go.
2. **One request from start to end.** The most usual one, through every layer, with the place of each.
3. **The modules.** For each important one: its job, what it offers to others, and what it uses.
4. **The data.** Each stored thing: its members, its links, what is unique, what the database itself makes sure of, and
   what only the code makes sure of.
5. **The states**, also when a date or a flag holds them, and the only places in the code that change them.
6. **What must happen together.** Where there is a transaction. Where there is none, although several writes belong
   together.
7. **Two at the same time.** What happens when two users change the same instance at the same moment.
8. **The algorithms** that are not obvious: what goes in, what comes out, and the special cases.
9. **How errors travel**, from where they happen to what the user and the log see.
10. **The conventions of this code**, that a new change should follow. Show one good example of each.
11. **Where to change what.** For two or three changes that a product of this kind needs often, such as a new field: the
    files in the right order. Take them from a change in the history of the repo when there is one.
12. **The tests.** What they cover, what they do not cover, and how to run them.

## Diagrams

- Section 1: a `flowchart` of the main modules, with arrows for "uses".
- Section 2: a `sequenceDiagram` through the layers.
- Section 4: an `erDiagram`. Show the members that matter, and not all of them.
- Section 5: a `stateDiagram-v2` for each life with three states or more, or with a way back.
