# Excalidraw

A drawing board in the browser, where shapes look drawn by hand and several people can draw together.

## In two minutes

- **A random number keeps each shape looking the same.** The hand-drawn lines are not stored. Each shape stores
  a number, its `seed`, and the lines are made from it, so they do not change each time they are drawn. [`packages/element/src/types.ts:71-73`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L71-L73)
- **A PNG can hold the whole drawing.** The export can put the drawing into the picture file. Open that PNG later, and
  the shapes can be edited again. [`packages/excalidraw/data/image.ts:73-90`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/image.ts#L73-L90)
- **The members of a room take turns to welcome a new one.** The one who is there the longest sends the drawing at
  once. Each next one waits half a second longer, and stays silent when somebody was faster.
  [`excalidraw-app/collab/joinAnswers.ts:21-41`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/joinAnswers.ts#L21-L41)
- **When two people change one shape at the same moment, the lower random number wins.** Every browser uses this rule
  alone, so all show the same result without asking a server. [`packages/excalidraw/data/reconcile.ts:37-41`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L37-L41)
- **An undo is a new change.** It gives the shape a new version, not its old one. So the others in the room get it like
  any other change. [`packages/history/src/history.ts:29-35`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L29-L35)
- **The place in the stack is a text, not a number in a list.** There is always room for one more key between two
  others, so one shape can move and the rest keep their keys. [`packages/element/src/fractionalIndex.ts:27-42`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/fractionalIndex.ts#L27-L42)

## The product in one picture

```mermaid
flowchart LR
  editor["Editor"] -->|"onChange: all shapes"| app["App"]
  app -->|"updateScene"| editor
  app -->|"when alone"| local["Local storage"]
  app -->|"when in a room"| room["Room client"]
  room -->|"merged shapes"| editor
  room <-->|"changes, about 30 a second"| relay["Collaboration server"]
  room <-->|"every 20 seconds"| fire["Firestore"]
```

The first five boxes run in the browser. The two servers get the shapes only in encrypted form.
The places in the code are in `docs/hld.md`, section 4.

## Read more

| File | For whom | Worth opening for |
|---|---|---|
| [User flows](docs/user-flows.md) | Product people, designers, testers | What happens to your own drawing when you join a room |
| [High-level design](docs/hld.md) | Architects | Why the servers never merge anything |
| [Low-level design](docs/lld.md) | Engineers who will change the code | One rectangle, from the pointer to the other members |
| [product.package](product.package) | People and AI agents who want the product as an exact text | 22 flows in one file, with four statements to test |
| [Questions](questions.md) | The people who work on Excalidraw | Five points, such as a broken link that empties the canvas |
| [Evidence](evidence.md) | Everybody who wants to check us | A line of code for each fact in the package |

## What it covers

Read: drawing and editing, saving and opening files, the copy in the browser, live collaboration, sharing by link,
export to PNG and SVG, and the main functions of the npm package.

Not read, or only named: the shape library, charts and Mermaid import, AI features, flowchart keys, search, fonts,
phone layout, most of the 104 actions, the code of the collaboration server (it is another repo), and Excalidraw+.

We read the code. Later, the package was compared with a running Excalidraw, without the
live rooms, and corrected. [evidence.md](evidence.md) says what was compared.

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`c2afe49b0c37`](https://github.com/excalidraw/excalidraw/tree/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c) of 2026-12-22. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Excalidraw project, and the project did not review it. The product
  is at [excalidraw/excalidraw](https://github.com/excalidraw/excalidraw). The lines of code that are quoted here are from it. MIT License, Copyright (c) 2020 Excalidraw.
