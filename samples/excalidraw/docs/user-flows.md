# Excalidraw: user flows

This document covers drawing and editing, saving and opening, live collaboration, sharing by link, and export. The
shape library, charts, AI features and the hosted product Excalidraw+ are not in it.

In short: a person opens the page and draws. No account is needed. The drawing is saved in the browser by itself. It
leaves the browser in four ways: as a file, as a picture, as a link to a copy, or as a live room.

## 1. The product in short

Excalidraw is a drawing board in the browser, with shapes that look drawn by hand. People use it for diagrams and
sketches. Developers put the same board into their own products as an npm package. [`README.md:33`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L33), [`README.md:55`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L55)

## 2. Who uses it

| Actor | Who it is | What it wants |
|---|---|---|
| `drawer` | A person with the page open. The app knows the browser, not the person. In a room, the person has a name that they type | Draw, keep the drawing, show it to others |
| `host-app` | Another product that shows the board in its own page | Give the board a drawing, and hear of each change |

A few things also happen by time: the browser copy is saved 300 ms after the last change, and a room is saved at most
once in 20 seconds. [`excalidraw-app/app_constants.ts:2`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L2), [`excalidraw-app/app_constants.ts:6`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L6)

## 3. All flows

| Flow | Who | Where it starts | What is different after it |
|---|---|---|---|
| `draw-a-shape` | drawer | A tool, then the canvas | One more shape |
| `draw-a-frame` | drawer | Frame tool, then the canvas | One more frame. The shapes inside it belong to it |
| `place-a-picture` | drawer | Picture tool, or drop a file | One more shape, and the picture is stored |
| `place-the-same-picture-again` | drawer | The same | One more shape. The picture is not stored again |
| `change-a-shape` | drawer | Drag, or the side panel | The shape has a higher version |
| `delete-a-shape` | drawer | Delete key | The shape is marked as deleted, and the words inside it too |
| `delete-all-shapes` | drawer | Ctrl or Cmd+A, then the Delete key | All shapes are marked as deleted |
| `clear-the-canvas` | drawer | Main menu | The same, and the background is white again |
| `change-the-background` | drawer | Main menu | The canvas has another colour |
| `undo-a-delete` | drawer | Ctrl or Cmd+Z | The shape is back |
| `load-the-app-again` | drawer | The page loads | Deleted shapes are gone for good |
| `save-to-a-file` | drawer | Ctrl or Cmd+S, or the menu | A `.excalidraw` file |
| `open-a-file` | drawer | Ctrl or Cmd+O, or drop a file | The file replaces the drawing and the background |
| `export-a-picture` | drawer | Export dialog | A PNG or SVG, or a picture in the clipboard |
| `share-by-link` | drawer | Share dialog | A link to a copy |
| `open-a-shared-link` | drawer | An address with `#json=` | The copy replaces the drawing and the background |
| `start-a-room` | drawer | Share dialog | A live room with a link |
| `join-a-room` | drawer | An address with `#room=` | The person sees the drawing of the room |
| `leave-a-room` | drawer | Share dialog, "Stop session" | The person works alone on the drawing |
| `set-the-scene` | host-app | The function `updateScene` | The board shows the new list of shapes |
| `read-the-scene` | host-app | `onChange`, `getSceneElementsIncludingDeleted` | Nothing |
| `read-the-live-shapes` | host-app | `getSceneElements` | Nothing |

The places are in `.prodstead/evidence.md`, under "Ways in" and "Flows".

## 4. The main flows

### Draw and keep

```mermaid
flowchart TD
  a["Choose a tool"] --> b["Press and drag on the canvas"]
  b --> c["The shape grows with the pointer"]
  c --> d["Let go: one step for undo"]
  d --> e{"In a live room?"}
  e -->|"no"| f["Saved in this browser after 300 ms"]
  e -->|"yes"| g["Sent to the room"]
  f --> h{"Browser storage full?"}
  h -->|"no"| i["Still there tomorrow"]
  h -->|"yes"| j["Message: changes will not be saved"]
```

- The person does not press "save". The page also saves when it loses focus and when it closes.
- Two tabs of one browser show the same drawing. A tab takes the newer copy when the person comes back to it.
- A picture with a side above 1440 pixels is made smaller. After that it can have at most 4 MB. If not, the person sees
  "File is too big. Maximum allowed size is 4MB."

