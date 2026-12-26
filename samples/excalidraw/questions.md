# Questions about Excalidraw

These came up while we read the code. We may have missed a reason that the team knows. Only the fifth
one can lose work.

## 1. Which export function should the two package readmes show?

- **What happens:** the changelog says that `exportToCanvas`, `exportToBlob` and `exportToSvg` are replaced by one
  function, `exportScene`, and the two packages now export only `exportScene`. The readme of the editor package still
  imports `exportToSvg` in an example, and the readme of the utils package explains `exportToSvg` and `exportToBlob`.
  The change stands under "Unreleased", so the readmes are probably right for people who use the published version.
- **Where:** [`packages/excalidraw/CHANGELOG.md:97`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/CHANGELOG.md#L97), [`packages/excalidraw/index.tsx:449`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/index.tsx#L449),
  [`packages/utils/src/index.ts:2-6`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/utils/src/index.ts#L2-L6), [`packages/excalidraw/README.md:115`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/README.md#L115), [`packages/utils/README.md:40`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/utils/README.md#L40)
- **Seen by:** reading. Nobody ran it.
- **Question:** are the readmes updated together with the release?
- **Answer:**

## 2. Is a space missing in the class name of the offline message?

- **What happens:** when a member of a room goes offline, a message appears. Its class is `alertalert--warning`, in one
  word. The styles are for `.alert` and `.alert--warning`. The message just below it, about full browser storage, has
  `alert alert--danger` in two words. So the offline message probably has no colour and no place of its own.
- **Where:** [`excalidraw-app/App.tsx:1089`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L1089), [`excalidraw-app/App.tsx:1094`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L1094), [`excalidraw-app/index.scss:57`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/index.scss#L57)
- **Seen by:** reading. Nobody ran it.
- **Question:** should it be `alert alert--warning`?
- **Answer:**

## 3. Is a failed picture upload tried again?

- **What happens:** two comments say no: "if errored during save, won't retry due to this check", and "collab never
  retries". The check that they speak of looks only at saved files and at files that are being saved now. A failed file
  is put into a third list, which this check does not read. So the next change in the room seems to upload it again.
- **Where:** [`excalidraw-app/data/FileManager.ts:107`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L107), [`excalidraw-app/data/firebase.ts:151-153`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L151-L153),
  [`excalidraw-app/data/FileManager.ts:80-86`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L80-L86), [`excalidraw-app/data/FileManager.ts:124-126`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L124-L126),
  [`excalidraw-app/collab/Portal.tsx:374`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Portal.tsx#L374)
- **Seen by:** reading. Nobody ran it.
- **Question:** which one is meant, the comments or the code?
- **Answer:**

## 4. Should the two 4 MB limits for pictures measure the same thing?

- **What happens:** the editor accepts a picture when its file has at most 4 MB. Rooms and shared links also have a
  limit of 4 MB, but they measure the picture after it was written as text (a base64 data URL), which is about one third
  longer. So a picture of 3.5 MB can be placed on the canvas, and then cannot be sent to a room or a shared link. This
  is rare, because pictures with a side above 1440 pixels are made smaller first. SVG pictures are not made smaller.
- **Where:** [`packages/excalidraw/appState.ts:439`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/appState.ts#L439), [`packages/excalidraw/components/App.tsx:10592`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10592),
  [`excalidraw-app/data/FileManager.ts:243`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L243), [`excalidraw-app/data/FileManager.ts:255`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/FileManager.ts#L255),
  [`excalidraw-app/app_constants.ts:10-11`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L10-L11)
- **Seen by:** reading. Nobody ran it.
- **Question:** the comment beside the second limit says that the two should be aligned. Is it meant for the file, or
  for the text?
- **Answer:**

## 5. Should a link that cannot be read empty the canvas?

- **What happens:** a person has a drawing and opens the link of a shared copy. The app asks if the link may replace the
  drawing, and the person says yes. Then the copy cannot be read, for example because it is not there. The person sees
  "Importing from backend failed.", and the canvas is empty. When the link was opened in the same tab, undo brings the
  drawing back. When it was opened as a new page, undo does nothing, and the copy in the browser is empty too. So the
  drawing is lost.
- **Why:** when the import fails, the function gives an empty object back, and the app uses its missing shapes as the new
  drawing.
- **Where:** [`excalidraw-app/data/index.ts:223-226`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L223-L226), [`excalidraw-app/App.tsx:263-281`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L263-L281)
- **Seen by:** a run, with a link to a copy that is not there. Both ways to open it were tried.
- **Question:** should the old drawing stay when the import fails, as it does when a file cannot be read?
- **Answer:**
