# Evidence

One line for each fact: the fact, the place in the code, the words that stand there. The paths start at the root of the Memos repo.

## Ways in

There are 110 ways in. 98 are functions of the API, each one an `rpc` line in `proto/api/*.proto`. A function can be
called in two forms (Connect and REST) and is counted once. 10 are other web addresses. 2 are background jobs.
21 of them are behind the flows of the package. 21 more are described in the documents without a flow of their own. 68 are left out.
The start commands (`memos`, `memos version`, and `memos config` with `validate`, `plan`, `apply` and `state`) are not counted here.

- In the package: list, open, write, change and remove a memo | [`proto/api/memo_service.proto:24-60`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L24-L60) | `ListMemos lists the memos the caller can read, comments included. Narrow`
- In the package: the files and the reactions of a memo (5 functions) | [`proto/api/memo_service.proto:88`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L88) | `rpc SetMemoAttachments(SetMemoAttachmentsRequest) returns (google.protobuf.Empty) {`
- In the package: upload in one request or in parts, list, open (4) | [`proto/api/attachment_service.proto:66`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/attachment_service.proto#L66) | `rpc UploadAttachment(UploadAttachmentRequest) returns (UploadAttachmentResponse) {`
- In the package: create and change an account (2) | [`proto/api/user_service.proto:46`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L46) | `rpc CreateUser(CreateUserRequest) returns (User) {`
- In the package: read and change the preferences (2) | [`proto/api/user_service.proto:88`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L88) | `rpc UpdateUserSetting(UpdateUserSettingRequest) returns (UserSetting) {`
- In the package: add a webhook (1) | [`proto/api/user_service.proto:209`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L209) | `rpc CreateUserWebhook(CreateUserWebhookRequest) returns (UserWebhook) {`
- In the package: the bytes of a file, with and without its name in the address (2) | [`server/fileserver/fileserver.go:144`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/fileserver/fileserver.go#L144) | `mux.Handle("/file/attachments/{uid}", httphandler.GET(httphandler.Func(s.serveAttachmentFile),`
- Described only: sign in, refresh, current user, sign out (4) | [`proto/api/auth_service.proto:19`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/auth_service.proto#L19) | `rpc SignIn(SignInRequest) returns (SignInResponse) {`
- Described only: references between memos (2) | [`proto/api/memo_service.proto:105`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L105) | `rpc SetMemoRelations(SetMemoRelationsRequest) returns (google.protobuf.Empty) {`
- Described only: notifications (3), and remove an account (1) | [`proto/api/user_service.proto:179`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L179) | `rpc ListUserNotifications(ListUserNotificationsRequest) returns (ListUserNotificationsResponse)`
- Described only: list, change and remove webhooks, and read the signing secret (4) | [`proto/api/user_service.proto:202`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/user_service.proto#L202) | `rpc ListUserWebhooks(ListUserWebhooksRequest) returns (ListUserWebhooksResponse) {`
- Described only: rename and remove a file (3) | [`proto/api/attachment_service.proto:49`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/attachment_service.proto#L49) | `rpc DeleteAttachment(DeleteAttachmentRequest) returns (google.protobuf.Empty) {`
- Described only: the live signal | [`server/api/sse_handler.go:24`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_handler.go#L24) | `mux.Handle("/api/sse", httphandler.GET(httphandler.Func(func(w http.ResponseWriter, r *http.Req`
- Described only: the health address | [`server/server.go:86`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L86) | `mux.Handle("/healthz", httphandler.GET(httphandler.Func(func(w http.ResponseWriter, r *http.Req`
- Described only: the web app | [`server/frontend/frontend.go:55`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/frontend/frontend.go#L55) | `mux.Handle("/", s.Handler(fallback))`
- Described only: the job that computes tags again after an upgrade | [`server/server.go:178`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L178) | `if err := runner.Backfill(ctx); err != nil && ctx.Err() == nil {`

## Things

- A memo has a text, an audience, a pin and two times | [`store/migration/sqlite/LATEST.sql:56-68`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L56-L68) | `CREATE TABLE memo (`
- A memo is active or archived | [`store/migration/sqlite/LATEST.sql:62`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L62) | `row_status TEXT NOT NULL CHECK (row_status IN ('NORMAL', 'ARCHIVED')) DEFAULT 'NORMAL',`
- The audience is private, protected, public or space | [`store/migration/sqlite/LATEST.sql:64`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L64) | `visibility TEXT NOT NULL CHECK (visibility IN ('PUBLIC', 'PROTECTED', 'PRIVATE', 'SPACE')) DEFA`
- A memo without a chosen audience is private | [`server/api/memo_service_converter.go:438`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_converter.go#L438) | `case apipb.Visibility_VISIBILITY_UNSPECIFIED, apipb.Visibility_PRIVATE:`
- A comment is a memo with a parent, and the parent does not change | [`proto/api/memo_service.proto:250`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/proto/api/memo_service.proto#L250) | `Optional. Immutable. The memo this memo comments on. Set it on creation`
- The tie to the parent is a row of type COMMENT | [`store/db/sqlite/memo_attachment.go:161`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L161) | `` if _, err := executor.ExecContext(ctx, `INSERT INTO memo_relation (memo_id, related_memo_id, ty ``
- Tags and marks such as "has a link" are computed from the text | [`core/memopayload/runner.go:147`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/memopayload/runner.go#L147) | `memo.Payload.Tags = data.Tags`
- A tag with a slash also counts as its parent tag | [`markdown/markdown.go:168`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/markdown/markdown.go#L168) | `tags = append(tags, value[:offset-1])`
- A file has a name, an owner and at most one memo | [`store/migration/sqlite/LATEST.sql:95`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L95) | `memo_id INTEGER,`
- One member can give one reaction of a kind to a memo once | [`store/migration/sqlite/LATEST.sql:131`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L131) | `UNIQUE(creator_id, memo_id, reaction_type)`
- An account is active or archived | [`store/migration/sqlite/LATEST.sql:14`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L14) | `row_status TEXT NOT NULL CHECK (row_status IN ('NORMAL', 'ARCHIVED')) DEFAULT 'NORMAL',`
- Preferences and webhooks are values in one table, one row for each key | [`store/migration/sqlite/LATEST.sql:27-32`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migration/sqlite/LATEST.sql#L27-L32) | `CREATE TABLE user_setting (`
- A webhook has a title, an address and a signing secret | [`server/api/user_service_webhooks.go:99-104`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_webhooks.go#L99-L104) | `webhook := &storepb.WebhooksUserSetting_Webhook{`
- Without a saved preference, the first audience is private | [`server/api/user_service.go:596`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L596) | `MemoVisibility: "PRIVATE",`

## Actors and access

- Everybody who is signed in can read a protected memo | [`core/access/memo.go:132-135`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L132-L135) | `case store.Protected:`
- A public memo is open to visitors when the instance allows it | [`core/access/memo.go:124-127`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L124-L127) | `case store.Public:`
- A private memo is for its author | [`core/access/memo.go:141`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L141) | `if !viewerIsAuthor {`
- An archived memo is for its author | [`core/access/memo.go:114`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L114) | `if memo.RowStatus == store.Archived && !viewerIsAuthor {`
- An admin can open a memo by its name | [`core/access/memo.go:108`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L108) | `if IsInstanceAdmin(ctx.Viewer) {`
- The lists of an admin keep to the audience | [`core/access/memo.go:65`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L65) | `validity still applies, and collection listings keep the audience predicate`
- The creator or an admin can change and remove a memo | [`core/access/memo.go:83`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L83) | `return IsActiveUser(actor) && (actor.ID == creatorID || actor.Role == store.RoleAdmin)`
- A file follows the audience of its memo | [`server/api/attachment_service.go:659`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L659) | `For linked attachments, access follows the memo's visibility rules.`
- A file without a memo is for the person who uploaded it | [`server/api/attachment_service.go:658`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L658) | `For unlinked attachments (no memo), only the creator can access.`
- The instance starts private, or public when an instance URL is set at the first start | [`store/migrator.go:139-141`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/migrator.go#L139-L141) | `accessMode := storepb.InstanceAccessMode_INSTANCE_ACCESS_MODE_PRIVATE`

## Flows

- register: the first account gets the role admin | [`server/api/user_service.go:254`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L254) | `Role: store.RoleAdmin,`
- register: closed registration stops a new account | [`server/api/user_service.go:270`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L270) | `return nil, status.Error(codes.PermissionDenied, "user registration is not allowed")`
- archive-an-account: an archived account cannot sign in | [`server/api/auth_service.go:121`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/auth_service.go#L121) | `return nil, status.Errorf(codes.PermissionDenied, "user has been archived with username %s", ex`
- write-a-memo: the server saves the memo, its files and its references together | [`server/api/memo_service.go:92`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L92) | `if err := s.createMemoWithMutation(ctx, user, prepared.memo, commentContextMemoID, prepared.att`
- write-a-memo: the web app puts the memo into a store in the browser first | [`web/src/hooks/useMemoQueries.ts:489`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useMemoQueries.ts#L489) | `const pending = await enqueueMemo(request, user, files);`
- edit-a-memo: only the named fields change | [`server/api/memo_service.go:360`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L360) | `return nil, status.Errorf(codes.InvalidArgument, "update mask is required")`
- edit-a-memo: the time of change moves only when it is named | [`server/api/memo_service.go:469`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L469) | `case "update_time":`
- edit-a-memo: the web app names it when text, files, references or location change | [`web/src/components/MemoEditor/edit/services/memoService.ts:80`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoEditor/edit/services/memoService.ts#L80) | `if (["content", "attachments", "relations", "location"].some((key) => mask.has(key))) {`
- archive-a-memo, bring-back-a-memo: one menu entry sets the state | [`web/src/components/MemoActionMenu/hooks.ts:86`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/components/MemoActionMenu/hooks.ts#L86) | `const state = memo.state === State.ARCHIVED ? State.NORMAL : State.ARCHIVED;`
- remove-a-memo: the comments go too, at any depth | [`store/db/sqlite/memo_delete_policy.go:75-77`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L75-L77) | `listSQLiteCommentSubtreeMemoIDs returns the target memo plus every memo in`
- remove-a-memo: the web app asks first | [`web/src/locales/en.json:557`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/locales/en.json#L557) | `"delete-confirm": "Delete this memo?",`
- browse-my-memos: only top-level memos | [`web/src/lib/cel-filter.ts:7`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/cel-filter.ts#L7) | `export const TOP_LEVEL_MEMO_FILTER = "parent == null";`
- browse-my-memos: a list of archived memos has only the own ones | [`server/api/memo_service.go:154`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L154) | `memoFind.CreatorID = &currentUser.ID`
- read-public-memos: a visitor can list only when the instance allows visitors | [`server/api/memo_service.go:142`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L142) | `if currentUser == nil && !accessScope.AllowPublic {`
- add-a-file: a file can be uploaded with or without a memo | [`server/api/attachment_service.go:138`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L138) | `if request.Attachment.Memo != nil {`
- add-a-file: a file that belongs to another memo is refused | [`server/api/memo_attachment_service.go:295`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_attachment_service.go#L295) | `return nil, status.Errorf(codes.FailedPrecondition, "attachment %s is already bound to another`
- comment: an archived memo takes no comments | [`server/api/memo_service_comments.go:34`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_comments.go#L34) | `return nil, status.Errorf(codes.FailedPrecondition, "cannot comment on an archived memo")`
- comment: the author of the memo gets a notification | [`server/api/memo_service_comments.go:57-62`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_comments.go#L57-L62) | `if _, err := s.createInboxWithEmailNotification(ctx, &store.Inbox{`
- react: the same reaction again keeps one row | [`store/db/sqlite/reaction.go:45`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/reaction.go#L45) | `ON CONFLICT (creator_id, memo_id, reaction_type) DO UPDATE SET reaction_type = excluded.reactio`
- take-back-a-reaction: the person who reacted, or an admin | [`server/api/reaction_service.go:135`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/reaction_service.go#L135) | `if reaction.CreatorID != user.ID && !access.IsInstanceAdmin(user) {`
- set-preferences: only for oneself | [`server/api/user_service_settings.go:73-76`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_settings.go#L73-L76) | `Only allow user to update their own settings`
- add-a-webhook: the server makes the secret when none is given | [`server/api/user_service_webhooks.go:89-90`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service_webhooks.go#L89-L90) | `if signingSecret == "" {`

- look-after-a-memo, archive-a-memo-of-a-member, bring-back-a-memo-of-a-member, remove-a-memo-of-a-member, add-a-file-for-a-member, take-back-a-reaction-of-a-member: an admin can do what the creator can do | [`core/access/memo.go:83`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L83) | `return IsActiveUser(actor) && (actor.ID == creatorID || actor.Role == store.RoleAdmin)`
- edit-and-keep-the-time: a new text does not move the time by itself | [`server/api/memo_service.go:452`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L452) | `update.Content = &nextMemo.Content`
- pin-a-memo: a pin changes only the pin | [`server/api/memo_service.go:459`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L459) | `update.Pinned = &request.Memo.Pinned`
- open-a-public-memo: a visitor can open one memo by its name | [`core/access/memo.go:125`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/core/access/memo.go#L125) | `if ctx.AllowAnonymous {`

## Outside

- One of three databases, chosen at the start | [`store/db/db.go:18-25`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/db.go#L18-L25) | `switch profile.Driver {`
- Files lie on the disk unless a setting says something else | [`store/instance_setting.go:303`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/instance_setting.go#L303) | `defaultInstanceStorageType = storepb.InstanceStorageSetting_LOCAL`
- Files can lie in an S3 store | [`server/api/attachment_service_storage.go:158`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service_storage.go#L158) | `} else if defaultStorage.Type == storepb.StorageType_STORAGE_TYPE_S3 {`
- A webhook is a POST with a time limit of 30 seconds | [`internal/webhook/webhook.go:26`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/internal/webhook/webhook.go#L26) | `timeout = 30 * time.Second`
- A notification can also go out as an email | [`server/api/notification_email.go:16`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/notification_email.go#L16) | `s.dispatchInboxEmailNotificationBestEffort(ctx, createdInbox)`

## Secrets and settings

- Settings come from flags or from variables that start with MEMOS | [`cmd/memos/main.go:104`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/cmd/memos/main.go#L104) | `viper.SetEnvPrefix("memos")`
- The key that signs the sessions is in the database, in the field SecretKey | [`server/server.go:80`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L80) | `secret = instanceBasicSetting.SecretKey`
- The database address, MEMOS_DSN, can come from a file | [`scripts/entrypoint.sh:50`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/scripts/entrypoint.sh#L50) | `file_env "MEMOS_DSN"`
- Text is limited to 8 KiB and a file to 32 MiB until an admin changes it | [`store/usage_limit.go:40-42`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/usage_limit.go#L40-L42) | `DefaultInstanceUsageLimitsSetting is the setting in effect when none is`

## Nearly exact

- The very first account becomes an admin, also when registration is closed; `register` says role user | [`server/api/user_service.go:246`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L246) | `roleToAssign = store.RoleAdmin`
- The last active admin cannot be archived or removed; `archive-an-account` does not say it | [`server/api/user_service.go:541`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L541) | `const lastInstanceAdminMessage = "the instance must retain an active administrator"`
- A new memo can carry its own times; `write-a-memo` says now | [`server/api/memo_create_helpers.go:58-63`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_create_helpers.go#L58-L63) | `if input.CreateTime != nil && input.CreateTime.IsValid() {`
- `remove-a-memo` says it for one level of comments, the code goes to any depth | [`store/db/sqlite/memo_delete_policy.go:82`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_delete_policy.go#L82) | `for len(frontier) > 0 {`
- `add-a-file` uploads before the save; a call to the API can upload straight into a memo | [`server/api/attachment_service.go:157`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/attachment_service.go#L157) | `create.MemoID = &memo.ID`
- The kind of a reaction is a free text that is not empty | [`server/api/reaction_service.go:68`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/reaction_service.go#L68) | `if strings.TrimSpace(request.Reaction.ReactionType) == "" {`
- A pinned memo comes first when the caller asks for it; `browse-my-memos` has no order | [`server/api/memo_service_query.go:39-42`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service_query.go#L39-L42) | `case "pinned":`

- `register` creates the preferences; the code stores a row only at the first change, and uses start values until then | [`server/api/user_service.go:596`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/user_service.go#L596) | `MemoVisibility: "PRIVATE",`

## Compared with the running product

A program made 7,500 random requests to the API of Memos, as an admin, as members and as visitors, in a closed
network. After each one it compared the change of the data, or the answer, with the package.

It found no change and no answer that the package does not allow, when no comment has a reply. It found no fault in the
four statements. With replies to comments there is one difference: the replies go away too, and the package says it for
one level. The web app, the content of files, MySQL and PostgreSQL were not compared.

## Left out

- Spaces: 16 functions, `ReorderSpaces`, and the audience SPACE.
- AI and search by meaning: 5 functions, `SemanticSearchMemos`, and the job that keeps its index.
- Share links of a memo (4), and previews of web links (2).
- Settings of the instance (7), and the configuration files.
- Sign-in through another service: 5 functions for the services, 4 for the linked identities.
- Personal access tokens (3), saved views (6), statistics and usage (3), the member list and profiles (3), the list of all settings of a member (1).
- Import of memos (1), and the addresses for export, profile pictures, `robots.txt`, `sitemap.xml` and `/mcp`.
- In the web app: calendar, map, drawings, sound recordings and tag colours.
