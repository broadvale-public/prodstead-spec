---
name: verify-build
description: Compares a running product with its package in the prodstead-spec language, and says which claims the build breaks. Writes the small adapter that the tool verify needs. Use it when somebody asks if a build still does what the package says, or to correct a package that was written from code.
---

# Compare a build with its package

`check` says that a package is well formed. Only a running build can show that it is true. You write an **adapter** for the
product, run the tool `verify`, and find out for each difference who is wrong: the build or the package.

"The root" below is the folder two levels above this file. Read `verify/README.md` in the root first: it has the
messages. `samples/memos/verify/` is a whole example.

## Before you start

- You need a valid package. When there is none, use the skill `read-repo` first.
- **Never use a build with real data or real people.** The tool creates, changes and removes a lot.
- **Code that is not from the user runs only in a container.** Build it there, and run it in a network without internet
  (`docker network create --internal`). Give it no folder of the user, no key and no token.
- Do not change the source of the product to make a check pass.

## Step 1. Start the product

Find out how it is built and started. Use a new, empty database for each run. Turn off what would stop many requests, such as
a limit for each minute, only with a setting of the product, and write that down. Remove what you started at the end.

## Step 2. Write the adapter

1. **Store.** Map each thing and each member of the package to the database. Read the database directly, because the
   API may hide something. Read all of it in one transaction. When the product keeps a value only after the first change, give the
   start value.
2. **People.** Make at least three persons of each known party, so that one can touch what belongs to another. A person who can
   also act as another party stands under both. When the product has only one user, say that nobody could touch what belongs to another.
3. **Steps.** When a page gives no reply, `done` means that the page did not refuse and showed no error. Ask through the same way in that the package means: the API, the page or the command. Send what was asked and picked, also
   when you know that it must be refused. **Never check in the adapter what the build must check.**
4. **Gave.** Take it from the reply. Do not fill in from the database what the reply did not say.
5. **Others.** Look into `evidence.md` for ways in that have no flow, and that touch the data of the package. These find the most.
6. **What starts by itself.** A clock or a timer must not run between two requests, or its change is blamed on the wrong step. Stop
   it, hold it back, or let it run only when `verify` asks for that step. Only when nothing else works, load a small file into the
   process of the product that lets a timer run out early. It must change no code.
7. **What cannot be sent.** When the product cannot be asked for a pick, answer `skip`. When one request does the work of two flows, ask
   for the one whose conditions are true, and skip the other.
8. **Programs outside.** When the product calls another program or service, play it: a small program that gives the same kind of
   answers. Then write down what this cannot show.
9. **When the product chooses.** Sometimes the product, and not the asker, picks the instance, or decides which flow a request is. Ask
   only when there is one choice, or put the request under `others`, where any step of this party may explain it.
10. **Pairs that seldom meet.** A code must meet its team, and an address its share. Give a few fixed `values`, and keep few instances
    of each thing.
11. **Statements.** Write one check for each statement that a program can try. For the others, `refuted` is `null`.

Keep the adapter small, and use only what comes with the language when you can.

## Step 3. Run it

Start with 200 requests and correct the adapter. Then run 2000 or more, with three seeds that you did not use while you corrected things. Look at four things:

- **Is each step covered?** One under NOT CHECKED means that the build always refused it, or that the adapter asks wrongly.
- **How many requests were skipped?** When it is a large part, make the adapter choose better values, or make more requests.
- **Do the notes make sense?** "The package allows it, and the build refused" many times is often a mistake in the adapter, or a
  condition that the package misses.
- **Is the adapter honest?** A step that never fails may be one that you do not really ask for.

## Step 4. Say who is wrong

For each refuted claim, read the code at the place in `evidence.md`, and ask in this order:

1. Is the adapter wrong? Correct it.
2. Is the package wrong about what the code does? Correct the package and the evidence, and run `check` again.
3. Is it something that the language cannot say? Put it into `evidence.md` under "Nearly exact".
4. Does the build do what nobody can want? Then it is a fault in the build. Put it into `questions.md`, with "Seen by: a run".

Never make a package weaker only so that nothing is refuted. An access line without `when` allows everything.

## Step 5. See if it can find a fault

A verifier that finds nothing can be blind. Copy the source, and plant one small fault in each of three copies: a check of rights
that is gone, a value that is stored wrongly, something that stays after a removal. Run each one. Each must be refuted. When one
is not, find out why: the product may check twice, or your adapter never comes there. First look if the step that the fault touches
was asked for at all, with the values that show the fault.

## Your answer

Say how many claims were refuted, not refuted and not checked. Name each difference, and who was wrong. Say what the adapter does not
reach, and which planted faults were found. Do not say that the build is correct.
