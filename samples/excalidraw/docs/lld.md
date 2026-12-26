# Excalidraw: low-level design

This document covers drawing and editing, saving and opening, live collaboration, sharing by link, and export. The
shape library, charts, AI features and Excalidraw+ are not in it.

In short: read `Scene` (the list of shapes), `Store` (what changed), and `Collab` (the room) first. The code calls a
shape an "element". Every change must raise the version of the shape, or neither the screen of the other members nor
the store of the room hears of it.

## 1. Map of the code

```mermaid
flowchart TD
  app["excalidraw-app"] --> editor["packages/excalidraw"]
  utils["packages/utils"] --> editor
  editor --> history["packages/history"]
  editor --> element["packages/element"]
  history --> element
  element --> index["packages/fractional-indexing"]
  element --> sloppy["packages/sloppy"]
  element --> common["packages/common"]
  common --> math["packages/math"]
```

Arrows mean "uses". Arrows that follow from others are left out. The lists are in the `package.json` of each package.

| Folder | What it does |
|---|---|
| `excalidraw-app` | The app: addresses, browser storage, rooms, shared links |
| `packages/excalidraw` | The React component, tools, actions, files, export |
| `packages/element` | Shapes: types, changes, order, how they are drawn |
| `packages/history` | Store, undo and redo |
| `packages/sloppy` | The hand-drawn lines |

## 2. One change from the pointer to the room

A person in a room draws a rectangle.

```mermaid
sequenceDiagram
  participant P as Pointer
  participant E as Editor (App.tsx)
  participant S as Scene
  participant T as Store
  participant H as History
  participant C as Collab
  P->>E: down
  E->>S: insert a new shape
  P->>E: move
  E->>S: change the shape, version goes up
  P->>E: up
  E->>T: schedule a capture
  E->>T: commit after the render
  T->>H: record what changed
  E->>C: onChange with all shapes
  C->>C: send only the changed ones
```

