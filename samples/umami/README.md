# Umami

Umami is a tool that counts the visits of your website and shows them in simple charts, without a cookie.

## In two minutes

- **A visitor is a calculation.** Umami mixes the website, the IP address, the browser text and the month into one code.
  Next month, the same person is a new visitor: [`src/lib/collection-session.ts:111`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L111), [`src/lib/crypto.ts:92`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L92).
- **A visit is mostly a clock hour.** Full page loads at 10:05 and 10:50 are one visit. At 10:55 and 11:05 they are two:
  [`src/lib/collection-session.ts:110`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L110).
- **The tracker has a memory, but only in a variable.** The server answers with a signed token. With it, the next event
  does not need to look up the website: [`src/tracker/index.ts:527`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L527), [`src/app/api/send/route.ts:78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L78).
- **"Laptop" means a screen 1920 pixels wide or less.** A desktop computer with such a screen is a laptop here:
  [`src/lib/detect.ts:57`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/detect.ts#L57).
- **A robot gets the answer `{ beep: 'boop' }`.** It looks like success, and nothing is stored: [`src/app/api/send/route.ts:98`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L98).
- **One setting changes the whole engine.** With `CLICKHOUSE_URL`, event queries run in ClickHouse instead of PostgreSQL,
  each with its own SQL: [`src/lib/db.ts:27`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L27).

## The product in one picture

```mermaid
flowchart LR
  tracker["Tracker"] -->|"POST /api/send"| collect["Collector"]
  screens["Screens"] -->|"JSON over HTTP"| api["API"]
  collect --> query["Query layer"]
  api --> query
  api -->|"websites, teams, shares"| pg["PostgreSQL"]
  query -->|"events, without ClickHouse"| pg
  query -->|"events and reports"| ch["ClickHouse"]
  query -->|"events, if Kafka is set"| kafka["Kafka"]
  kafka -.->|"outside this repo"| ch
```

From `docs/hld.md`, section 4. Places: [`src/app/api/send/route.ts:207`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L207), [`src/lib/db.ts:26-40`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L26-L40), [`src/queries/sql/events/saveEvent.ts:269-272`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L269-L272)

## Read more

| File | For whom | Open it for |
| --- | --- | --- |
| [docs/user-flows.md](docs/user-flows.md) | Product owner, designer, new person in the team | What each number of the overview really means |
| [docs/hld.md](docs/hld.md) | Architect, head of technology | What is lost when PostgreSQL, ClickHouse or Kafka stops |
| [docs/lld.md](docs/lld.md) | Engineer who changes the code next week | How a visitor stays the same person after `identify` |
| [product.package](product.package) | Somebody who wants the product in exact form | 30 flows in a language that a program can check |
| [questions.md](questions.md) | The people who build Umami | Why entry pages can differ between the two databases |
| [evidence.md](evidence.md) | Somebody who does not believe us | The file, the line and the words behind each fact |

## What it covers

**Read:** the tracker script, collecting page views and events, sessions and visits, websites and teams, the main reports,
sharing a report page, and PostgreSQL and ClickHouse as two ways to store.

**Not read, or only where it touches these:** boards, links and pixels, session replay and heatmaps, error tracking, notes,
segments and cohorts, sign-in, administration, billing of the cloud service, the older report API and the server for AI
assistants.

The documents come from reading the code. The package was also compared with a running Umami with PostgreSQL, and corrected in five
places: [verify](verify/README.md).

## About this sample

- **How it was made:** an AI agent used the two skills of [prodstead-spec](../../README.md) on the code. It read the code and
  did not run it. Later, a program [compared the package with the running product](verify/README.md). A script checked that each place in the code exists. Then the agent opened the most important places a
  second time. There can still be mistakes: when you find one, please open an issue.
- **Version:** [`71b7be542490`](https://github.com/umami-software/umami/tree/71b7be542490e6b7b342e4cf6873af592fbc1833) of 2026-12-02. The product has changed since then.
- **No security document:** the skills can write one. We left it out on purpose. It says what to test first and where a check
  seems to be missing, so it could help an attacker. Only the people who own a product should make it for that product, and
  keep it private.
- **Not official:** this sample does not come from the Umami project, and the project did not review it. The product
  is at [umami-software/umami](https://github.com/umami-software/umami). The lines of code that are quoted here are from it. MIT License, Copyright (c) 2022 Umami Software, Inc..
