# Memos: user flows

Memos is a place for short notes on a server that you run yourself. You write a note, choose who can read it, and find it again by word, tag or date.
A note can have files, comments and reactions. This document is for product owners, designers and new people in the project.
It covers memos, tags and filters, files, comments, reactions, accounts, preferences and webhooks.
It leaves out spaces (shared areas for groups), AI functions, share links, sign-in through other services, saved views, statistics and the admin settings.

## 1. The product in short

- A **memo** is a note in Markdown. It has a text, an audience and two times: when it was written and when it was last changed.
- The **audience** says who can read the memo: private, protected or public.
- A **tag** is a word with `#` in the text. There is no separate field for tags.
- An **attachment** is a file, such as a photo, that belongs to a memo.
- A **comment** is a memo that belongs to another memo.
- A **webhook** is a web address that gets a message when something happens to your memos.

Places: [`proto/api/memo_service.proto:250`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L250), [`core/memopayload/runner.go:147`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L147), [`store/migration/sqlite/LATEST.sql:56-68`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L56-L68)

## 2. Who uses it

| Actor | Who it is | What they can do |
| --- | --- | --- |
| visitor | a person who is not signed in | read public memos, when the instance allows it; create an account, when registration is open |
| member | a person with an account | write memos, read what the audience allows, comment, react, set preferences and webhooks |
| admin | a member who also runs the instance | all of this, and manage accounts, and open, change or remove any memo |

An **instance** is one running installation of Memos. The first person who creates an account on a new instance becomes its admin.

Places: [`core/access/memo.go:83`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L83), [`core/access/memo.go:108`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L108), [`core/access/memo.go:124-135`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L124-L135), [`server/api/user_service.go:245-263`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L245-L263)

## 3. All flows

| Flow | Who | Where it starts | What is different after it |
| --- | --- | --- | --- |
| register | visitor | sign-up page | there is an account |
| archive-an-account | admin | settings, members | the account cannot sign in |
| write-a-memo | member | the editor on the home page | there is a new memo |
| edit-a-memo | member | menu of the memo | text, audience or files are new |
| archive-a-memo | member | menu of the memo | the memo is out of the normal lists |
| bring-back-a-memo | member | menu of an archived memo | the memo is back in the lists |
| remove-a-memo | member | menu of the memo | the memo, its comments and their files are gone |
| browse-my-memos | member | home page | nothing |
| read-public-memos | visitor | Explore page | nothing |
| add-a-file | member | the editor | the memo has one more file |
| comment | member | page of a memo | there is a comment, and the author of the memo is told |
| react | member | under a memo | the memo shows the reaction |
| take-back-a-reaction | member | under a memo | the reaction is gone |
| set-preferences | member | settings | new memos start with another audience, or the app looks different |
| add-a-webhook | member | settings | another server hears about the memos of this member |

