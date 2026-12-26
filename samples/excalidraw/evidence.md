# Evidence: Excalidraw

Each line: a fact, its place from the top of the repo, and the words that stand there.
Part covered: drawing and editing, saving and opening, live collaboration, sharing by link, export.

## Ways in

Counted: 342. That is 104 named actions, 19 tools, 105 exported names of the npm package (types not counted), 56
properties of the component, 37 members of its API object, 7 socket events that the browser listens to, 8 kinds of
message inside them, 5 kinds of address and 1 file handler. 31 of them start a flow of the package. The socket events
are described in `docs/hld.md`.

- The named actions: menu items, buttons and shortcuts | [`packages/excalidraw/actions/types.ts:46`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/types.ts#L46) | `export type ActionName =`
- The tools. 11 of the 19 make a shape of the package | [`packages/common/src/constants.ts:680`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/common/src/constants.ts#L680) | `export const TOOL_TYPE = {`
- Drawing starts when the pointer goes down | [`packages/excalidraw/components/App.tsx:7668`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L7668) | `private handleCanvasPointerDown = (`
- Undo by Ctrl or Cmd+Z | [`packages/excalidraw/actions/actionHistory.tsx:86`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionHistory.tsx#L86) | `event[KEYS.CTRL_OR_CMD] && matchKey(event, KEYS.Z) && !event.shiftKey`
- Open a file by Ctrl or Cmd+O | [`packages/excalidraw/actions/actionExport.tsx:489`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L489) | `keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.O`
- Save to the open file by Ctrl or Cmd+S | [`packages/excalidraw/actions/actionExport.tsx:273`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L273) | `name: "saveToActiveFile"`
- Save to a new file | [`packages/excalidraw/actions/actionExport.tsx:359`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L359) | `name: "saveFileToDisk"`
- A file dropped on the canvas | [`packages/excalidraw/components/App.tsx:11028`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L11028) | `if (await this.loadFileToCanvas(file, fileHandle, insertPosition)) {`
- A file opened from the computer with the installed app | [`excalidraw-app/vite.config.mts:410`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/vite.config.mts#L410) | `file_handlers: [`
- The address of a shared copy | [`excalidraw-app/App.tsx:230`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L230) | `/^#json=([a-zA-Z0-9_-]+),([a-zA-Z0-9_-]+)$/`
- The address of any drawing file on the web | [`excalidraw-app/App.tsx:232`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L232) | `window.location.hash.match(/^#url=(.*)$/)`
- The address of a room | [`excalidraw-app/data/index.ts:145`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L145) | `const RE_COLLAB_LINK = /^#room=([a-zA-Z0-9_-]+),([a-zA-Z0-9_-]+)$/`
- The button that starts a room | [`excalidraw-app/share/ShareDialog.tsx:192`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/share/ShareDialog.tsx#L192) | `collabAPI.startCollaboration(null);`
- The button that makes a shared copy | [`excalidraw-app/share/ShareDialog.tsx:224`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/share/ShareDialog.tsx#L224) | `await props.onExportToBackend();`
- The component of the npm package | [`packages/excalidraw/index.tsx:426`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/index.tsx#L426) | `export const Excalidraw = React.memo(ExcalidrawBase, areEqual);`
- The host hears of each change | [`packages/excalidraw/types.ts:943`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/types.ts#L943) | `onChange?: (`
- The host gives a new list of shapes | [`packages/excalidraw/types.ts:1492`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/types.ts#L1492) | `updateScene: InstanceType<typeof App>["updateScene"];`
- The names of the socket events | [`excalidraw-app/app_constants.ts:15`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L15) | `export const WS_EVENTS = {`
- The kinds of message inside them | [`excalidraw-app/app_constants.ts:30`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L30) | `export enum WS_SUBTYPES {`

## Things

- shape: the fields that all shapes have | [`packages/element/src/types.ts:56`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L56) | `type _ExcalidrawElementBase = Readonly<{`
- shape.seed keeps the look the same | [`packages/element/src/types.ts:71`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L71) | `Random integer used to seed shape generation so that the roughjs shape`
- shape.version goes up with each change | [`packages/element/src/types.ts:74`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L74) | `Integer that is sequentially incremented on each change.`
- shape.nonce is new with each change | [`packages/element/src/types.ts:77`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L77) | `Random integer that is regenerated on each change.`
- shape.order-key is text | [`packages/element/src/types.ts:81`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L81) | `String in a fractional form defined by`
- shape.state is a yes-or-no field | [`packages/element/src/types.ts:86`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L86) | `isDeleted: boolean;`
- drawing: the shapes, as JSON in the browser | [`excalidraw-app/app_constants.ts:51`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L51) | `LOCAL_STORAGE_ELEMENTS: "excalidraw"`
- drawing.background is one of the settings that go into a file | [`packages/excalidraw/appState.ts:338`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/appState.ts#L338) | `viewBackgroundColor: { browser: true, export: true, server: true }`
- picture: the bytes are in another browser store | [`excalidraw-app/data/LocalData.ts:49`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L49) | `const filesStore = createStore("files-db", "files-store");`
- shape.holder: the box or the note that words are in | [`packages/element/src/types.ts:312`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/types.ts#L312) | `containerId: ExcalidrawTextContainer["id"] | null;`
- picture.last-used decides when an unused one is removed | [`excalidraw-app/data/LocalData.ts:63`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L63) | `Date.now() - imageData.lastRetrieved > 24 * 3600 * 1000) &&`
- room: the saved drawing of a room | [`excalidraw-app/data/firebase.ts:207`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L207) | `const docRef = doc(firestore, "scenes", roomId);`
- room.code comes from random bytes | [`excalidraw-app/app_constants.ts:48`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/app_constants.ts#L48) | `export const ROOM_ID_BYTES = 10;`
- member.name is in the browser of its person | [`excalidraw-app/collab/Collab.tsx:171`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L171) | `username: importUsernameFromLocalStorage() || "",`

## Actors and access

- drawer: no sign-in in the app. A drawing belongs to the browser | [`README.md:60`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L60) | `**Local-first**: autosaves to the browser.`
- drawer: a member of a room is a name that the person types | [`excalidraw-app/share/ShareDialog.tsx:101`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/share/ShareDialog.tsx#L101) | `onChange={collabAPI.setUsername}`
- drawer: who holds the link of a room has its key | [`excalidraw-app/data/index.ts:177`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L177) | `#room=${data.roomId},${data.roomKey}`
- host-app: a page that shows the component | [`README.md:83`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/README.md#L83) | `import { Excalidraw } from "@excalidraw/excalidraw";`

## Flows

- draw-a-shape: a box, diamond, ellipse or note | [`packages/excalidraw/components/App.tsx:8051`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L8051) | `this.createGenericElementOnPointerDown(`
- draw-a-shape: the colour comes from the panel, and pictures and frames have none | [`packages/element/src/comparisons.ts:18`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/comparisons.ts#L18) | `export const hasStrokeColor = (type: ElementOrToolType) =>`
- draw-a-frame | [`packages/excalidraw/components/App.tsx:8024`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L8024) | `this.createFrameElementOnPointerDown(`
- place-the-same-picture-again: the name of a picture is made from its bytes | [`packages/excalidraw/components/App.tsx:10577`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10577) | `const existingFileData = this.files[fileId];`
- place-the-same-picture-again: last-used can change | [`packages/excalidraw/components/App.tsx:10618`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10618) | `lastRetrieved: Date.now(),`
- place-a-picture: the picture is made smaller first | [`packages/excalidraw/components/App.tsx:10582`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10582) | `imageFile = await resizeImageFile(imageFile, {`
- change-a-shape: the version goes up by one | [`packages/element/src/mutateElement.ts:145`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/mutateElement.ts#L145) | `element.version = updates.version ?? element.version + 1;`
- delete-a-shape: the shape gets a mark | [`packages/excalidraw/actions/actionDeleteSelected.tsx:80`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L80) | `return newElementWith(el, { isDeleted: true });`
- delete-a-shape: the words inside it go too | [`packages/excalidraw/actions/actionDeleteSelected.tsx:64`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L64) | `if (shouldDelete(el) || (container && shouldDelete(container))) {`
- delete-all-shapes: select all, then delete | [`packages/excalidraw/actions/actionDeleteSelected.tsx:80`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionDeleteSelected.tsx#L80) | `return newElementWith(el, { isDeleted: true });`
- clear-the-canvas: every shape gets the mark | [`packages/excalidraw/actions/actionCanvas.tsx:100`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionCanvas.tsx#L100) | `newElementWith(element, { isDeleted: true }),`
- change-the-background | [`packages/excalidraw/actions/actionCanvas.tsx:48`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionCanvas.tsx#L48) | `name: "changeViewBackgroundColor",`
- load-the-app-again: the copy in the browser has no deleted shapes | [`excalidraw-app/data/LocalData.ts:92`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L92) | `JSON.stringify(getNonDeletedElements(elements)),`
- load-the-app-again: the pictures that it uses get a new last-used | [`excalidraw-app/data/LocalData.ts:191`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/LocalData.ts#L191) | `lastRetrieved: Date.now(),`
- undo-a-delete: undo makes a new version | [`packages/history/src/history.ts:33`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L33) | `excludedProperties: new Set(["version", "versionNonce"]),`
- save-to-a-file: JSON with pictures inside | [`packages/excalidraw/data/json.ts:82`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/json.ts#L82) | `serializeAsJSON(elements, appState, files, "local");`
- open-a-file: asks first when the canvas is not empty | [`packages/excalidraw/actions/actionExport.tsx:435`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L435) | `the file replaces the scene, so ask first unless the canvas is empty`
- open-a-file: undo brings the old drawing back | [`packages/excalidraw/actions/actionExport.tsx:474`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionExport.tsx#L474) | `captureUpdate: CaptureUpdateAction.IMMEDIATELY,`
- open-a-file: pictures come with the file | [`packages/excalidraw/data/blob.ts:185`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/blob.ts#L185) | `files: data.files || {},`
- export-a-picture: not when the canvas is empty | [`packages/excalidraw/data/index.ts:144`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/index.ts#L144) | `throw new Error(t("alerts.cannotExportEmptyCanvas"));`
- export-a-picture: the drawing goes into the PNG | [`packages/excalidraw/data/index.ts:278`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/index.ts#L278) | `return encodePngMetadata({`
- share-by-link: not when the canvas is empty | [`excalidraw-app/App.tsx:785`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L785) | `throw new Error(t("alerts.cannotExportEmptyCanvas"));`
- share-by-link: encrypted before it is sent | [`excalidraw-app/data/index.ts:269`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L269) | `const payload = await compressData(`
- share-by-link: the key stays behind the # sign | [`excalidraw-app/data/index.ts:299`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L299) | `url.hash = `json=${json.id},${encryptionKey}`;`
- open-a-shared-link: asks first when the canvas is not empty | [`excalidraw-app/App.tsx:260`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L260) | `(await openConfirmModal(shareableLinkConfirmDialog))`
- start-a-room: the address of the page becomes the link | [`excalidraw-app/collab/Collab.tsx:626`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L626) | `window.history.pushState(`
- join-a-room: the canvas is emptied first | [`excalidraw-app/collab/Collab.tsx:695`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L695) | `when joining existing room, don't merge it with current scene data`
- leave-a-room: asks before the local drawing is replaced | [`excalidraw-app/collab/Collab.tsx:433`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L433) | `window.confirm(t("alerts.collabStopOverridePrompt"))`
- set-the-scene: the whole list is replaced | [`packages/excalidraw/components/App.tsx:5042`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L5042) | `this.scene.replaceAllElements(elements);`
- read-the-scene: all shapes | [`packages/excalidraw/components/App.tsx:2729`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L2729) | `public getSceneElementsIncludingDeleted = () => {`
- read-the-live-shapes | [`packages/excalidraw/components/App.tsx:2737`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L2737) | `public getSceneElements = () => {`
- read-the-scene: not while the drawing still loads | [`packages/excalidraw/components/App.tsx:4537`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L4537) | `if (!this.state.isLoading) {`
- two-edits-give-one-result: the higher version wins | [`packages/excalidraw/data/reconcile.ts:37`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L37) | `local.version > remote.version ||`
- two-edits-give-one-result: then the lower random number | [`packages/excalidraw/data/reconcile.ts:41`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L41) | `local.versionNonce <= remote.versionNonce))`
- a-remote-change-is-not-in-undo | [`excalidraw-app/collab/Collab.tsx:1142`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1142) | `captureUpdate: CaptureUpdateAction.NEVER,`

## Outside

- The collaboration server passes messages on. It is another repo | [`excalidraw-app/collab/Collab.tsx:663`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L663) | `socketIOClient(import.meta.env.VITE_APP_WS_SERVER_URL, {`
- Firestore keeps the drawing of a room | [`excalidraw-app/data/firebase.ts:209`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L209) | `const storedScene = await runTransaction(firestore, async (transaction) => {`
- Firebase Storage keeps the pictures of rooms and of shared copies | [`excalidraw-app/data/firebase.ts:163`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/firebase.ts#L163) | `await uploadBytes(storageRef, buffer, {`
- The JSON store keeps shared copies | [`excalidraw-app/data/index.ts:290`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L290) | `const response = await fetch(BACKEND_V2_POST, {`

## Secrets and settings

The values are not copied here.

- Where shared copies are read | [`excalidraw-app/data/index.ts:38`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L38) | `import.meta.env.VITE_APP_BACKEND_V2_GET_URL`
- Where shared copies are sent | [`excalidraw-app/data/index.ts:39`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/data/index.ts#L39) | `import.meta.env.VITE_APP_BACKEND_V2_POST_URL`
- The address of the collaboration server | [`.env.production:15`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/.env.production#L15) | `VITE_APP_WS_SERVER_URL`
- The settings of Firebase | [`.env.production:17`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/.env.production#L17) | `VITE_APP_FIREBASE_CONFIG`

## Nearly exact

- "One drawing" for a room: each member holds a full copy, and the store has one more | [`excalidraw-app/collab/Collab.tsx:1012`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/collab/Collab.tsx#L1012) | `source of truth for the scene: collaborators only relay changes as they`
- "shape.kind" has names for people. The code says stickynote and embeddable | [`packages/common/src/constants.ts:695`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/common/src/constants.ts#L695) | `stickynote: "stickynote",`
- "removes-each" at open and set: the old shapes leave the list. Undo can bring them back | [`packages/excalidraw/components/App.tsx:3143`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L3143) | `this.scene.replaceAllElements(actionResult.elements);`
- "removes-each" and "creates-each" at open and set: a shape that is in the old list and in the new one keeps its id. So it stays, and may change | [`packages/excalidraw/components/App.tsx:5042`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L5042) | `this.scene.replaceAllElements(elements);`
- "place-a-picture" does not say that the bytes stay the same. An SVG is written again in a normal form, and a large picture is made smaller. The statement a-small-png-keeps-its-bytes says the part that is true | [`packages/excalidraw/components/App.tsx:10555`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/components/App.tsx#L10555) | `normalizeSVG(await imageFile.text()),`
- "open-a-shared-link" does not say that the pictures come from Firebase Storage later | [`excalidraw-app/App.tsx:517`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/excalidraw-app/App.tsx#L517) | `loadFilesFromFirebase(`
- "save-to-a-file" does not say that the file also holds the pictures of the live shapes | [`packages/excalidraw/data/json.ts:64`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/json.ts#L64) | `? filterOutDeletedFiles(elements, files)`
- "draw-a-shape" with a note: the words of a note are never transparent, so that colour becomes the normal one | [`packages/element/src/newElement.ts:196`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/newElement.ts#L196) | `Style invariants of a sticky note: never-transparent colors, solid fill.`
- "undo-a-delete" brings back the words of a shape. Words that were deleted earlier, before their shape, stay deleted | [`packages/history/src/history.ts:140`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L140) | `public undo<TAppState extends HistoryAppState>(`
- "change-a-shape": when the shape is the words of a note, the note gets the colour too. The package finds the note by its place in the stack | [`packages/excalidraw/actions/actionProperties.tsx:420`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/actions/actionProperties.tsx#L420) | `// a note has no stroke: its "stroke" is the ink of its text and footer`
- "with the lower random number": not while a person is still drawing or resizing that shape | [`packages/excalidraw/data/reconcile.ts:34`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/reconcile.ts#L34) | `(local.id === localAppState.resizingElement?.id ||`
- "creates-each" at open: old files are repaired first | [`packages/excalidraw/data/blob.ts:166`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/excalidraw/data/blob.ts#L166) | `const elements = restoreElements(data.elements, localElements, {`
- "Undo" stands for all changes, not only for a delete | [`packages/history/src/history.ts:140`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/history/src/history.ts#L140) | `public undo<TAppState extends HistoryAppState>(`
- A shape gets its first versions while the pointer still moves, so a finished shape is not at version 1 | [`packages/element/src/newElement.ts:165`](https://github.com/excalidraw/excalidraw/blob/c2afe49b0c37eef1983e65fc6a4a15d873a1fd0c/packages/element/src/newElement.ts#L165) | `version: rest.version || 1,`

## Compared with the running product

A program made 3,300 random requests to the app in three browsers, and to a page that uses the npm package, in a closed
network. After each one it compared the change of the shapes, the pictures and the background, or the answer, with the
package.

Of 91 claims, 69 were not refuted, 1 was refuted and 21 were not checked.

**Refuted:** a link that cannot be read empties the canvas. We think that this is a fault of the app. See question 5.

**Corrected in the package after the run:** the words inside a shape go and come back with it, and get its colour. A
new arrow or frame changes the version of other shapes. A frame and a picture have no colour to pick. The same picture
is stored once. A file or a link also brings its background, and a file its pictures. Seven flows were missing, such as
`load-the-app-again` and `clear-the-canvas`.

**Not checked:** the live rooms, and the two statements about them, because they need two other products. Also what a picture
shows when the drawing is not inside it, and the pictures inside a saved file.

The adapter leaves out what stands under "Nearly exact". With `ALL=1` it asks for some of that too, and then more is refuted.

## Left out

- 94 of the 104 actions: redo, copy and paste, alignment, grouping, order, fonts, zoom, grid, themes and the like.
- 8 tools: selection, lasso, eraser, hand, laser, bucket fill, automatic shapes, AI frame.
- The shape library, search, charts and Mermaid import, AI features, the command palette.
- Most properties and functions of the npm package, and `@excalidraw/utils`.
- The export to Excalidraw+, the hosted product for teams. It is another product.
- Following another member, pointers and the active, idle or away sign: in the documents, not in the package.
- The timers (save after 300 ms, room save after 20 s): the language has clocks for a time of the day only.
