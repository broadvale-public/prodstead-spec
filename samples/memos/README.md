# Memos

Memos is a notebook for short notes that you run on your own server and open in a browser.

## In two minutes

- **A comment is a memo.** There is no table for comments. A comment is a row in the table `memo`, with a link to its parent. So a comment can have files, reactions and replies too. ([`store/db/sqlite/memo_attachment.go:157-166`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/store/db/sqlite/memo_attachment.go#L157-L166))
- **A new memo is saved in your browser first.** This is so with and without a network. The browser also makes the ID of the memo. So a second try after a lost answer does not make a second memo. ([`web/src/lib/offline/README.md:34-37`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/lib/offline/README.md#L34-L37))
- **A tag with a slash counts two times.** A memo with `#work/plan` is also found under `work`, because both tags are stored when you save. ([`markdown/markdown.go:161-170`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/markdown/markdown.go#L161-L170))
- **The live update says almost nothing.** When a memo changes, the open pages of signed-in people get only the words `memo.changed`. Each page then loads its list again with its own rights. ([`server/api/sse_hub.go:77-83`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/sse_hub.go#L77-L83))
- **A filter becomes SQL.** The filter that you choose is a small expression. The server writes it as SQL for SQLite, MySQL or PostgreSQL. The database does the search. ([`filter/README.md:8-20`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/filter/README.md#L8-L20))
- **AI tools use the same door as scripts.** A tool call becomes a normal API request inside the program, without the network. ([`server/mcp/service.go:120-129`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/mcp/service.go#L120-L129), [`server/server.go:122`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/server.go#L122))

## The product in one picture

What happens after you press save:

```mermaid
flowchart LR
  you["You write a note"] --> browser["Your browser keeps it"]
  browser -->|"when the server answers"| server["Memos server"]
  server -->|"memo, files and tags together"| db["One database"]
  server -->|"memo.changed"| pages["Other open pages"]
  server -->|"signed message"| hook["Your webhooks"]
  pages -->|"load again"| server
```

Where the picture comes from: [`web/src/hooks/useMemoQueries.ts:472-504`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useMemoQueries.ts#L472-L504), [`server/api/memo_service.go:92-130`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/server/api/memo_service.go#L92-L130), [`web/src/hooks/useLiveMemoRefresh.ts:74-79`](https://github.com/usememos/memos/blob/d45e355dfd0b7c292b8e25dfdbf005816b562613/web/src/hooks/useLiveMemoRefresh.ts#L74-L79)

## Read more

| File | For whom | Worth opening for |
| --- | --- | --- |
| [docs/user-flows.md](docs/user-flows.md) | product owners, designers, new people | what happens to a note that you write without a network |
| [docs/hld.md](docs/hld.md) | architects | how one program on one port does the work of an API, a web app and a file server |
| [docs/lld.md](docs/lld.md) | engineers who will change the code | how the order of the files in a memo is kept without a column for it |
| [product.package](product.package) | people and tools that need exact rules | 24 flows, each with what must be true before and after |
| [questions.md](questions.md) | the makers of Memos | five points where two places do not say the same thing |
| [evidence.md](evidence.md) | everybody who wants to check us | the line of code behind each fact |

## What it covers

**Read:** writing, editing, archiving and removing memos; audience, tags and filters; files; comments and reactions; accounts and preferences; webhooks; and how one program serves the API and the web app with three databases.

**Not read, or only named:** spaces (shared areas for groups), AI functions, share links, sign-in through other services, access tokens, saved views, statistics, import and export, and the settings of the instance.

We counted 110 ways in: 98 API functions, 10 other web addresses and 2 background jobs. 21 are behind the flows of the package. 21 more are described in the documents. 68 are left out, and [evidence.md](evidence.md) names their groups.

The documents come from reading the code. The package was also compared with a running Memos, and corrected in five
places after that. [evidence.md](evidence.md) says what was compared.

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`d45e355dfd0b`](https://github.com/usememos/memos/tree/d45e355dfd0b7c292b8e25dfdbf005816b562613) of 2026-12-26. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Memos project, and the project did not review it. The product
  is at [usememos/memos](https://github.com/usememos/memos). The lines of code that are quoted here are from it. MIT License, Copyright (c) 2025 Memos.