[`packages/excalidraw/components/App.tsx:7668`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L7668), [`packages/excalidraw/components/App.tsx:10379`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10379),
[`excalidraw-app/data/LocalData.ts:125-141`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L125-L141), [`excalidraw-app/App.tsx:664-678`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L664-L678), [`excalidraw-app/App.tsx:607`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L607),
[`excalidraw-app/App.tsx:1093-1097`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L1093-L1097), [`packages/excalidraw/appState.ts:437-440`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/appState.ts#L437-L440),
[`packages/excalidraw/components/App.tsx:10592`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10592)

### Save and open a file

```mermaid
flowchart TD
  a["Open a file"] --> b{"Is the canvas empty?"}
  b -->|"no"| c["Asks: replace the drawing?"]
  c -->|"cancel"| d["Nothing changes"]
  c -->|"replace"| e["Choose the file"]
  b -->|"yes"| e
  e --> f{"Does it hold a drawing?"}
  f -->|"yes"| g["It replaces the canvas"]
  f -->|"no"| h["Error message, old drawing stays"]
  g --> i["Undo brings the old drawing back"]
```

- The file can be a `.excalidraw` file. It can also be a PNG or an SVG, when it was exported with the drawing inside.
- After opening, Ctrl or Cmd+S writes to the same file, where the browser can do that. When the file is a PNG or an
  SVG, the picture is made again with the drawing inside.
- A dropped file replaces the drawing without the question. Undo works here too. With Shift held down, the shapes are
  added to the drawing.

[`packages/excalidraw/actions/actionExport.tsx:435-453`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L435-L453), [`packages/excalidraw/actions/actionExport.tsx:474-486`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L474-L486),
[`packages/excalidraw/data/blob.ts:37-85`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/blob.ts#L37-L85), [`packages/excalidraw/data/resave.ts:43-46`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/resave.ts#L43-L46),
[`packages/excalidraw/components/App.tsx:10915`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10915), [`packages/excalidraw/components/App.tsx:11100-11132`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L11100-L11132)

### Share a copy by link

```mermaid
flowchart TD
  a["Share dialog: export to link"] --> b{"Anything on the canvas?"}
  b -->|"no"| c["Cannot export empty canvas"]
  b -->|"yes"| d["The browser encrypts a copy and sends it"]
  d --> e{"Did the server take it?"}
  e -->|"no"| f["Couldn't create shareable link"]
  e -->|"yes"| g["The person gets a link"]
  g --> h["Another person opens it"]
  h --> i{"Is their canvas empty?"}
  i -->|"no"| j["Asks before it replaces the drawing"]
  i -->|"yes"| k["They work on their own copy"]
  j --> k
```

- The link shows the drawing as it was at that moment. Later changes, on both sides, do not reach the other person.
  The dialog calls it a "read-only link".
- The second person can say no. Then their own drawing stays.
- When the copy cannot be read, the person sees "Importing from backend failed." The canvas is empty then, also when
  it had a drawing. See question 5.

[`excalidraw-app/App.tsx:784-786`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L784-L786), [`excalidraw-app/data/index.ts:262-321`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L262-L321), [`excalidraw-app/App.tsx:253-304`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L253-L304),
[`excalidraw-app/data/index.ts:223-226`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L223-L226), [`packages/excalidraw/locales/en.json:468`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales/en.json#L468)

### Draw together

```mermaid
flowchart TD
  a["Share dialog: start session"] --> b["The address becomes the link of the room"]
  b --> c["Another person opens the link"]
  c --> d["Their canvas shows the drawing of the room"]
  d --> e["Both draw, and see pointers and names"]
  e --> f{"Connection lost?"}
  f -->|"yes"| g["Keep drawing. It is merged after the connection is back"]
  g --> e
  f -->|"no"| h["Stop session"]
  h --> i["Asks: replace your old local drawing?"]
  i -->|"OK"| j["Keep the drawing of the room, alone"]
  i -->|"cancel"| e
```

- The link can be copied, sent with the share menu of the device, or read as a QR code.
- A person without a name gets a random one, and can change it.
- The drawing that a person had before is not mixed into the room. It stays in the browser, because saving there is
  paused during the session. To keep it, the person closes the tab and does not press "Stop session". The app says
  this in the question.
- The other members continue when one stops.
- Without a connection, a message says "Your changes will not be saved!" The page tries again by itself, and then
  sends what was drawn meanwhile. It must stay open for that. See question 2 for how the message looks.
- When the drawing of the room cannot be stored, a dialog says so once. After that, a small sign stays.
- When the page closes with changes that the store does not have yet, the browser asks first.

[`excalidraw-app/share/ShareDialog.tsx:104-134`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/share/ShareDialog.tsx#L104-L134), [`excalidraw-app/collab/Collab.tsx:608-613`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L608-L613),
[`excalidraw-app/collab/Collab.tsx:640`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L640), [`excalidraw-app/collab/Collab.tsx:694-696`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L694-L696),
[`packages/excalidraw/locales/en.json:297`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales/en.json#L297), [`packages/excalidraw/locales/en.json:453`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/locales/en.json#L453),
[`excalidraw-app/App.tsx:1088-1092`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L1088-L1092), [`excalidraw-app/collab/Collab.tsx:1032-1033`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1032-L1033),
[`excalidraw-app/collab/Collab.tsx:387-402`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L387-L402), [`excalidraw-app/collab/Collab.tsx:346-356`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L346-L356)

### Export a picture

1. The person opens the export dialog, and chooses the background, the theme, the size, and if the drawing goes inside.
2. They save a PNG or an SVG, or copy it.
3. With the drawing inside, the name ends in `.excalidraw.png` or `.excalidraw.svg`. Such a picture can be opened later
   and edited.

An empty canvas gives "Cannot export empty canvas." A PNG for the clipboard can have at most 40 million pixels.

[`packages/excalidraw/data/index.ts:143-145`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/index.ts#L143-L145), [`packages/excalidraw/data/index.ts:181`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/index.ts#L181),
[`packages/excalidraw/data/index.ts:287`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/index.ts#L287), [`packages/excalidraw/scene/export.ts:1444`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/scene/export.ts#L1444)

### Use the board inside another product

The page shows the component `Excalidraw` and gives it a drawing. The component calls `onChange` after each change,
but not while the first drawing still loads. The page can replace the drawing with `updateScene`, and says then if undo
may take this change back.

[`packages/excalidraw/index.tsx:426`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/index.tsx#L426), [`packages/excalidraw/components/App.tsx:4533-4538`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L4533-L4538),
[`packages/excalidraw/components/App.tsx:4972-4982`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L4972-L4982)

## 5. The life of things

A shape is never taken out at once. It leaves when the page loads again, or when another drawing takes its place. Undo needs it, and the other members of a room must hear that it is gone.

```mermaid
stateDiagram-v2
  [*] --> live: draw
  live --> live: change
  live --> deleted: delete
  deleted --> live: undo
  deleted --> [*]: load the page again
```

[`packages/excalidraw/actions/actionDeleteSelected.tsx:80`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L80), [`packages/element/src/types.ts:86`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L86)

In a room, the pointer of a member who is idle or away turns pale for the others.

```mermaid
stateDiagram-v2
  [*] --> active
  active --> idle: no pointer move for 60 seconds
  idle --> active: pointer moves again
  active --> away: tab is hidden
  idle --> away: tab is hidden
  away --> active: tab is shown
```

[`excalidraw-app/collab/Collab.tsx:1149-1199`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1149-L1199), [`packages/common/src/constants.ts:523`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/common/src/constants.ts#L523),
[`packages/excalidraw/clients.ts:140-148`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/clients.ts#L140-L148)

## 6. What the product does not let a person do

- Change a copy that was shared by link. There is a flow to make one and a flow to open one. Not found: a flow to
  change or delete one (looked in `excalidraw-app/data/index.ts` and `excalidraw-app/share/`).
- Have several drawings in one browser. A second drawing is a file, a link or a room.
- Go back to an older state after the page was loaded again. The undo list is in memory only.
  [`packages/history/src/history.ts:96`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L96)
- Start a room while offline. The share dialog closes. [`excalidraw-app/App.tsx:833-840`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L833-L840)
