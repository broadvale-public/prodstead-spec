# Memos: high-level design

Memos is one Go program. It has the API, the web app, the file server and an address for AI tools inside, and it listens on one port.
It keeps its data in one database: SQLite, MySQL or PostgreSQL. SQLite is the default and needs no other server.
There is no queue server, no cache server and no worker process. This document is for architects.
It covers memos, tags and filters, files, comments, reactions, accounts, webhooks, and how the program serves all of it.
It leaves out spaces (shared areas for groups), AI functions, share links, sign-in through other services, statistics and the configuration files.

## 1. The system in short

A person opens the web app and writes a note. The web app keeps the note in the browser and sends it to the API. The API saves it in the database, tells the open pages that something changed, and calls the webhooks of the author.
Scripts use the same functions through REST. AI tools use them through MCP, a protocol for tools.

Places: [`cmd/memos/main.go:59-61`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/cmd/memos/main.go#L59-L61), [`store/db/db.go:18-27`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/db.go#L18-L27), [`server/server.go:152-157`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L152-L157)

## 2. What is around it

```mermaid
flowchart LR
  browser["Browser with the web app"] -->|"calls and files"| memos["Memos"]
  script["Script"] -->|"REST"| memos
  tool["AI tool"] -->|"MCP"| memos
  memos -->|"SQL"| db["SQLite, MySQL or PostgreSQL"]
  memos -->|"files"| disk["Local disk"]
  memos -->|"files, if chosen"| s3["S3 store"]
  memos -->|"signed POST"| hook["Webhook receiver"]
  memos -->|"notifications, if set up"| mail["Email server"]
```

| Outside system | What Memos does when it does not answer |
| --- | --- |
| Database | Calls fail. `/healthz` waits 2 seconds and then answers 503 ([`server/server.go:86-94`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L86-L94)). |
| S3 store | The upload fails, and no row for the file is made ([`server/api/attachment_service.go:262-264`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L262-L264)). |
| Webhook receiver | The save has already worked. After at most 30 seconds the program gives up and writes a line into the log ([`internal/webhook/webhook.go:26-50`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L26-L50)). |
| Email server | The notification is still in the app. The email runs on its own and a failure goes into the log ([`internal/email/email.go:55`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/email/email.go#L55)). |

Where the picture comes from: [`server/api/api.go:252-266`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L252-L266), [`server/mcp/service.go:152-164`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/mcp/service.go#L152-L164), [`store/db/db.go:18-27`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/db.go#L18-L27), [`server/api/attachment_service_storage.go:84-198`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service_storage.go#L84-L198), [`server/api/notification_email.go:11-28`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/notification_email.go#L11-L28)

## 3. The parts

| Part | Its job | Place |
| --- | --- | --- |
| Web app | React pages, the editor, and a store in the browser for unsent memos | `web/src/` |
| Web app server | Gives out the built web app, which is inside the program | [`server/frontend/frontend.go:20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/frontend/frontend.go#L20) |
| API | All functions, in two forms: Connect and REST | [`server/api/api.go:195-267`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L195-L267) |
| File server | Gives out files and small pictures | [`server/fileserver/fileserver.go:144`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/fileserver/fileserver.go#L144) |
| MCP service | Gives API functions to AI tools | [`server/mcp/service.go:152-164`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/mcp/service.go#L152-L164) |
| Live signal | Tells open pages that something changed | [`server/api/sse_hub.go:19-23`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_hub.go#L19-L23) |
| Core | Rules that several parts need, such as who may read a memo | `core/README.md` |
| Filter | Turns a filter text into SQL | [`filter/README.md:8-20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/README.md#L8-L20) |
| Markdown | Finds tags, title and links in the text | [`markdown/markdown.go:567-650`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/markdown/markdown.go#L567-L650) |
| Store | All database work, with one driver for each database | [`store/driver.go:8-157`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/driver.go#L8-L157) |
| Background jobs | Compute tags again after an upgrade, and keep the search index of the AI functions | [`server/server.go:168-182`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L168-L182) |

## 4. How the parts talk

```mermaid
flowchart TD
  port["One HTTP port"] -->|"pages"| front["Web app server"]
  port -->|"file addresses"| files["File server"]
  port -->|"calls"| api["API"]
  port -->|"tool calls"| mcp["MCP service"]
  mcp -->|"the same call, inside the program"| api
  api -->|"read rules"| core["Core"]
  files -->|"read rules"| core
  api -->|"text"| md["Markdown"]
  api -->|"rows"| store["Store"]
  store -->|"filter text"| filter["Filter"]
  store -->|"SQL"| db["Database"]
  api -->|"memo changed"| live["Live signal"]
```

- The web app uses **Connect**, a form of remote calls over HTTP, with binary messages. Scripts use **REST** with JSON. Both forms come from the same `.proto` files and end in the same Go functions.
- The MCP service makes its tools from the API description. It does not call the network. It gives the request to the same handler inside the program.
- The live signal is an open HTTP answer (server-sent events). It goes to the open pages of people who are signed in. For a memo it carries only `memo.changed`, no text and no name. The page then loads its lists again, with its own rights.

Where the picture comes from: [`server/server.go:99-126`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L99-L126), [`server/api/api.go:196-266`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L196-L266), [`server/mcp/service.go:120-129`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/mcp/service.go#L120-L129), [`store/db/sqlite/memo.go:121-192`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo.go#L121-L192), [`server/api/sse_hub.go:77-83`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_hub.go#L77-L83), [`web/src/connect.ts:190-195`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/connect.ts#L190-L195), [`web/src/hooks/useLiveMemoRefresh.ts:123-131`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useLiveMemoRefresh.ts#L123-L131)

## 5. The data

| Data | Where the right copy is | What is kept twice |
| --- | --- | --- |
| Memo text | table `memo`, column `content` | an unsent memo, and a reading copy, are in the browser |
| Tags, title and marks of a memo | computed from the text | a copy in `memo.payload`, made again on each change of the text |
| File bytes | disk, S3 or the column `blob` | the row in `attachment` says which one; small pictures are made on request and kept |
| Comments | table `memo`, like all memos | the link to the parent is in `memo_relation` |
| Preferences and webhooks | table `user_setting` | a cache in memory for 10 minutes |
| Settings of the instance | table `system_setting` | a cache in memory for 10 minutes |

The text is always right, and the tags follow it. When a new version reads the text in another way, a background job computes the copy again for all memos.

Places: [`store/migration/sqlite/LATEST.sql:27-102`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L27-L102), [`store/store.go:42-55`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/store.go#L42-L55), [`core/memopayload/runner.go:26`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L26), [`core/memopayload/runner.go:50-80`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L50-L80), [`store/instance_setting.go:302-305`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/instance_setting.go#L302-L305)

## 6. Two important flows

### write-a-memo

```mermaid
sequenceDiagram
  participant W as Web app
  participant A as API
  participant D as Database
  participant O as Other open pages
  participant H as Webhook receiver
  W->>W: keep the memo in the browser
  W->>A: CreateMemo with an ID made here
  A->>A: read tags and title from the text
  A->>D: memo, files and references in one transaction
  D-->>A: saved
  A-->>H: signed POST, through a queue in memory
  A-->>O: memo.changed
  A->>W: the saved memo
  W->>W: remove the copy that waited
  O->>A: load the lists again
```

The ID is made in the browser. So a second try after a lost answer does not make a second memo. The server says that the memo exists, and the web app fetches it.

Places: [`web/src/hooks/useMemoQueries.ts:472-504`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useMemoQueries.ts#L472-L504), [`web/src/lib/offline/README.md:34-39`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L34-L39), [`server/api/memo_service.go:48-60`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L48-L60), [`server/api/memo_service.go:92-130`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L92-L130)

### browse-my-memos with a filter

```mermaid
sequenceDiagram
  participant W as Web app
  participant A as API
  participant F as Filter
  participant S as Store
  participant D as Database
  W->>A: ListMemos with a filter and an order
  A->>F: is this filter correct?
  F-->>A: yes
  A->>S: find with filter and reader
  S->>F: write this filter as SQL for this database
  F-->>S: a condition and its values
  S->>D: one SELECT with filter and read rules
  D-->>A: one row more than the page needs
  A-->>W: the page and a token for the next one
```

The read rules are a condition in the same SELECT. So a page is full also when many memos are hidden from this reader. The extra row says whether there is a next page.

Places: [`server/api/memo_service.go:141-200`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L141-L200), [`server/api/filter_access.go:15-41`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/filter_access.go#L15-L41), [`store/db/sqlite/memo.go:121-249`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo.go#L121-L249), [`store/db/sqlite/memo_access.go:12-45`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_access.go#L12-L45)

## 7. How it runs

- **One program.** The web app is built first and then put into the Go program. Without settings it uses SQLite and port 8081. The Docker image uses port 5230 and keeps its data in `/var/opt/memos`.
- **Settings.** Flags, or variables that start with `MEMOS_`. The address of the database is `MEMOS_DSN`. It can come from a file in Docker.
- **Settings in the database.** The place of files, limits, and who may register are changed in the web app by an admin.
- **A new version.** At the start the program compares the version of the tables with its own. It runs the missing SQL files and then opens the port. A database that is newer than the program stops the start.
- **Several servers on one database.** The upgrade guide says: make a backup, stop all, start one new server, and then the others.
- **Stop.** The program closes the live signals, waits up to 10 seconds for open calls, stops the jobs and closes the database.

Places: `scripts/Dockerfile`, [`cmd/memos/main.go:59-104`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/cmd/memos/main.go#L59-L104), [`cmd/memos/main.go:150-199`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/cmd/memos/main.go#L150-L199), [`scripts/entrypoint.sh:50`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/scripts/entrypoint.sh#L50), [`store/migrator.go:98-133`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migrator.go#L98-L133), [`store/migration/README.md:31-36`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/README.md#L31-L36), [`server/server.go:191-208`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L191-L208)

## 8. When something fails

| What fails | What happens |
| --- | --- |
| The network of the user | New memos wait in the browser. Editing pauses. ([`web/src/lib/offline/README.md:25-39`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L25-L39)) |
| The server refuses a waiting memo | It stays on the device with "Couldn't sync". An unclear server error gets five tries first. ([`web/src/lib/offline/README.md:27-30`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L27-L30)) |
| Two changes meet | The second one gets "memo state changed", and nothing of it is saved. This is only for changes that overlap in time. ([`store/db/sqlite/memo_attachment.go:79-81`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L79-L81)) |
| The row of a file cannot be saved | The bytes that were already written are removed again. ([`server/api/attachment_service.go:268-286`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L268-L286)) |
| A webhook fails | It is not sent again. The log has a line. ([`internal/webhook/webhook.go:41-54`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L41-L54)) |
| The live signal breaks | The page connects again after 1 to 30 seconds and loads its lists again. ([`web/src/hooks/useLiveMemoRefresh.ts:14-21`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useLiveMemoRefresh.ts#L14-L21)) |
| A handler crashes | This one call gets "internal server error". The program goes on. ([`server/api/connect_interceptors.go:177-187`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/connect_interceptors.go#L177-L187)) |

## 9. The big decisions

| Decision | Reason |
| --- | --- |
| One program with everything inside | Not written in the code we read. Probably because the users run it themselves, often on a small machine. |
| Three databases, with SQL written by hand for each | Not written. Probably so that a small instance needs no database server. The price: each change of a table is made three times. |
| A comment is a memo | Not written. The effect is that files, reactions and replies work in comments with no extra code. |
| The live signal has no content | Written: it carries nothing that depends on the rights of the reader ([`server/api/sse_hub.go:77-80`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_hub.go#L77-L80)). |
| Tags are computed on save, not on read | Not written. Probably so that a filter by tag can run in the database. |
| Save in the browser first, also with a network | Written: there is no separate offline path, so one path is used and tested ([`web/src/lib/offline/README.md:34-35`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L34-L35)). |

## 10. Limits

- The live signal and the queue for webhooks are in the memory of one process. With two servers, a change on one gives no live signal to the pages on the other ([`server/api/sse_hub.go:19-23`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_hub.go#L19-L23)).
- The webhook queue has 128 places and 4 workers. When it is full, a message is dropped and the log says so ([`internal/webhook/webhook.go:38-54`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L38-L54), [`internal/webhook/webhook.go:197-203`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L197-L203)).
- A normal call can carry 16 MiB, and a call with a whole file 256 MiB. A file can also be uploaded in parts ([`server/api/api.go:34-40`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L34-L40)).
- Files in S3 go through the server, not straight to the browser, so the server carries that traffic ([`server/fileserver/fileserver.go:421-461`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/fileserver/fileserver.go#L421-L461)).
- SQLite has one writer at a time. A write waits up to 10 seconds for its turn ([`store/db/sqlite/sqlite.go:73`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/sqlite.go#L73)).
- In MySQL the columns for text and files are smaller than the limits can be. See question 4.