Places: [`web/src/router/routes.ts:4-20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/router/routes.ts#L4-L20), [`web/src/components/MemoActionMenu/hooks.ts:84-110`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoActionMenu/hooks.ts#L84-L110), [`server/api/user_service_webhooks.go:54-112`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_webhooks.go#L54-L112)

## 4. The main flows

### 4.1 write-a-memo

```mermaid
flowchart TD
  open["Open the home page"] --> write["Write the text, add tags and files"]
  write --> who["Choose who can read it"]
  who --> save["Save"]
  save --> device["The memo is kept in the browser"]
  device --> online{"Is the server reachable?"}
  online -->|"yes"| sent["The server saves it"]
  online -->|"no"| wait["It waits: Saved on this device"]
  wait --> online
  sent --> accepted{"Did the server accept it?"}
  accepted -->|"yes"| list["The memo is in the list"]
  accepted -->|"no"| failed["Couldn't sync: edit it or discard it"]
```

**What the user sees.** The memo appears at once, also without a network. While it waits, it says "Saved on this device".

**What is stored.** First a copy in the browser. A browser that cannot keep one sends the memo straight to the server. Then, on the server, the text, the audience, the times, the files and the tags. The tags come from the text.

**What can stop it.** The text or a file is larger than the limit. Then the app says for example "This memo is larger than your limit of … per memo. Shorten the content to save it."
A memo that the server does not accept is not lost. It stays on the device with the words "Couldn't sync".

**What happens after.** Open pages of other people who are signed in get a signal and load their lists again. People who are named with `@` get a notification. The webhooks of the author are called.

Places: [`web/src/hooks/useMemoQueries.ts:472-504`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useMemoQueries.ts#L472-L504), [`web/src/lib/offline/README.md:25-66`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L25-L66), [`web/src/locales/en.json:483-491`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/locales/en.json#L483-L491), [`web/src/locales/en.json:1584`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/locales/en.json#L1584), [`server/api/memo_service.go:92-130`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L92-L130)

### 4.2 edit-a-memo

```mermaid
flowchart TD
  menu["Open the menu of the memo and choose edit"] --> change["Change text, audience or files"]
  change --> save["Save"]
  save --> any{"Is anything different?"}
  any -->|"no"| nothing["The app says that there are no changes"]
  any -->|"yes"| kind{"What is different?"}
  kind -->|"only the audience"| same["Saved, the time of change stays"]
  kind -->|"text or files"| now["Saved, the time of change is now"]
```

**What the user sees.** The new text, with new tags if the tags in the text are different.

**What is stored.** Only the parts that changed. A pin does not move the time of change either.

**What can stop it.** Editing needs the network. When the browser is offline, the app says "Offline. Editing, pinning and deleting are paused."

**What happens after.** Only people who are newly named with `@` get a notification. The webhooks of the author are called.

Places: [`web/src/components/MemoEditor/edit/services/memoService.ts:35-102`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoEditor/edit/services/memoService.ts#L35-L102), [`web/src/components/MemoEditor/edit/hooks/useMemoSave.ts:169`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoEditor/edit/hooks/useMemoSave.ts#L169), [`web/src/locales/en.json:492`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/locales/en.json#L492), [`server/api/memo_mention_helpers.go:114-143`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_mention_helpers.go#L114-L143)

### 4.3 browse-my-memos, with a filter

```mermaid
flowchart LR
  home["Home page: my own memos"] --> pick["Choose a tag, a day or a word"]
  pick --> filter["The app writes a filter"]
  filter --> server["The server looks for memos that fit"]
  server --> allowed["It keeps only memos this person may read"]
  allowed --> page["The page shows them, pinned first"]
```

**What the user sees.** The home page has the own memos and no comments. A choice of a tag, a day or a word makes the list shorter.

**Tags with a slash.** A memo with `#work/plan` also counts as a memo with the tag `work`. So a click on `work` finds both.

**What can stop it.** A script can send its own filter. When the filter is not correct, the answer says "invalid filter" and the reason.

**What happens after.** Nothing is changed.

Places: [`web/src/lib/cel-filter.ts:1-19`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/cel-filter.ts#L1-L19), [`web/src/hooks/useMemoSorting.ts:42-45`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useMemoSorting.ts#L42-L45), [`markdown/markdown.go:161-170`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/markdown/markdown.go#L161-L170), [`server/api/filter_access.go:15-62`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/filter_access.go#L15-L62), [`store/db/sqlite/memo_access.go:12-45`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_access.go#L12-L45)

### 4.4 comment, and react

```mermaid
flowchart TD
  open["Open a memo that you can read"] --> state{"Is the memo archived?"}
  state -->|"yes"| closed["No comments and no reactions"]
  state -->|"no"| choose{"What do you want to do?"}
  choose -->|"say something"| write["Write a comment and send it"]
  choose -->|"short answer"| emoji["Choose an emoji"]
  write --> saved["The comment is under the memo"]
  saved --> told["The author of the memo gets a notification"]
  emoji --> shown["The emoji is under the memo"]
  shown --> again["A second click takes it back"]
```

**What the user sees.** The comment or the emoji is under the memo. A comment can have files, reactions and replies, because it is a memo too.

**What is stored.** A comment is stored as a memo with a parent and has its own audience. A reaction is one row for each person, memo and emoji.

**What can stop it.** An archived memo takes no comments and no reactions.

**What happens after.** The author of the memo gets a notification if they may read the comment, and an email when the instance is set up to send them. Nobody gets a notification about their own comment. A reaction sends no notification. See question 3 for the webhooks of a comment.

Places: [`server/api/memo_service_comments.go:15-76`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_comments.go#L15-L76), [`server/api/notification_email.go:11-28`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/notification_email.go#L11-L28), [`store/db/sqlite/reaction.go:39-58`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/reaction.go#L39-L58), [`web/src/components/MemoReactionListView/hooks.ts:29-50`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoReactionListView/hooks.ts#L29-L50)

### 4.5 archive-a-memo and remove-a-memo

```mermaid
flowchart TD
  memo["A memo in the list"] --> menu["Open its menu"]
  menu --> choice{"Archive or delete?"}
  choice -->|"archive"| archive["It moves to the Archived page"]
  archive --> restore["Restore brings it back"]
  choice -->|"delete"| ask["The app asks: Delete this memo?"]
  ask -->|"no"| memo
  ask -->|"yes"| gone["Memo, comments and files are gone"]
```

**What the user sees.** An archived memo is on its own page. Its menu has only select, restore and delete. Before a delete the app says "This also removes its attachments, links, and references. This can't be undone."

**What is stored.** Archive changes one mark on the memo. Delete takes out the memo, all comments under it at any depth, their reactions and their files.

**What can stop it.** Both need the network.

**What happens after.** The webhooks of the author are called, for archive with "updated" and for delete with "deleted".

Places: [`web/src/components/MemoActionMenu/MemoActionMenu.tsx:136-148`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoActionMenu/MemoActionMenu.tsx#L136-L148), [`web/src/locales/en.json:557-558`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/locales/en.json#L557-L558), [`store/db/sqlite/memo_delete_policy.go:75-112`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L75-L112), [`server/api/memo_service.go:555-613`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L555-L613)

### 4.6 add-a-webhook

```mermaid
flowchart LR
  settings["Open the settings"] --> add["Give a title and an address"]
  add --> secret["The server makes a signing secret"]
  secret --> later["Later: a memo is written, changed or removed"]
  later --> call["The address gets a signed message with the memo"]
```

**What is stored.** The title, the address and the secret. The receiver uses the secret to see that a message is from this server.

**What can stop it.** When the other server does not answer, the memo is saved all the same. The failure is only in the log of the server.

Places: [`server/api/user_service_webhooks.go:54-112`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_webhooks.go#L54-L112), [`internal/webhook/webhook.go:45-50`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L45-L50), [`internal/webhook/webhook.go:155-172`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L155-L172)

## 5. The life of a memo and of an account

```mermaid
stateDiagram-v2
  [*] --> Active: write or comment
  Active --> Archived: archive
  Archived --> Active: restore
  Active --> [*]: delete
  Archived --> [*]: delete
```

- An active memo is open to its audience. An archived memo is open to its author, and an admin can open it by its name.
- An account has the same two states. An admin archives it and brings it back. An archived account cannot sign in.
- The instance always keeps one active admin.

Places: [`core/access/memo.go:108-116`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L108-L116), [`server/api/memo_service.go:460-462`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L460-L462), [`server/api/user_service.go:451-456`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L451-L456), [`server/api/user_service.go:541`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L541), [`server/api/auth_service.go:121`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/auth_service.go#L121)

## 6. What the product does not let you do

- You cannot move a comment to another memo. The parent is fixed when the comment is created.
- You cannot comment on an archived memo or react to it.
- You cannot pin or archive a comment in the web app.
- You cannot bring back a deleted memo.
- You cannot put one file into two memos.
- You cannot edit, pin or delete while the browser is offline. You can write new memos and comments.
- You cannot delete a file on its own while the text of the memo still shows it.

Places: [`proto/api/memo_service.proto:250`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L250), [`server/api/memo_service_comments.go:34`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_comments.go#L34), [`web/src/components/MemoActionMenu/MemoActionMenu.tsx:167-182`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoActionMenu/MemoActionMenu.tsx#L167-L182), [`server/api/memo_attachment_service.go:295`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_attachment_service.go#L295), [`web/src/components/MemoActionMenu/MemoActionMenu.tsx:46-55`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoActionMenu/MemoActionMenu.tsx#L46-L55), [`server/api/attachment_service.go:574`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L574)
