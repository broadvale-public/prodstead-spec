# Umami: high-level design

One Next.js server does everything: it receives the events, answers the reports and serves the screens.
PostgreSQL always holds the accounts and settings. The events live in PostgreSQL too, or in ClickHouse.
One setting, `CLICKHOUSE_URL`, moves all event work to ClickHouse. Kafka and Redis are optional.
**This document covers** the tracker, collecting, storing, the main reports, websites, teams and sharing. Boards, links,
pixels, replay, heatmaps, error tracking and sign-in are named only where they touch this.

## 1. The system in short

Umami is one application with 164 route files and 217 ways in under `src/app`. About 80 query files have two versions of
their SQL, one for each database. The shape in one sentence: **a stateless web server with a write path of one address,
and a read path of many queries, over one of two event stores.**

Places: [`src/app/api/send/route.ts:23`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L23), [`src/lib/db.ts:26-40`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L26-L40)

## 2. What is around it

```mermaid
flowchart LR
  page["tracked-page"] -->|"page views, events"| umami["Umami"]
  member["member"] -->|"websites, teams, reports"| umami
  guest["guest"] -->|"shared page"| umami
  umami -->|"always"| pg["PostgreSQL"]
  umami -.->|"optional"| ch["ClickHouse"]
  umami -.->|"optional"| kafka["Kafka"]
  umami -.->|"optional"| redis["Redis"]
  member -->|"website icons"| icons["DuckDuckGo icons"]
```

