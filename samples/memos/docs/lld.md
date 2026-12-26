# Memos: low-level design

This document is for engineers who will change the code. It covers memos, tags and filters, files, comments, reactions, accounts, webhooks, and serving with three databases.
It leaves out spaces (shared areas for groups), AI functions, share links, sign-in through other services, statistics and the configuration files.
Three things to know first: a comment is a row in the table `memo`; each SQL statement exists three times, once for each database; tags are computed from the text on each save.

## 1. Map of the code

```mermaid
flowchart TD
  cmd["cmd/memos: start"] --> server["server: transports"]
  server --> core["core: rules"]
  server --> store["store: data"]
  server --> md["markdown"]
  core --> store
  core --> md
  store --> filter["filter: text to SQL"]
  store --> prov["provider: S3, AI, sign-in"]
  server --> proto["proto: API and stored types"]
  store --> proto
  web["web: React app"] -->|"HTTP"| server
```

An arrow means "uses". The linter checks the direction: `store` must not import `core` or `server`, and `core` must not import `server`. All parts may use `internal`, which has small helpers with no knowledge of Memos data.

Where the picture comes from: [`.golangci.yaml:21-70`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/.golangci.yaml#L21-L70), `core/README.md`, `internal/README.md`, `provider/README.md`

## 2. One request from start to end

A member saves a changed text in the web app.

```mermaid
sequenceDiagram
  participant W as Web app
  participant I as Interceptors
  participant M as UpdateMemo
  participant K as Markdown
  participant S as Store
  participant D as Driver
  W->>I: UpdateMemo with memo and update mask
  I->>I: metadata, log, recovery, sign-in
  I->>M: call with the user in the context
  M->>S: read the memo
  M->>M: may this user change it?
  M->>K: tags and marks of the new text
  M->>S: ApplyMemoMutation with the old text
  S->>D: BEGIN, compare, write, COMMIT
  D-->>M: done, or memo changed
  M->>M: mentions, webhook, live signal
  M-->>W: the new memo
```

1. [`server/api/api.go:252-266`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L252-L266) looks at the path and picks Connect or REST.
2. [`server/api/api.go:229-234`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L229-L234) has the order of the interceptors. REST has its own middleware for the sign-in and ends in the same function.
3. [`server/api/memo_service.go:359-361`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L359-L361) refuses a call without an update mask.
4. [`server/api/memo_service.go:385`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L385) asks `authorizeMemoManagement` if this user may change the memo.
5. [`server/api/memo_service.go:444-457`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L444-L457) checks the size, sets the text and computes the tags again.
6. [`server/api/memo_service.go:530-536`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L530-L536) picks the way to write. Text, files or references need the big transaction. Other fields use a simple update.
7. [`store/db/sqlite/memo_attachment.go:15-155`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L15-L155) is that transaction for SQLite.
8. [`server/api/memo_service.go:544-551`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L544-L551) reads the new state and does the work that comes after a save.

## 3. The modules

| Module | Its job | What it hides |
| --- | --- | --- |
| `server/api` | one file or more for each service; checks input, asks for rights, calls the store | the two transports |
| `server/fileserver` | the bytes of files, small pictures, parts of a file | where the bytes lie |
| `server/mcp` | makes tools from the API description | that a tool call is an API call |
| `core/access` | who may read or change a memo | the audience rules |
| `core/memopayload` | fills `memo.payload` from the text, and does it again for all memos | the version of this computation |
| `core/usagelimit` | which limits are true for a user | the list of limit sets |
| `filter` | parses a filter and writes SQL for each database | the differences in SQL |
| `markdown` | the parser and what is taken out of a text | the Markdown library |
| `store` | caches, checks and the interface `Driver` | which database it is |
| `store/db/<name>` | the SQL | locks and transactions |
| `web/src/lib/offline` | unsent memos, drafts, reading copy | the database in the browser |

Places: [`core/access/memo.go:91-156`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L91-L156), [`core/memopayload/runner.go:136-150`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L136-L150), [`core/usagelimit/usagelimit.go:1-10`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/usagelimit/usagelimit.go#L1-L10), [`filter/README.md:8-20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/README.md#L8-L20), [`store/driver.go:8-157`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/driver.go#L8-L157)

## 4. The data

```mermaid
erDiagram
  user ||--o{ memo : "writes"
  user ||--o{ user_setting : "has"
  user ||--o{ attachment : "uploads"
  user ||--o{ reaction : "gives"
  user ||--o{ inbox : "receives"
  memo |o--o{ attachment : "holds"
  memo ||--o{ reaction : "gets"
  memo ||--o{ memo_relation : "points from"
  memo ||--o{ memo_relation : "points to"
```

- `memo_relation` has a type. `COMMENT` goes from the comment to its parent. `REFERENCE` goes from a memo to a memo that it names.
- `user_setting` has one row for each user and key. The value is JSON made from a protobuf type. Webhooks are a list in one such row.
- `memo.payload` is JSON with the tags, the marks and the place on the map.

| Rule | Who makes sure |
| --- | --- |
| one reaction for each user, memo and kind | the database ([`store/migration/sqlite/LATEST.sql:131`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L131)) |
| `row_status` and `visibility` have only known values | the database, in SQLite with `CHECK` ([`store/migration/sqlite/LATEST.sql:62-64`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L62-L64)) |
| a memo, a user or a file that is named in a row exists | the code; foreign keys are off ([`store/db/sqlite/sqlite.go:41-42`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/sqlite.go#L41-L42)) |
| all rows of a deleted memo go too | the code ([`store/db/sqlite/memo_delete_policy.go:12-73`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L12-L73)) |
| a comment has one parent that never changes | the code: an update has no path for the parent ([`server/api/memo_service.go:493-494`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L493-L494)) |

Where the picture comes from: [`store/migration/sqlite/LATEST.sql:10-132`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L10-L132), [`store/user_setting.go:413-451`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/user_setting.go#L413-L451)

## 5. States, and where they change

| Thing | States | Places that change them |
| --- | --- | --- |
| memo | `NORMAL`, `ARCHIVED` | [`server/api/memo_service.go:460-462`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L460-L462) |
| account | `NORMAL`, `ARCHIVED` | [`server/api/user_service.go:451-456`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L451-L456) |
| notification | `UNREAD`, `ARCHIVED` | [`store/inbox.go:12-17`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/inbox.go#L12-L17) has the values |
| unsent memo in the browser | waiting, could not sync | [`web/src/lib/offline/outbox-drain.ts:47`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/outbox-drain.ts#L47) |

The API says `NORMAL` and `ARCHIVED` in the field `state`. The database says the same in `row_status`.

## 6. What must happen together

- **A save with text, files or references.** One transaction writes the memo, ties the files to it, removes the files that were taken out and replaces the references. The type `MemoMutation` has all of it. Places: [`store/memo_attachment.go:25-47`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/memo_attachment.go#L25-L47), [`store/db/sqlite/memo_attachment.go:15-155`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L15-L155).
- **A new comment.** The memo and its `COMMENT` row are in the same transaction. Place: [`store/db/sqlite/memo_attachment.go:34-59`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L34-L59).
- **Remove a memo.** The memo, all comments under it, and their files, reactions and relations go in one transaction. The bytes on the disk or in S3 are removed after the commit. Places: [`store/db/sqlite/memo_delete_policy.go:12-73`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L12-L73), [`server/api/memo_service.go:602-610`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L602-L610).
- **Not in the transaction:** webhooks, notifications and the live signal. They come after the commit. An error there is logged, and the save stays. Place: [`server/api/memo_service.go:115-128`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L115-L128).

## 7. Two at the same time

| Case | What the code does |
| --- | --- |
| Two saves of one memo overlap | The transaction compares the author and the text with what the request read at its start. If they differ, it stops with `ErrMemoMutationConflict` ([`store/db/sqlite/memo_attachment.go:79-81`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L79-L81)). |
| Two saves, one after the other | The last one wins, but only for the fields in its mask. |
| SQLite | `BEGIN IMMEDIATE` takes the write lock first ([`store/db/sqlite/memo_attachment.go:22`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L22)). |
| PostgreSQL and MySQL | A serializable transaction, and `SELECT … FOR UPDATE` on the rows ([`store/db/postgres/memo_attachment.go:16-27`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/postgres/memo_attachment.go#L16-L27), [`store/db/mysql/memo_attachment.go:16-27`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/mysql/memo_attachment.go#L16-L27)). |
| Two changes of the webhooks of a user | A lock in the process, because all webhooks are in one row ([`store/user_setting.go:415`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/user_setting.go#L415)). |
| Two first accounts | `CreateUserIfNoUsers` makes the account only when there is no user yet ([`store/user.go:138-168`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/user.go#L138-L168)). |
| The job that computes tags again meets an edit | The job writes only if the text is still the one it read ([`core/memopayload/runner.go:110-115`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L110-L115)). |

## 8. Parts that are not obvious

**From a filter to SQL.** A filter such as `tag in ["work"] && pinned` is in CEL, a small expression language from Google. The code does not run it on each memo. It makes three steps:

1. `Compile` parses the text and checks it against the known fields ([`filter/engine.go:54-77`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/engine.go#L54-L77)).
2. The result becomes a tree of conditions of its own (`filter/ir.go`).
3. `Render` writes the tree as SQL for one of the three databases, with the values apart ([`filter/engine.go:102-105`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/engine.go#L102-L105)).

**Tags with a slash.** `#work/plan` is stored as `work/plan` and also as `work`. So a filter for `work` needs no special search ([`markdown/markdown.go:161-170`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/markdown/markdown.go#L161-L170)).

**The order of files.** There is no column for the order of the files in a memo. The code writes `updated_ts` as now plus 0, 1, 2 and so on, from the last file to the first. The list is sorted by this time. So a rename of a file must keep this time ([`server/api/memo_attachment_service.go:125-134`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_attachment_service.go#L125-L134), [`server/api/attachment_service.go:446-455`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L446-L455)).

**All comments under a memo.** The code goes down level by level. It asks for the comments of the last level until there are none ([`store/db/sqlite/memo_delete_policy.go:75-112`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L75-L112)).

**Live updates with many tabs.** One tab holds a lock in the browser and keeps the connection. It tells the other tabs ([`web/src/hooks/useLiveMemoRefresh.ts:20-21`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useLiveMemoRefresh.ts#L20-L21)).

## 9. How errors travel

1. A driver returns a named error, such as `ErrMemoMutationConflict`, or wraps the error of the database ([`store/memo_attachment.go:9-11`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/memo_attachment.go#L9-L11)).
2. The service turns it into a gRPC status. `mapMemoWriteError` is the example for memos ([`server/api/memo_access.go:180-201`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_access.go#L180-L201)).
3. Connect sends this status. REST turns it into an HTTP status. A text that is too long becomes 413 ([`server/api/api.go:314-321`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/api.go#L314-L321)).
4. The log writes mistakes of the caller as INFO and failures of the server as ERROR ([`server/api/connect_interceptors.go:138-165`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/connect_interceptors.go#L138-L165)).
5. The web app shows a text for the known cases. When the answer is `Unauthenticated`, it gets a new access token and repeats the call once ([`web/src/connect.ts:158-184`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/connect.ts#L158-L184)).

## 10. Conventions

- **Names, not numbers.** The API speaks of `memos/{id}` and `users/{username}`. The numbers of the rows stay inside ([`proto/api/user_service.proto:321`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L321)).
- **Update mask.** Each update names the fields that change. A field that is not in the mask is not touched ([`server/api/memo_service.go:359-361`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L359-L361)).
- **Wrap errors** with `errors.Wrap(err, "failed to …")` from `github.com/pkg/errors` ([`.golangci.yaml:146`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/.golangci.yaml#L146)).
- **No package `util` or `common`.** A new helper goes into a package with a real name (`internal/README.md`).
- **Migration files** are `store/migration/<database>/<YY.MM>/NN__description.sql` ([`store/migration/README.md:19`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/README.md#L19)).
- **Page size** is 50 when the caller says nothing, and at most 1000 ([`server/api/common.go:15-20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/common.go#L15-L20)).

## 11. Where to change what

**A new field of a memo**

1. `proto/api/memo_service.proto`: add the field, then generate the code.
2. `store/migration/` for all three databases: a new file, and the same change in `LATEST.sql`.
3. `store/memo.go`: the types `Memo`, `FindMemo` and `UpdateMemo`.
4. `store/db/sqlite/memo.go`, and the same file for `postgres` and `mysql`: the SQL.
5. `server/api/memo_service_converter.go` and the switch in [`server/api/memo_service.go:439-496`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L439-L496).
6. [`web/src/components/MemoEditor/edit/services/memoService.ts:39-102`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoEditor/edit/services/memoService.ts#L39-L102): put it into the mask.

**A new field in the filter**

1. [`filter/schema.go:147-161`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/schema.go#L147-L161): name, type and column.
2. `filter/render.go`: only if the SQL is of a new kind.
3. [`proto/api/memo_service.proto:317`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L317): the documentation of the filter.

**A new event for webhooks**

1. [`server/api/memo_service_webhooks.go:18-33`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_webhooks.go#L18-L33): the name of the event.
2. The place in `server/api/` where the thing happens: the call after the commit.

**A new setting of a user**

1. `proto/api/user_service.proto` and the stored type in `proto/store/`.
2. [`server/api/user_service_settings.go:107-125`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_settings.go#L107-L125): which fields can change.
3. The settings page in `web/src/components/Settings/`.

## 12. Tests

| Tests | What they cover | How to run |
| --- | --- | --- |
| `store/test/` | the drivers with SQLite, MySQL, MariaDB and PostgreSQL; needs Docker | `go test -v ./store/...` |
| the same with one database | for example only SQLite, without Docker | `DRIVER=sqlite go test -v ./store/test/...` |
| `server/api/test/` | the services from outside, with a real store | `go test ./server/api/...` |
| `server/test/` | the whole server with its addresses | `go test ./server/test/...` |
| next to the code | filter, Markdown, core rules | `go test ./filter/... ./markdown/... ./core/...` |
| `web/tests/` | the web app | `pnpm test` in `web/` |
| offline tests | the browser without a network | `pnpm test:offline` in `web/` |

We did not run them. Places: `store/test/README.md`, [`.github/workflows/backend-tests.yml:52-79`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/.github/workflows/backend-tests.yml#L52-L79), `web/package.json`