- Down: [`packages/excalidraw/components/App.tsx:8051`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L8051), [`packages/excalidraw/components/App.tsx:6955`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L6955)
- Change: [`packages/element/src/mutateElement.ts:145-147`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/mutateElement.ts#L145-L147)
- Up and capture: [`packages/excalidraw/components/App.tsx:10379`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10379)
- Commit and `onChange`: [`packages/excalidraw/components/App.tsx:4529-4540`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L4529-L4540)
- Record: [`packages/excalidraw/components/App.tsx:3886-3888`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L3886-L3888)
- To the room: [`excalidraw-app/App.tsx:728-730`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L728-L730), [`excalidraw-app/collab/Portal.tsx:343-353`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Portal.tsx#L343-L353)

`onChange` is called while the pointer still moves too. So the others see the shape grow.

## 3. The modules

| Module | Task | Main names | Good to know |
|---|---|---|---|
| `packages/excalidraw/components/App.tsx` | The editor | `handleCanvasPointerDown`, `syncActionResult`, `updateScene` | 11,483 lines. Parts are moved out into files with names like `App.selection.ts` |
| `packages/element/src/Scene.ts` | The list of shapes | `replaceAllElements`, `mutateElement` | Holds the deleted ones too |
| `packages/history/src/store.ts` | Finds what changed since the last time | `scheduleCapture`, `commit` | One commit after each render |
| `packages/history/src/history.ts` | Undo and redo | `record`, `undo`, `redo` | Holds differences, not copies |
| `packages/excalidraw/actions/manager.tsx` | Runs actions from menus and keys | `handleKeyDown`, `executeAction` | Two actions on one shortcut: none runs |
| `packages/excalidraw/data/reconcile.ts` | Merges two lists of shapes | `reconcileElements` | The room and the room store use the same function |
| `packages/excalidraw/data/restore.ts` | Repairs what comes from outside | `restoreElements`, `bumpElementVersions` | Used for files, storage and links |
| `packages/excalidraw/collabMessageFormat.ts` | The second message format | `encodeMessages`, `SentElements` | Sends differences of shapes |
| `excalidraw-app/collab/Collab.tsx` | The life of a room | `startCollaboration`, `stopCollaboration` | |
| `excalidraw-app/collab/Portal.tsx` | The socket | `open`, `broadcastScene` | |
| `excalidraw-app/data/firebase.ts` | The room store | `saveToFirebase`, `loadFromFirebase` | Loads the Firebase library when it is needed |
| `excalidraw-app/data/LocalData.ts` | The browser store | `save`, `pauseSave` | |

[`packages/excalidraw/actions/manager.tsx:114-119`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/manager.tsx#L114-L119), [`excalidraw-app/data/firebase.ts:224-230`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L224-L230),
[`excalidraw-app/data/firebase.ts:49-73`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L49-L73)

## 4. The data

```mermaid
erDiagram
  DRAWING ||--o{ SHAPE : holds
  PICTURE |o--o{ SHAPE : "is shown by"
  ROOM ||--|| DRAWING : shares
  ROOM ||--o{ MEMBER : has
  SHAPE {
    string id
    int version
    int versionNonce
    string index
    int seed
    boolean isDeleted
  }
  PICTURE {
    string id
    string mimeType
    string dataURL
    int lastRetrieved
  }
```

[`packages/element/src/types.ts:56-103`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L56-L103), [`excalidraw-app/data/FileManager.ts:102-103`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L102-L103),
[`packages/excalidraw/components/App.tsx:10612-10620`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10612-L10620)

- There is no database with tables. Alone: `localStorage` has the key `excalidraw` for the shapes and
  `excalidraw-state` for the settings. [`excalidraw-app/app_constants.ts:50-52`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L50-L52)
- Room: one document `scenes/<room id>` with `sceneVersion`, `iv` and `ciphertext`.
  [`excalidraw-app/data/firebase.ts:86-90`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L86-L90), [`excalidraw-app/data/firebase.ts:207`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L207)
- File: JSON with `type`, `version`, `source`, `elements`, `appState` and `files`. The JSON of a shared copy has no
  `files`. The pictures go separately. [`packages/excalidraw/data/json.ts:53-69`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/json.ts#L53-L69)
- For each setting of the screen, one table says if it goes to the browser, to a file and to the server.
  [`packages/excalidraw/appState.ts:215`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/appState.ts#L215)

## 5. The states

The life of a shape is one field, `isDeleted`. The diagram is in `docs/user-flows.md`, section 5. These places change it
in the part that we read:

- to deleted: the delete action. [`packages/excalidraw/actions/actionDeleteSelected.tsx:80`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L80)
- to deleted: repair of a text without words, or of shapes too small to see, when a drawing is loaded.
  [`packages/excalidraw/data/restore.ts:635-637`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/restore.ts#L635-L637), [`packages/excalidraw/data/restore.ts:1042-1051`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/restore.ts#L1042-L1051)
- both ways: undo and redo, which apply a stored difference. [`packages/history/src/history.ts:24-36`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L24-L36)
- both ways: a copy from another member. [`packages/excalidraw/data/reconcile.ts:94-100`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L94-L100)

Tools that remove shapes in other ways, such as the eraser, were not read.

## 6. What must happen together

- **Merge and save of a room.** `runTransaction` reads the stored drawing, decrypts it, merges it with the one of the
  member, and writes the result. [`excalidraw-app/data/firebase.ts:209-241`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L209-L241)
- **The drawing and the pictures of a shared copy** are two steps. First the drawing is sent, because its id is part of
  the path of the pictures. [`excalidraw-app/data/index.ts:290-305`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L290-L305)
- **Shapes and settings in the browser** are two writes, one after the other. The time stamp is written last.
  [`excalidraw-app/data/LocalData.ts:90-98`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L90-L98)

## 7. When two things happen at the same time

| What | What decides |
|---|---|
| Two members change one shape | Version, then the lower `versionNonce`. [`packages/excalidraw/data/reconcile.ts:37-41`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L37-L41) |
| A remote change of a shape that is just being drawn or resized here | The local one stays. [`packages/excalidraw/data/reconcile.ts:34-35`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L34-L35) |
| Two members put a shape at the same height in the stack | The id decides, then the doubled key is replaced. [`packages/element/src/fractionalIndex.ts:162-163`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/fractionalIndex.ts#L162-L163), [`packages/excalidraw/data/reconcile.ts:116-117`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L116-L117) |
| Two members save the room | The Firestore transaction. What it does on a conflict: not read. [`excalidraw-app/data/firebase.ts:209`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L209) |
| Two tabs of one browser | The newer time stamp. A tab looks when it gets the focus. [`excalidraw-app/data/tabSync.ts:12-15`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/tabSync.ts#L12-L15), [`excalidraw-app/App.tsx:668-678`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L668-L678) |
| Messages that take different times to decrypt | One queue keeps the order of arrival. [`excalidraw-app/collab/Collab.tsx:569-593`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L569-L593) |
| Ctrl+S twice | The second one does nothing while the first one runs. [`packages/excalidraw/actions/actionExport.tsx:285-288`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L285-L288) |

## 8. The algorithms worth knowing

**Merging** (`reconcileElements`). In: local shapes, remote shapes, the state of the screen. Out: one ordered list. For
each remote shape, take the winner. Then add the local shapes that the other side does not have. Then sort by the order
key. [`packages/excalidraw/data/reconcile.ts:75-120`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L75-L120)

**Order keys.** Each shape has a text key. A new key can be made between any two others, so putting a shape between two
others changes only that shape. [`packages/element/src/fractionalIndex.ts:27-42`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/fractionalIndex.ts#L27-L42)

**Undo in a room.** An entry holds the difference between before and after, not the whole drawing. Undo applies it to
the drawing as it is now, and the shape gets a new version. So for the other members, an undo is one more change.
Changes from others never go into the list. [`packages/history/src/history.ts:29-35`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L29-L35),
[`excalidraw-app/collab/Collab.tsx:1142`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1142)

**Entries that change nothing.** When another member changed things meanwhile, an undo can have no visible effect. Then
the next entry is used too, until something changes on the screen. [`packages/history/src/history.ts:192-238`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L192-L238)

**Differences on the wire.** For a shape that the room has already, only the changed properties are sent. For a line
that is still being drawn, only the new points are sent. A member that does not have the base version asks for the
whole shape. [`packages/excalidraw/collabMessageFormat.ts:14-27`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/collabMessageFormat.ts#L14-L27), [`packages/excalidraw/collabMessageFormat.ts:220-221`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/collabMessageFormat.ts#L220-L221),
[`excalidraw-app/collab/Collab.tsx:1041-1060`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1041-L1060)

**Pointers.** The path is recorded in full and sent in batches about every 33 ms. The others replay the path.
[`packages/excalidraw/pointerBatcher.ts:76-79`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/pointerBatcher.ts#L76-L79)

**A drawing inside a picture.** The JSON is compressed and put into a `tEXt` block just before the end of the PNG. In an
SVG, it stands between two comments. [`packages/excalidraw/data/image.ts:73-90`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/image.ts#L73-L90),
[`packages/excalidraw/data/encode.ts:418-419`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/encode.ts#L418-L419)

## 9. How errors travel

- An action returns `appState.errorMessage`, and the editor shows it in a dialog. Example: opening a bad file.
  [`packages/excalidraw/actions/actionExport.tsx:481-486`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L481-L486)
- When a person cancels a file dialog, the code gets an `AbortError` and stays silent.
  [`packages/excalidraw/actions/actionExport.tsx:477-480`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L477-L480)
- A picture without a drawing inside gives an `ImageSceneDataError`. When it was dropped, it is then placed as a normal
  picture. [`packages/excalidraw/errors.ts:27-37`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/errors.ts#L27-L37), [`packages/excalidraw/components/App.tsx:10940-10945`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10940-L10945)
- The app shows errors of a room through `setErrorDialog`. [`excalidraw-app/collab/Collab.tsx:387-402`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L387-L402)
- A message format that is newer than the page gives one request to reload. [`excalidraw-app/collab/Collab.tsx:542-546`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L542-L546)

## 10. Conventions

- Change a shape with `newElementWith` (a new object) or `mutateElement` (the same object). Both raise the version.
  Example: [`packages/excalidraw/actions/actionDeleteSelected.tsx:80`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L80)
- Say for each change if undo may take it back: `IMMEDIATELY`, `NEVER` or `EVENTUALLY`.
  [`packages/history/src/captureUpdate.ts:5-36`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/captureUpdate.ts#L5-L36)
- An action is one object made by `register`, with a name, `perform` and often `keyTest`.
  [`packages/excalidraw/actions/register.ts:5`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/register.ts#L5)
- Words for people are keys in `packages/excalidraw/locales/en.json`. Example: [`excalidraw-app/App.tsx:785`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L785)

## 11. Where to change what

Only one commit was in our copy, so this comes from reading the code and not from the history.

**A new action with a shortcut**
1. Add its name. [`packages/excalidraw/actions/types.ts:46`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/types.ts#L46)
2. Write it with `register`. A short example: [`packages/excalidraw/actions/actionExport.tsx:76`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L76)
3. Add its words. [`packages/excalidraw/locales/en.json:287`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales/en.json#L287)

**A new property of all shapes**
1. Add it to the type. [`packages/element/src/types.ts:56`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L56)
2. Give new shapes a value. [`packages/element/src/newElement.ts:164`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/newElement.ts#L164)
3. Give old drawings a value when they are loaded. [`packages/excalidraw/data/restore.ts:514`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/restore.ts#L514)
4. Use it where a shape is drawn. [`packages/element/src/shape.ts:297`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/shape.ts#L297)

**A new message between members**
1. Add its kind. [`excalidraw-app/app_constants.ts:30`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L30)
2. Describe what is in it. [`excalidraw-app/data/index.ts:52`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L52)
3. Send it. An example: [`excalidraw-app/collab/Portal.tsx:447-451`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Portal.tsx#L447-L451)
4. Handle it. [`excalidraw-app/collab/Collab.tsx:730`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L730)

## 12. Tests

- `pnpm test:app` runs all tests with Vitest, in a simulated browser (jsdom). [`package.json:84`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/package.json#L84), [`vitest.config.mts:25`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/vitest.config.mts#L25)
- `pnpm test:all` also checks types, code style and format. [`package.json:83`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/package.json#L83)
- The report on covered code asks for at least 60 of 100 lines and 70 of 100 branches. [`vitest.config.mts:33-38`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/vitest.config.mts#L33-L38)
- Rooms: `excalidraw-app/tests/`, with one file each for joining, leaving, reconnecting, pointers and the format.
- Merging, repair and undo: `packages/excalidraw/tests/data/reconcile.test.ts`, `packages/excalidraw/tests/data/restore.test.ts`
  and `packages/excalidraw/tests/history.test.tsx`.
- Not found: a test with a real collaboration server (looked in `excalidraw-app/tests/`).
