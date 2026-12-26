# Umami: low-level design

Three folders matter: `src/app/api` takes the request, `src/permissions` says who may, `src/queries` talks to the store.
Each query on events has two versions, for PostgreSQL and for ClickHouse. Change both.
Visitors and visits are not looked up. They are computed in `src/lib/collection-session.ts`.
**This document covers** the tracker, collecting, websites, teams, the main reports and sharing. Not boards, links,
pixels, replay, heatmaps, error tracking, sign-in and administration.

## 1. The map of the code

```mermaid
flowchart TD
  tracker["src/tracker"] -->|"HTTP"| api["src/app/api"]
  pages["src/app/(main), src/app/share"] --> comp["src/components"]
  comp -->|"HTTP"| api
  api --> perm["src/permissions"]
  api --> lib["src/lib"]
  api --> prismaq["src/queries/prisma"]
  api --> sql["src/queries/sql"]
  perm --> prismaq
  sql --> lib
  prismaq --> lib
```

| Folder | What belongs there |
| --- | --- |
| `src/tracker` | The script for measured pages, in one bundle |
| `src/app/api` | One folder for each address, one `route.ts` in it |
| `src/permissions` | Functions `canViewWebsite`, `canUpdateTeam` and so on |
| `src/queries/prisma` | Accounts, websites, teams, shares, saved reports. Always PostgreSQL |
| `src/queries/sql` | Everything about events. Two versions |
| `src/lib` | Database clients, filters, dates, tokens, constants |

