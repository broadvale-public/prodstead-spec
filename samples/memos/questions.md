# Questions

These are points where two places in the code or its documentation do not say the same thing. They come from reading.
Each one may have a good reason that we do not know.

## 1. Should a sort by name sort by name?
- **What happens:** The documentation of `ListMemos` names four sort fields: `pinned`, `create_time`, `update_time` and `name`. The code accepts `name`, but treats it like `create_time`. So `order_by: "name asc"` gives the oldest memo first.
- **Where:** [`proto/api/memo_service.proto:346`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L346), [`server/api/memo_service_query.go:43`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_query.go#L43), [`store/db/sqlite/memo.go:204-214`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo.go#L204-L214)
- **Seen by:** reading. Nobody ran it.
- **Question:** Is `name` kept only so that old callers do not get an error? Then a line in the documentation would help.
- **Answer:**

## 2. Should the three ways to add a file to a memo have the same effects?
- **What happens:** `UpdateMemo` with `attachments` sends the `memos.memo.updated` webhook and keeps the time of the last change, unless the caller also names `update_time`. `SetMemoAttachments` sends the webhook and always sets the time to now. `CreateAttachment` with a `memo` sends only the live signal: no webhook, and the time stays.
- **Where:** [`server/api/memo_service.go:469-477`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L469-L477), [`server/api/memo_attachment_service.go:52-60`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_attachment_service.go#L52-L60), [`server/api/attachment_service.go:287-289`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L287-L289)
- **Seen by:** reading. Nobody ran it. A design note says that `UpdateMemo` keeps the time on purpose ([`docs/design/multi-spaces.md:292`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/docs/design/multi-spaces.md#L292)). We found no such note for the other two.
- **Question:** Should a receiver of webhooks also hear about a file that was uploaded straight into a memo?
- **Answer:**

## 3. Should the author of a comment get a webhook when the comment is created?
- **What happens:** A new comment sends `memos.memo.comment.created` to the webhooks of the author of the parent memo. When the comment is by somebody else, the webhooks of that person get nothing. When the same comment is changed or removed later, its own author's webhooks do get `memos.memo.updated` or `memos.memo.deleted`. So a receiver can hear about a change of a memo that it never heard of.
- **Where:** [`server/api/memo_service.go:115-123`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L115-L123), [`server/api/memo_service_webhooks.go:78-84`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_webhooks.go#L78-L84), [`server/api/memo_service_webhooks.go:100-106`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_webhooks.go#L100-L106)
- **Seen by:** reading. Nobody ran it.
- **Question:** Is this on purpose?
- **Answer:**

## 4. Do the size limits fit the columns in MySQL?
- **What happens:** An admin can set the limits for the text of a memo and for a file, also to "no limit". In MySQL the text is in a `TEXT` column and a file in a `MEDIUMBLOB` column. MySQL documents these as at most 64 KiB and 16 MiB. The start value for a file is 32 MiB. So with MySQL, and with files kept in the database, a file of 20 MiB passes the limit but does not fit the column. The same is true for a text of 100 KiB after an admin raises that limit. The start values for text (8 KiB) and for the place of files (the disk) do not have this problem.
- **Where:** [`store/migration/mysql/LATEST.sql:62`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/mysql/LATEST.sql#L62), [`store/migration/mysql/LATEST.sql:91`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/mysql/LATEST.sql#L91), [`store/usage_limit.go:22`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/usage_limit.go#L22), [`core/usagelimit/usagelimit.go:142`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/usagelimit/usagelimit.go#L142), [`server/api/attachment_service_storage.go:192-198`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service_storage.go#L192-L198)
- **Seen by:** reading. Nobody ran it, and we did not look at what MySQL answers.
- **Question:** Should the limits page say this for MySQL, or should the columns be larger?
- **Answer:**

## 5. Is `users/1` still a good example for the filter?
- **What happens:** The documentation of the memo filter gives `"users/1"` as an example for `creator`. That looks like a number of a user. The filter compares with the username, and the documentation of `User` also says that the name holds the username. Somebody who follows the example with a number gets an empty list.
- **Where:** [`proto/api/memo_service.proto:317`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L317), [`filter/schema.go:147-155`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/schema.go#L147-L155), [`proto/api/user_service.proto:321`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L321)
- **Seen by:** reading. Nobody ran it.
- **Question:** Would an example such as `"users/alice"` be clearer?
- **Answer:**
