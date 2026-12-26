# High-level design

Uptime Kuma is one Node.js process with one database. Inside it, each monitor has its own timer. A timer runs a check,
writes one row, and tells the browsers and the channels when something changed. There is no queue and no second service.

**This document covers** the path from a check to a message and to a status page. Sign-in, proxies, the API for programs,
and the Cloudflare tunnel are named only where they touch it.

## 1. The system in short

The process serves the dashboard, the status pages and the push address on one port, 3001 by default. It knows 34 kinds
of monitor: 27 are classes in a list, and 7 are written inside the monitor itself ([`server/uptime-kuma-server.ts:121-147`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L121-L147),
[`server/model/monitor.js:555`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L555), [`server/model/monitor.js:798`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L798)). It has 118 notification providers
([`server/notification.js:137-256`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L137-L256)).

## 2. What is around it

```mermaid
flowchart LR
  admin["Admin, in a browser"] -->|"socket: commands and live beats"| kuma["Uptime Kuma"]
  visitor["Visitor, in a browser"] -->|"HTTP: status page"| kuma
  reporter["Your script or cron job"] -->|"HTTP: push"| kuma
  kuma -->|"checks"| targets["Websites, servers, databases, containers"]
  kuma -->|"messages"| providers["Telegram, email, Slack and others"]
  kuma -->|"asks for the newest version"| version["uptime.kuma.pet"]
```