Some files of `src/lib` also use the queries, such as [`src/lib/load.ts:3-4`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/load.ts#L3-L4) and [`src/lib/request.ts:20`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L20).
Places: [`src/app/api/websites/[websiteId]/stats/route.ts:1-24`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/stats/route.ts#L1-L24), [`src/permissions/website.ts:8`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/website.ts#L8), [`src/queries/sql/getWebsiteStats.ts:20-23`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L20-L23), [`src/components/hooks/useApi.ts:34`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/components/hooks/useApi.ts#L34)

## 2. One request from start to end

The most usual request is a page view.

```mermaid
sequenceDiagram
  participant T as tracker
  participant R as send route
  participant D as detect
  participant S as collection-session
  participant Q as queries
  T->>R: POST type event, payload
  R->>R: check shape, read token
  R->>Q: fetchWebsite, only without token
  R->>D: getClientInfo
  D-->>R: browser, device, place
  R->>S: resolveIdentifiedSession
  S-->>R: sessionId, visitId, iat
  R->>Q: createSession, PostgreSQL only
  R->>Q: saveEvent
  R-->>T: cache, sessionId, visitId
```

| Step | Place |
| --- | --- |
| The tracker builds and sends the payload | [`src/tracker/index.ts:360-371`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L360-L371), [`src/tracker/index.ts:511`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L511) |
| The shape is checked with zod | [`src/app/api/send/request-schema.ts:112`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/request-schema.ts#L112) |
| The website is looked up | [`src/app/api/send/route.ts:78-84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L78-L84) |
| Robots end here | [`src/app/api/send/route.ts:97-99`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L97-L99) |
| Session and visit | [`src/app/api/send/route.ts:109-120`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L109-L120) |
| The address is cut into path, query, UTM and click ids | [`src/app/api/send/route.ts:142-173`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L142-L173) |
| The own domain is removed from the referrer | [`src/app/api/send/route.ts:194-196`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L194-L196) |
| The event is stored | [`src/app/api/send/route.ts:207`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L207) |
| The next token | [`src/app/api/send/route.ts:320-325`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L320-L325) |

## 3. The modules

| Module | Job | Offers |
| --- | --- | --- |
| `src/lib/request.ts` | Reads a request: shape, account, filters, dates | `parseRequest` at [`src/lib/request.ts:22`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L22), `getQueryFilters` at [`src/lib/request.ts:146`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L146) |
| `src/lib/collection-session.ts` | Session and visit of an event | `resolveIdentifiedSession` at [`src/lib/collection-session.ts:30`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L30) |
| `src/lib/db.ts` | Chooses the store | `runQuery` at [`src/lib/db.ts:26`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/db.ts#L26) |
| `src/lib/prisma.ts` | PostgreSQL with raw SQL and `{{name}}` places | `rawQuery` at [`src/lib/prisma.ts:764`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/prisma.ts#L764), `writeRawQuery` at [`src/lib/prisma.ts:768`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/prisma.ts#L768) |
| `src/lib/clickhouse.ts` | ClickHouse with `{name:Type}` places | `rawQuery` at [`src/lib/clickhouse.ts:710`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/clickhouse.ts#L710), `insert` at [`src/lib/clickhouse.ts:734`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/clickhouse.ts#L734) |
| `src/permissions/share.ts` | What a share token may see | `canViewWebsiteSection` at [`src/permissions/share.ts:50`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L50) |
| `src/lib/load.ts` | Reads through Redis when it is there | `fetchWebsite` at [`src/lib/load.ts:6`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/load.ts#L6) |

Reads go to a replica when `DATABASE_REPLICA_URL` is set, writes go to the primary: [`src/lib/prisma.ts:752-755`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/prisma.ts#L752-L755).

## 4. The data

```mermaid
erDiagram
  TEAM ||--o{ TEAM_MEMBER : has
  TEAM |o--o{ WEBSITE : has
  WEBSITE ||--o{ SESSION : "is visited in"
  SESSION ||--o{ EVENT : has
  EVENT ||--o{ EVENT_PROPERTY : has
  SESSION ||--o{ SESSION_PROPERTY : has
  SESSION ||--o{ SESSION_LINK : "is known by"
  WEBSITE ||--o{ SAVED_REPORT : has
  WEBSITE ||--o{ SHARE : "is shown by"
  WEBSITE {
    uuid user_id "or team_id"
    timestamp reset_at
  }
  EVENT {
    uuid visit_id
    int event_type
    string url_path
  }
```

Places: [`prisma/schema.prisma:55-287`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L55-L287), [`prisma/schema.prisma:406`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L406)

| Thing, and its name in the code | Unique | The database makes sure | Only the code makes sure |
| --- | --- | --- | --- |
| `team`, Team | Access code: [`prisma/schema.prisma:235`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L235) | Members point at a team: [`prisma/schema.prisma:260`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L260) | It has an owner: [`src/queries/prisma/team.ts:160`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/team.ts#L160) |
| `team-member`, TeamUser | Only its id | Team and account exist | One row for each person in a team: [`src/app/api/teams/join/route.ts:33`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/teams/join/route.ts#L33) |
| `website`, Website | Only its id | Owner and team exist | One of the two is set: [`src/app/api/websites/route.ts:73-78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L73-L78) |
| `session`, Session | Its id is the computed code | Nothing about the website | The website exists: [`src/app/api/send/route.ts:79`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L79) |
| `event`, WebsiteEvent | Only its id | The session exists: [`prisma/schema.prisma:167`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L167) | The visit code. There is no table of visits |
| `session-property`, SessionData | Session and key: [`prisma/schema.prisma:223`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L223) | Session and website exist | - |
| `session-link`, SessionLink | Website, id and session: [`prisma/schema.prisma:93`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L93) | - | One identity for a claimed session: [`src/lib/collection-session.ts:65-74`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L65-L74) |
| `share`, Share | Address: [`prisma/schema.prisma:406`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L406) | - | The website exists. A share points at a website, link, pixel or board by id only |

Event types are numbers: 1 page view, 2 custom, 3 link, 4 pixel, 5 performance ([`src/lib/constants.ts:128-134`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L128-L134)). Many
queries say `event_type NOT IN (2, 5)` for "views". So links and pixels count as views there.

Properties are stored flat, one row for each key: [`src/queries/sql/sessions/saveSessionData.ts:38-49`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/saveSessionData.ts#L38-L49). In ClickHouse the main table is `website_event`, in parts by month: [`db/clickhouse/schema.sql:51-53`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L51-L53). The table
`website_event_stats_hourly` is filled by a materialized view: [`db/clickhouse/schema.sql:164`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L164).

## 5. The states

There is no state column in this part. Three facts act like one:

| Fact | Set by |
| --- | --- |
| `reset_at` of a website | [`src/queries/prisma/website.ts:274`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L274) |
| `user_id` or `team_id` of a website | [`src/app/api/websites/route.ts:73-78`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L73-L78) and [`src/queries/prisma/website.ts:238`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L238) |
| `distinct_id` of a session, empty or set once | [`src/queries/sql/sessions/createSession.ts:36`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/createSession.ts#L36) and [`src/queries/sql/sessions/updateSession.ts:28-31`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/updateSession.ts#L28-L31) |

The visit has a life only in the token:

```mermaid
stateDiagram-v2
  [*] --> Running: event without token
  Running --> Running: token younger than 30 minutes
  Running --> Computed: token older, or session changed
  Computed --> Running: new token
```

"Computed" makes the visit code again from the session and the clock hour. In the same hour, that can be the same code.
See question 3. Place: [`src/lib/collection-session.ts:110-118`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L110-L118)

## 6. What must happen together

| In one transaction | Place |
| --- | --- |
| A new team and its owner | [`src/queries/prisma/team.ts:151-163`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/team.ts#L151-L163) |
| A website moves, and the boards that show only it | [`src/queries/prisma/website.ts:232-254`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L232-L254) |
| Reset: remove the rows, set the time | [`src/queries/prisma/website.ts:267-283`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L267-L283) |
| Delete a website with everything of it | [`src/queries/prisma/website.ts:296-332`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L296-L332) |
| Claim a session for an identity | [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:30-94`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L30-L94) |

One after the other, with no transaction:

- Session, event, properties, revenue: [`src/app/api/send/route.ts:126`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L126), [`src/queries/sql/events/saveEvent.ts:141-172`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L141-L172).
  When the second write fails, the first one stays.
- A website and its first share: [`src/app/api/websites/route.ts:80-91`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/route.ts#L80-L91).
- Deleting a team: each website in its own transaction, then the rest in one: [`src/queries/prisma/team.ts:189-191`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/team.ts#L189-L191).

## 7. Two at the same time

- **Two first events of one visitor.** Both compute the same session id. The second insert does nothing:
  [`src/queries/sql/sessions/createSession.ts:53`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/createSession.ts#L53). So the browser and place of the first one stay.
- **Two identities for one session.** PostgreSQL takes a lock on the session: [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:39-42`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L39-L42).
  ClickHouse needs Redis for this, and without Redis the visitor gets a new session: [`src/queries/sql/sessions/tryClaimAnonymousSession.ts:110-112`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/tryClaimAnonymousSession.ts#L110-L112).
- **Two values for one property.** The last write wins: [`src/queries/sql/sessions/saveSessionData.ts:91-99`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/sessions/saveSessionData.ts#L91-L99).
- **Two members change the same website.** The last write wins: [`src/queries/prisma/website.ts:210-215`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/prisma/website.ts#L210-L215).

## 8. The algorithms

**The session id** ([`src/lib/collection-session.ts:106-111`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L106-L111))

- In: website id, IP address, browser text, salt, id from `identify`. Out: a UUID.
- The salt is the start of the month. `SALT_ROTATION` can make it a day, a week or fixed: [`src/lib/crypto.ts:88-102`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L88-L102).
- `APP_SECRET` is part of it: [`src/lib/crypto.ts:63`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/crypto.ts#L63). A new secret makes every visitor new.
- The IP address itself is not stored with the session or the event: [`prisma/schema.prisma:55-67`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L55-L67), [`prisma/schema.prisma:133-164`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L133-L164).

**Keeping a visitor after `identify`** ([`src/lib/collection-session.ts:41-84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/collection-session.ts#L41-L84))

- An id changes the computed session. So the code computes the session a second time without the id.
- When that equals the session in the token, it is the same browser. The old session is kept, if no other identity has it.

**Funnel** ([`src/queries/sql/funnels/getFunnel.ts:67-76`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/funnels/getFunnel.ts#L67-L76))

- Each step is one part of the SQL, `level1`, `level2` and so on. Each takes the sessions of the one before.
- A step with a path matches only page views, a step with a name only custom events: [`src/queries/sql/funnels/getFunnel.ts:69-71`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/funnels/getFunnel.ts#L69-L71).
- With "strict", the next step must be the very next event: [`src/queries/sql/funnels/getFunnel.ts:306-318`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/funnels/getFunnel.ts#L306-L318).

**Journey** ([`src/queries/sql/journeys/getJourney.ts:110-131`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/journeys/getJourney.ts#L110-L131))

- The events of a visit get numbers in the order of time. Equal rows of steps are counted. The 100 largest are returned.

**The period before:** when a period is not over yet, only its full hours until now are compared ([`src/lib/date.ts:383-391`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/date.ts#L383-L391)).

**Laptop or desktop:** a desktop with a screen 1920 pixels wide or less is a "laptop" ([`src/lib/detect.ts:55-59`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/detect.ts#L55-L59)).

## 9. How errors travel

1. A wrong shape gives 400 with the errors of zod: [`src/lib/request.ts:39`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/request.ts#L39).
2. Every error has the form `{ error: { message, code, status } }`: [`src/lib/response.ts:11-18`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/response.ts#L11-L18).
3. The screens turn it into an `Error` with `code` and `status`: [`src/components/hooks/useApi.ts:9-16`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/components/hooks/useApi.ts#L9-L16). Forms show its text.
4. In the collector, all other errors are written to the log and give 500: [`src/app/api/send/route.ts:326-327`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L326-L327), [`src/lib/response.ts:66-81`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/response.ts#L66-L81).
5. The tracker ignores all of them: [`src/tracker/index.ts:529`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L529).
6. An error of Kafka is only in the log: [`src/lib/kafka.ts:138-143`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/kafka.ts#L138-L143).

## 10. The conventions of this code

- **A route** has always the same order: `parseRequest`, permission, `getQueryFilters`, query, `json`. Good example:
  [`src/app/api/websites/[websiteId]/stats/route.ts:8-42`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/websites/%5BwebsiteId%5D/stats/route.ts#L8-L42).
- **A query on events** is one file with `relationalQuery` and `clickhouseQuery`, joined by `runQuery`. Good example:
  [`src/queries/sql/getWebsiteStats.ts:20-24`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/getWebsiteStats.ts#L20-L24).
- **Text is cut** to the length of its column before it is stored: [`src/queries/sql/events/saveEvent.ts:113-133`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L113-L133).
- **Texts on the screen** come from message names, never from the component: [`src/components/messages.ts:486`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/components/messages.ts#L486).

## 11. Where to change what

The history here is one commit, so these lists come from the code.

**A new field on each event**

1. [`src/app/api/send/request-schema.ts:84`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/request-schema.ts#L84) accepts it, and [`src/tracker/index.ts:360`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/tracker/index.ts#L360) sends it.
2. [`src/app/api/send/route.ts:207`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/api/send/route.ts#L207) gives it to the query.
3. [`prisma/schema.prisma:133`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/prisma/schema.prisma#L133) and a new migration, [`db/clickhouse/schema.sql:2`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L2) and a new file in `db/clickhouse/migrations`.
4. Both versions in [`src/queries/sql/events/saveEvent.ts:108`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L108) and [`src/queries/sql/events/saveEvent.ts:223`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/queries/sql/events/saveEvent.ts#L223).
5. To filter by it: [`src/lib/constants.ts:47`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/lib/constants.ts#L47). For the hourly table also the view: [`db/clickhouse/schema.sql:164`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/db/clickhouse/schema.sql#L164).

**A new report that can be shared**

1. The query with two versions in `src/queries/sql`, and its route in `src/app/api/websites/[websiteId]`.
2. The name of the section: [`src/permissions/share.ts:5-19`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/permissions/share.ts#L5-L19).
3. The page, in the list of shared pages: [`src/app/share/[slug]/[[...path]]/SharePage.tsx:32-48`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/src/app/share/%5Bslug%5D/%5B%5B...path%5D%5D/SharePage.tsx#L32-L48).

## 12. The tests

- 195 test files stand beside the code in `src`. `pnpm test` runs them: [`package.json:57`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/package.json#L57).
- Tests of the API run in Docker, against PostgreSQL and also against ClickHouse: [`package.json:63-64`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/package.json#L63-L64).
- Tests in a browser: [`package.json:59`](https://github.com/umami-software/umami/blob/71b7be542490e6b7b342e4cf6873af592fbc1833/package.json#L59).
- Not found: a test that gives both stores the same events and compares the two reports. Looked for it in `tests/api` by file names only.

Every section of the outline is here.
