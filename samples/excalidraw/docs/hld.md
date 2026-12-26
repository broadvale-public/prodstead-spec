# Excalidraw: high-level design

This document covers drawing and editing, saving and opening, live collaboration, sharing by link, and export. The
shape library, charts, AI features and Excalidraw+ are only named.

In short: almost all of the work happens in the browser. The servers pass messages on and keep encrypted data. They do
not merge anything. Each browser holds a full copy of the drawing, and all copies reach the same result because they
use the same rule for each shape.

## 1. The system in short

The product is a React component (the editor) and a small app around it, the one at excalidraw.com. The app adds
browser storage, rooms and shared links. The editor knows none of these. [`README.md:55`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L55), [`excalidraw-app/App.tsx:964`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L964)

## 2. What is around it

```mermaid
flowchart LR
  user["Person with a browser"] --> app["Excalidraw app"]
  app <-->|"encrypted messages"| relay["Collaboration server"]
  app <-->|"encrypted drawing of a room"| fire["Firestore"]
  app <-->|"encrypted pictures"| storage["Firebase Storage"]
  app <-->|"encrypted shared copy"| json["JSON store"]
  app <-->|"files"| disk["Disk of the person"]
```

[`excalidraw-app/collab/Collab.tsx:662-665`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L662-L665), [`excalidraw-app/data/firebase.ts:207`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L207),
[`excalidraw-app/data/firebase.ts:162-163`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L162-L163), [`excalidraw-app/data/index.ts:290`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L290), [`packages/excalidraw/data/json.ts:88`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/json.ts#L88)

| System | For what | When it does not answer |
|---|---|---|
| Collaboration server | Passes messages between the members of a room. Its code is in another repo. Not read | The app loads the drawing from Firestore, and goes on trying to connect. [`excalidraw-app/collab/Collab.tsx:670`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L670), [`excalidraw-app/collab/reconnectPacing.ts:8-14`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/reconnectPacing.ts#L8-L14) |
| Firestore | One document for each room, with the whole drawing | A dialog says it once, then a sign stays. The next change tries again. [`excalidraw-app/collab/Collab.tsx:382-402`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L382-L402) |
| Firebase Storage | The pictures of rooms and shared copies | A failed picture is noted, the others go on. See question 3. [`excalidraw-app/data/firebase.ts:159-171`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L159-L171) |
| JSON store | The shared copies | The person sees "Couldn't create shareable link." or "Importing from backend failed." [`excalidraw-app/data/index.ts:316-320`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L316-L320), [`excalidraw-app/data/index.ts:251-255`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L251-L255) |

The app also calls a library server, an AI server and Excalidraw+. They are not part of this document. [`.env.production:6-12`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/.env.production#L6-L12)

## 3. The parts

| Part | Task | Runs in | Holds data |
|---|---|---|---|
| App | Addresses, browser storage, dialogs, rooms | Browser | Settings of the page |
| Editor: `packages/excalidraw` | Tools, canvas, menus, files, export | Browser, inside the app or a host-app | The state of the screen |
| Shapes: `packages/element` | What a shape is, how it changes, the stacking order | Library | The list of shapes |
| History: `packages/history` | Undo and redo | Library | The undo and redo lists |
| Room client: `excalidraw-app/collab` | Connection, messages, merging, saving the room | Browser | Members, what was sent already |
| Local storage: `excalidraw-app/data/LocalData.ts` | The copy in the browser | Browser | `localStorage` and IndexedDB |

[`packages/element/src/Scene.ts:112`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/Scene.ts#L112), [`packages/history/src/history.ts:91`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L91), [`excalidraw-app/collab/Collab.tsx:152`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L152),
[`excalidraw-app/data/LocalData.ts:124`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L124)

## 4. How the parts talk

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

[`excalidraw-app/App.tsx:723-735`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L723-L735), [`excalidraw-app/collab/Collab.tsx:1140-1144`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1140-L1144),
[`packages/excalidraw/pointerBatcher.ts:37`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/pointerBatcher.ts#L37), [`excalidraw-app/collab/Collab.tsx:1357-1369`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1357-L1369)

All of these are calls inside one page, except the arrows to the server and to Firestore. The room client asks its
library for a web socket first, and for polling second. What the library then does: not read. [`excalidraw-app/collab/Collab.tsx:664`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L664)

## 5. The data

| Data | Where the right copy is | Other copies |
|---|---|---|
| Drawing, alone | `localStorage` of the browser | Memory of each tab. The newer time stamp wins. [`excalidraw-app/data/tabSync.ts:12-15`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/tabSync.ts#L12-L15) |
| Drawing, in a room | Firestore: "the source of truth for the scene" | Memory of each member. [`excalidraw-app/collab/Collab.tsx:1011-1013`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1011-L1013) |
| Pictures, alone | IndexedDB, in a database of their own | Memory. [`excalidraw-app/data/LocalData.ts:49`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L49) |
| Pictures, in a room | Firebase Storage | Memory of each member. [`excalidraw-app/collab/Collab.tsx:192`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L192) |
| Shared copy | JSON store, pictures in Firebase Storage | None, until somebody opens it. [`excalidraw-app/data/index.ts:302-305`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L302-L305) |

- A picture has the SHA-1 digest of its file as its name, unless the host gives another. The same file placed twice is
  stored once. [`packages/excalidraw/components/App.tsx:10564-10568`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10564-L10568), [`packages/excalidraw/data/blob.ts:265-271`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/blob.ts#L265-L271)
- While a person is in a room, saving into the browser stops, so the drawing from before stays there.
  [`excalidraw-app/collab/Collab.tsx:640`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L640)

## 6. Three flows that explain the design

### A shared copy

```mermaid
sequenceDiagram
  participant A as Browser A
  participant J as JSON store
  participant S as Firebase Storage
  participant B as Browser B
  A->>A: make a key, compress and encrypt
  A->>J: the encrypted drawing
  J-->>A: an id
  A->>S: the encrypted pictures
  A->>B: link with id and key (sent by the person)
  B->>J: the id only
  J-->>B: the encrypted drawing
  B->>B: decrypt with the key
```

The key stands in the address after the `#` sign. A browser does not send that part to a server. A comment in the code
gives this as the reason. [`excalidraw-app/data/index.ts:267-305`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L267-L305), [`excalidraw-app/data/index.ts:216-238`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L216-L238)

### Joining a room

```mermaid
sequenceDiagram
  participant N as New member
  participant R as Collaboration server
  participant O as Oldest member
  participant X as Other members
  N->>R: join the room
  R->>O: a new user came
  R->>X: a new user came
  O->>R: I answer this one
  R->>X: it is answered
  O->>R: the whole drawing, encrypted
  R->>N: the whole drawing, encrypted
```

Without turns, every member would send the whole drawing. So the member that is in the room the longest answers at
once. Each next one waits 500 ms longer, at most 2.5 seconds, and stays silent when somebody answered. After 5 seconds
without an answer, the new member loads the drawing from Firestore. A person who opens the link of a room where nobody is does
that at once. [`excalidraw-app/collab/joinAnswers.ts:21-41`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/joinAnswers.ts#L21-L41), [`excalidraw-app/collab/Portal.tsx:473-497`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Portal.tsx#L473-L497),
[`excalidraw-app/collab/Collab.tsx:718-721`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L718-L721), [`excalidraw-app/collab/Collab.tsx:930-945`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L930-L945)

### Two people change the same shape

```mermaid
sequenceDiagram
  participant A as Member A
  participant R as Collaboration server
  participant B as Member B
  Note over A,B: both have version 7 of a shape
  A->>A: make it red, version 8, random number 40
  B->>B: make it blue, version 8, random number 90
  A->>R: red, 8, 40
  B->>R: blue, 8, 90
  R->>B: red, 8, 40
  R->>A: blue, 8, 90
  Note over A,B: same version, lower number wins, both show red
```

The higher version wins. When the versions are equal, the lower random number wins. The whole shape wins, not one
property of it. Every member reaches the same result alone, and nobody has to ask the server.
[`packages/excalidraw/data/reconcile.ts:23-46`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L23-L46), [`packages/element/src/mutateElement.ts:145-146`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/mutateElement.ts#L145-L146)

## 7. How it runs

- The app is a set of static files. The Docker image builds them and puts them into nginx. [`Dockerfile:24-28`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/Dockerfile#L24-L28)
- The repo also has a setting for Vercel. [`vercel.json:75`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/vercel.json#L75)
- It can be installed, and works without a network after the first visit. Fonts, languages and rarely used parts are
  not loaded in advance. [`excalidraw-app/vite.config.mts:246-279`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/vite.config.mts#L246-L279)
- The addresses of all outside systems are fixed when the app is built. [`excalidraw-app/data/index.ts:38-39`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L38-L39)
- The editor is published to npm as `@excalidraw/excalidraw`. A push to the branch `release` publishes a test version
  with the tag `next`. [`.github/workflows/autorelease-excalidraw.yml:30`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/.github/workflows/autorelease-excalidraw.yml#L30)

## 8. When something fails

| What fails | What happens |
|---|---|
| Connection of a member | The page tries again: first after up to 10 seconds, then with pauses up to 30 seconds. A hidden tab waits longer, 28 seconds to 3 minutes. [`excalidraw-app/collab/reconnectPacing.ts:8-14`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/reconnectPacing.ts#L8-L14) |
| Messages lost meanwhile | After reconnecting, the member reads Firestore at once, and again about 25 seconds later. [`excalidraw-app/collab/Collab.tsx:672-686`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L672-L686) |
| One message lost | The whole drawing goes to the room at most every 20 seconds while somebody draws. [`excalidraw-app/collab/Collab.tsx:1343-1355`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1343-L1355) |
| Two members save at once | Each save is a transaction: read, merge, write. [`excalidraw-app/data/firebase.ts:209-241`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L209-L241) |
| Browser storage is full | A message stays until a save works again. [`excalidraw-app/data/LocalData.ts:99-107`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L99-L107) |

## 9. The decisions that shape it

- **Merge in the browser.** The server cannot read the drawing, so it cannot merge it. Probably the encryption is the
  main reason for this design. [`README.md:59`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L59)
- **One whole shape is the smallest thing that can win.** This keeps the rule short. The cost: when two people change
  different properties of one shape in the same moment, one change is lost. [`packages/excalidraw/data/reconcile.ts:94-99`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L94-L99)
- **The stacking order is a text in each shape**, not a place in a list. A shape moves without a change to the others.
  [`packages/element/src/fractionalIndex.ts:27-42`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/fractionalIndex.ts#L27-L42)
- **The editor knows no server.** The app gets all shapes by `onChange` and gives them back by `updateScene`.
  [`packages/excalidraw/types.ts:943`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/types.ts#L943)
- **Local first.** Alone, a person needs no server to draw, save or export. [`README.md:60`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L60)

## 10. Limits

Concluded from the code. Nobody measured it.

- **Size of a room's drawing.** The whole drawing is one Firestore document, read and written as a whole. The app knows
  the error of a document that is too long, and tells the person to save to a file. Probably this breaks first with ten
  times more shapes. [`excalidraw-app/collab/Collab.tsx:383-385`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L383-L385)
- **People in a room.** Each member sends up to about 30 messages a second while they move, and every other member gets
  them. Ten times more members make about a hundred times more traffic. [`packages/excalidraw/pointerBatcher.ts:76-79`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/pointerBatcher.ts#L76-L79)
- **Drawing alone.** The whole drawing is one `localStorage` value, written again at each save.
  [`excalidraw-app/data/LocalData.ts:90-93`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L90-L93)
- **Large pictures.** A PNG with a side above 4096 pixels is made in tiles, so that the page stays usable.
  [`packages/excalidraw/scene/tiledPng.ts:27-32`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/scene/tiledPng.ts#L27-L32)