Places: [`server/server.js:386`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L386), [`server/routers/status-page-router.js:16`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L16), [`server/routers/api-router.js:373`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L373),
[`server/model/monitor.js:940`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L940), [`server/notification.js:280`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L280), [`server/check-version.js:11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/check-version.js#L11).

| Outside | When it does not answer |
| --- | --- |
| The thing that is checked | That is the product: the check fails, and the retries count ([`server/model/monitor.js:1024`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1024)). Without its own timeout, a monitor gets 80% of its interval ([`server/model/monitor.js:548`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L548)). |
| A provider | The error goes to the log, and the next channel gets its turn ([`server/model/monitor.js:1615-1618`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1615-L1618)). There is no second try for the same message in this loop. |
| A reporter | After one interval without a push, the monitor has a failed check ([`server/model/monitor.js:818`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L818)). |

## 3. The parts

| Part | Job | Built with | Holds data |
| --- | --- | --- | --- |
| Browser app | Dashboard and status pages | Vue | No |
| Web server | Pages, push address, badges | Express | A cache of finished pages |
| Socket server | All commands of the dashboard, and live beats | Socket.IO | Who is connected |
| Monitors | One timer and one loop for each active monitor | JavaScript objects | The running list, the last beat |
| Windows | One cron timer for each planned window | Croner | If the window runs now |
| Numbers | Uptime and average ping | Counters in memory and in tables | Both |
| Database | Everything that must stay | SQLite, or MariaDB | Yes, the truth |

Everything but the browser app and MariaDB runs in one process. MariaDB can run somewhere else, or in the same container
beside the server.

Places: [`server/uptime-kuma-server.ts:43-48`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L43-L48), [`server/utils/response-cache.js:11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/utils/response-cache.js#L11), [`server/model/maintenance.js:234`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L234),
[`server/uptime-calculator.js:34-47`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L34-L47), [`server/database.js:310`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L310), [`server/database.js:582-583`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L582-L583).

## 4. How the parts talk

```mermaid
flowchart TD
  browser["Dashboard in the browser"] <-->|"events, both ways"| socket["Socket server"]
  page["Status page in the browser"] -->|"HTTP, again every 5 minutes"| web["Web server and cache"]
  socket -->|"start, stop"| loop["Monitor loops"]
  web -->|"push result"| numbers["Numbers"]
  loop -->|"each beat"| numbers
  loop -->|"each beat"| socket
  loop -->|"is a window running?"| windows["Windows"]
  loop -->|"on a change"| channels["Channels"]
  loop -->|"one row per beat"| db[("Database")]
  numbers -->|"three rows per beat"| db
  web -->|"on a cache miss"| db
```

Everything inside the process is a function call, and the caller waits. The loop waits for the channels before it stores
the beat, so a slow provider also delays the next check of that one monitor. Other monitors go on.

Places: [`server/server.js:1594-1607`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1594-L1607), [`server/model/monitor.js:552`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L552), [`server/model/monitor.js:1046`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1046),
[`server/model/monitor.js:1129-1152`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1129-L1152), [`server/uptime-calculator.js:313-321`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L313-L321), [`src/pages/StatusPage.vue:1059-1064`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L1059-L1064).

## 5. The data

The main things are the monitor, the beat (table `heartbeat`), the channel (table `notification`), the status page with its
groups, the incident and the window (table `maintenance`). The [low-level design](lld.md) shows their tables.

Some data is there two times:

| Data | Copy | Which one is right |
| --- | --- | --- |
| Active monitors and windows | A list in memory | The table. The list is filled from it at the start ([`server/server.js:1640-1645`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1640-L1645), [`server/uptime-kuma-server.ts:368-375`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L368-L375)). |
| Uptime | Counts per minute, hour and day, beside the beats | The counts. Ordinary beats are deleted after a day, so the counts cannot be made again from them ([`server/database.js:1061`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L1061)). |
| The numbers on the dashboard | Sums in memory | The counts in the tables. The sums are made again every 15 minutes ([`server/stats-refresh.ts:25`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/stats-refresh.ts#L25)). |
| Status pages | Finished answers in memory, up to 1000 | The tables ([`server/utils/response-cache.js:11-12`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/utils/response-cache.js#L11-L12)). See question 4. |

## 6. Two flows that explain the design

### A website goes down

```mermaid
sequenceDiagram
  participant L as Monitor loop
  participant S as Website
  participant C as Channels
  participant B as Open dashboards
  participant D as Database
  L->>S: check
  S-->>L: error, and no retries are left
  L->>C: "Down", one channel after the other
  L->>L: empty the cache of status pages
  L->>D: add to the counts of minute, hour and day
  L->>B: the new beat
  L->>D: store the beat
  L->>L: set the timer for the next check
```

The order is worth knowing. The message goes out first, and the row of the beat is written near the end.
Places: [`server/model/monitor.js:1046`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1046), [`server/model/monitor.js:1059`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1059), [`server/model/monitor.js:1130`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1130),
[`server/model/monitor.js:1147-1169`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1147-L1169).

### A visitor opens a status page

```mermaid
sequenceDiagram
  participant V as Visitor
  participant W as Web server
  participant M as Cache
  participant D as Database
  V->>W: open the page
  W->>M: is there a copy, at most 5 minutes old?
  alt there is one
    M-->>W: the finished page
  else there is none
    W->>D: page, groups, incidents, windows
    W->>M: keep the finished page
  end
  W-->>V: the page, with its data inside
  V->>W: ask for the last beats
  W-->>V: up to 100 beats per monitor, at most 1 minute old
```

Visitors do not open a socket, so many visitors cost few database reads.
Places: [`server/routers/status-page-router.js:16`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L16), [`server/model/status_page.js:197-209`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L197-L209),
[`server/routers/status-page-router.js:64-107`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L64-L107), [`src/mixins/socket.js:126-133`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/mixins/socket.js#L126-L133).

## 7. How it runs

- **Where:** one Docker container with one volume at `/app/data`, or Node.js on a machine ([`compose.yaml:5-9`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/compose.yaml#L5-L9),
  [`docker/dockerfile:52`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/docker/dockerfile#L52), [`package.json:25`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/package.json#L25)).
- **Settings:** most of them are in the database and change in the dashboard. What the start needs comes from the
  environment, such as the port and the choice of the database ([`server/config.js:12`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/config.js#L12), [`server/setup-database.js:69`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/setup-database.js#L69)).
- **Start:** choose or read the database, bring its tables up to date, listen on the port, then start the monitors one by
  one with 0.3 to 1 second between them ([`server/server.js:214-227`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L214-L227), [`server/server.js:1461-1464`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1461-L1464),
  [`server/server.js:1654`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1654)).
- **A new version:** a new image starts and updates the tables by itself before it listens ([`server/server.js:1579-1586`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1579-L1586),
  [`server/database.js:521`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L521)).
- **Stop:** it stops the monitors and closes the database, and has 30 seconds for it ([`server/server.js:1664-1702`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1664-L1702)).

## 8. When something fails

| What | What stops, what goes on, what is lost |
| --- | --- |
| The process | All checks stop. After the start, each monitor reads its last beat from the table and goes on from there, also with its retries ([`server/model/monitor.js:526-531`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L526-L531)). The time without checks has no beats. |
| The database, while it runs | A loop that gets an error writes it to `error.log` and tries again after one interval ([`server/model/monitor.js:1182-1189`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1182-L1189)). |
| The database, at the start | The process ends with an error ([`server/server.js:226-231`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L226-L231)). |
| One provider | Only its messages ([`server/model/monitor.js:1615`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1615)). |
| A dashboard connection | Nothing on the server. The browser gets all lists again when it is back ([`server/server.js:1514-1563`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1514-L1563)). |
| The whole machine | Nobody is told. A monitoring tool needs a second one somewhere else for this. |

## 9. The decisions that shape it

| Decision | Easy | Hard | Reason |
| --- | --- | --- | --- |
| One process, one container | To install and to back up | To share the work between machines | Written: "Single container for Docker users" ([`CONTRIBUTING.md:295-297`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L295-L297)) |
| The dashboard speaks over a socket, not a REST API | Live results | A program needs its own way in | The fact is in [`CONTRIBUTING.md:364-366`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L364-L366). Probably because the dashboard is live. |
| Settings in the dashboard | To use it without files | To describe a setup in a repo | Written: [`CONTRIBUTING.md:299-300`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L299-L300) |
| Uptime is counted at each beat | Long periods stay fast when beats are deleted | To correct old numbers later | Probably to keep the beat table small |
| A check says "failed" by throwing an error | A new kind of check needs no code for retries | A check that wants another status needs a flag | Written for people who add a kind: [`CONTRIBUTING.md:175-178`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L175-L178) |
| The dashboard gets the list first and the beats later | It can be used soon | The numbers come a moment later | Written: [`server/server.js:1539-1541`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1539-L1541) |

## 10. The limits

What probably comes first with ten times more monitors, from reading only:

1. **Writes.** Each beat makes at least four writes: one row and three counts. 1000 monitors with 60 seconds are about 17
   beats and 67 writes in a second. SQLite has one connection by default ([`server/database.js:323-330`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L323-L330)), so they
   stand in one line. MariaDB is the other choice.
2. **The start.** With 0.3 to 1 second between monitors, 1000 monitors need 5 to 17 minutes until the last one runs.
3. **One process.** The timers live in its memory. No code was found that shares monitors between two processes (searched
   in `server/`).

The dashboard itself is made for large lists: a comment speaks of 5000 monitors with a fixed number of queries
([`server/model/monitor.js:1979-1980`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1979-L1980)).