| Around it | For what | When it does not answer |
| --- | --- | --- |
| PostgreSQL | Accounts, websites, teams, shares, saved reports. Also events without ClickHouse | At the start, the container stops with a message: [`scripts/check-db.js:91-95`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/check-db.js#L91-L95) |
| ClickHouse | Events, and all reports on them | An event gets the answer "Server error", and nothing keeps it for later: [`src/app/api/send/route.ts:327`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L327) |
| Kafka | Takes events for ClickHouse | The error is written to the log and the event is not sent again: [`src/lib/kafka.ts:138-143`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/kafka.ts#L138-L143) |
| Redis | Keeps websites for a day, sessions of accounts, claims of visitors | Not read in every place. Without the setting, the code asks PostgreSQL: [`src/lib/load.ts:9-13`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/load.ts#L9-L13) |
| Location | Headers of the hosting service, or a GeoLite2 file on the disk | A local address gets no place: [`src/lib/detect.ts:92`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/detect.ts#L92) |
| Website icons | The browser of the member loads them | Only an icon is missing. Probably: [`src/lib/constants.ts:25`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L25) |

Places: [`src/lib/kafka.ts:15`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/kafka.ts#L15), [`src/lib/redis.ts:106`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/redis.ts#L106), [`src/lib/detect.ts:96-120`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/detect.ts#L96-L120)

## 3. The parts

| Part | Job | Built with | Holds data |
| --- | --- | --- | --- |
| Tracker | Sends page views and events from a page | TypeScript, one file, [`rollup.tracker.config.js:7-9`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/rollup.tracker.config.js#L7-L9) | Only a token in memory: [`src/tracker/index.ts:774`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L774) |
| Collector | Reads, completes and stores one event | A Next.js route: [`src/app/api/send/route.ts:23`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L23) | No |
| API | Websites, teams, shares, reports | Next.js routes under `src/app/api` | No |
| Screens | What the member and the guest see | React, in the same server: [`src/app/(main)/websites/[websiteId]/WebsitePage.tsx:16`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/%28main%29/websites/%5BwebsiteId%5D/WebsitePage.tsx#L16) | No |
| Query layer | One function for each question, two SQL versions | Prisma and raw SQL: [`src/lib/db.ts:26`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L26) | No |
| PostgreSQL | Main database | 27 migrations in `prisma/migrations` | Yes |
| ClickHouse | Event database, optional | [`db/clickhouse/schema.sql:2`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L2) | Yes |

## 4. How the parts talk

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

- The tracker does not make the visitor wait. It sends with `keepalive`, so the request can end after the page closes:
  [`src/tracker/index.ts:511-512`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L511-L512).
- The collector waits until the event is stored before it answers: [`src/app/api/send/route.ts:207`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L207). With Kafka it waits
  for the producer only: [`src/queries/sql/events/saveEvent.ts:270`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L270).
- The screens call the API with a bearer token, and with a share token on a shared page: [`src/components/hooks/useApi.ts:22-32`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/components/hooks/useApi.ts#L22-L32).
- Not found: the program that carries messages from Kafka into ClickHouse. Looked under `src/`, `scripts/` and `db/`.

## 5. The data

| Data | With PostgreSQL only | With ClickHouse |
| --- | --- | --- |
| `website`, `team`, `team-member`, `share`, `saved-report` | PostgreSQL | PostgreSQL |
| `event`, `event-property` | PostgreSQL | ClickHouse |
| `session` | One row for each session | No row. Browser, place and so on stand on each event |
| `session-link`, `session-property` | PostgreSQL | ClickHouse |
| Numbers per hour | Not there | A table that ClickHouse fills by itself |

Two copies to know about:

- **The hourly table.** ClickHouse makes it from the raw events with a materialized view: [`db/clickhouse/schema.sql:164`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L164).
  The raw events are the right copy. The two can differ at the edges of a day. See question 2.
- **The website in Redis.** PostgreSQL is right. The copy lives for a day and is dropped after a change:
  [`src/lib/load.ts:10`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/load.ts#L10), [`src/queries/prisma/website.ts:217-220`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L217-L220).

Places: [`prisma/schema.prisma:55`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L55), [`db/clickhouse/schema.sql:8-17`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L8-L17), [`src/app/api/send/route.ts:124-125`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L124-L125)

## 6. Three flows that explain the design

### An event arrives

```mermaid
sequenceDiagram
  participant T as Tracker
  participant C as Collector
  participant P as PostgreSQL
  participant S as Event store
  T->>C: first page view, no token
  C->>P: does this website exist
  P-->>C: yes
  C->>C: compute session and visit
  C->>S: store event
  C-->>T: signed token
  T->>C: next event with token
  C->>S: store event
  C-->>T: new token
```

The token replaces a cookie and a search. It says which website, session and visit this is. The tracker keeps it in a
variable, so it is gone when the page is loaded again. Then the server computes the same session from the same facts.

Places: [`src/app/api/send/route.ts:67-84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L67-L84), [`src/lib/collection-session.ts:110-113`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L110-L113), [`src/app/api/send/route.ts:320-325`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L320-L325), [`src/tracker/index.ts:519-527`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L519-L527)

### A member opens the overview

```mermaid
sequenceDiagram
  participant M as Screens
  participant A as API
  participant P as PostgreSQL
  participant S as Event store
  M->>A: numbers for these dates
  A->>P: may this member see the website
  A->>A: move the start to the last reset
  A->>S: count this period
  A->>S: count the period before
  A-->>M: both results
```

With ClickHouse, the counts come from the hourly table. When a filter needs the single event, such as a page or a source,
they come from the raw events.

Places: [`src/app/api/websites/[websiteId]/stats/route.ts:12-41`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/stats/route.ts#L12-L41), [`src/lib/request.ts:139-141`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L139-L141), [`src/queries/sql/getWebsiteStats.ts:84-91`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L84-L91), [`src/queries/sql/getWebsiteStats.ts:134`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L134)

### A guest opens a shared page

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant A as API
  participant P as PostgreSQL
  participant S as Event store
  G->>A: open the share by its address
  A->>P: find share and website
  A-->>G: share token and sections
  G->>A: numbers, with share token
  A->>P: read the share again
  A->>S: count
  A-->>G: result
```

The token names the share, and the server reads the share again on each request. So a change of the sections, or the end
of the share, works at once.

Places: [`src/app/api/share/[slug]/route.ts:119-178`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/share/%5Bslug%5D/route.ts#L119-L178), [`src/lib/auth.ts:299-315`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/auth.ts#L299-L315), [`src/permissions/share.ts:50-84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L50-L84)

## 7. How it runs

- **As a container.** The start script checks the database, applies the migrations, sets the address in the tracker and
  starts one Node process: [`scripts/start-docker.sh:14-21`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/start-docker.sh#L14-L21). The compose file has Umami and PostgreSQL 15:
  [`docker-compose.yml:24`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/docker-compose.yml#L24).
- **Settings** come from the environment. `DATABASE_URL` and `APP_SECRET` are needed: [`scripts/check-db.js:34`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/check-db.js#L34),
  [`src/lib/app-secret.ts:4`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/app-secret.ts#L4).
- **ClickHouse tables** are SQL files in `db/clickhouse`. The start script handles PostgreSQL only:
  [`scripts/check-db.js:76`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/scripts/check-db.js#L76).
- **A new version** is a new image. GitHub Actions builds it for GHCR and Docker Hub: [`.github/workflows/cd.yml:1`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/.github/workflows/cd.yml#L1).

## 8. When something fails

| What fails | What stops | What goes on | What can be lost |
| --- | --- | --- | --- |
| The Umami server | Reports and collecting | The measured website. The script ignores errors: [`src/tracker/index.ts:529`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L529) | Events of that time. The tracker does not send again |
| PostgreSQL | Members, reports, and events that need the website looked up | With ClickHouse, probably pages that already have a token: [`src/app/api/send/route.ts:78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L78) | Events of that time |
| ClickHouse | Reports. Events too, without Kafka | Websites, teams, settings | Events of that time, without Kafka |
| Kafka | New events in ClickHouse | Reports on old events | Events of that time. The sender still gets a good answer: [`src/lib/kafka.ts:138-143`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/kafka.ts#L138-L143) |

## 9. The decisions that shape it

| Decision | Makes easy | Makes hard | Reason |
| --- | --- | --- | --- |
| The visitor is computed, not stored in the browser: [`src/lib/collection-session.ts:111`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L111) | No cookie, and a new page load needs no memory | Two people behind one address with the same browser are one visitor. One person is new each month | Probably privacy: [`README.md:8`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/README.md#L8) |
| One setting chooses the store: [`src/lib/db.ts:26-40`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L26-L40) | Small installations need only PostgreSQL. Large ones add ClickHouse | Each report is written two times and can drift apart. See question 1 | Probably size of use |
| Collecting and reports are in one server | One thing to install and to update | A busy collector and a slow report share the same process | Probably easy hosting |
| A reset sets a time: [`src/lib/request.ts:139-141`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L139-L141) | A reset is quick in ClickHouse too | Old rows stay in ClickHouse until somebody removes them | Not found |
| Goals and funnels are saved as definitions: [`prisma/schema.prisma:275`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L275) | A change of the definition works for the past too | Each opening counts again | Probably simple to keep right |

## 10. The limits

- **Events in PostgreSQL.** Visitors are counted with `count(distinct ...)` over the raw events of the period:
  [`src/queries/sql/getWebsiteStats.ts:43-55`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L43-L55). The time grows with the number of events. Probably the first thing that a
  busy website feels, and what ClickHouse is for.
- **Indexes.** The event table has 14 indexes in PostgreSQL, and each new event writes to all of them:
  [`prisma/schema.prisma:169-182`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L169-L182).
- **Reset and delete** remove all rows of a website in one transaction, with 30 seconds of time:
  [`src/queries/prisma/website.ts:281`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L281). A very large website can need more.
- **Exact numbers.** ClickHouse counts with `uniq`: [`src/queries/sql/getWebsiteStats.ts:95`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L95). PostgreSQL counts with
  `count(distinct ...)`. How exact `uniq` is, is a fact of ClickHouse. Not read.

These come from reading the code. Nobody measured anything. Every section of the outline is here.
