# Low-level design

Most changes touch one of three places: the loop in `server/model/monitor.js`, the socket handlers, or a page in
`src/pages/`. The loop is one function of about 670 lines, and all rules for status and messages are in or near it.
Two ways write beats, the loop and the push route. A change to one often needs the same change in the other.

**This document covers** monitors, beats, channels, status pages, incidents and windows. Sign-in, proxies, the MCP and the
API documentation are not in it.

## 1. The map of the code

```mermaid
flowchart TD
  pages["src/pages and src/mixins"] -->|"socket events"| handlers["server/server.js and server/socket-handlers"]
  pages -->|"HTTP"| routers["server/routers"]
  handlers --> models["server/model"]
  routers --> models
  models --> types["server/monitor-types"]
  models --> notify["server/notification.js"]
  notify --> providers["server/notification-providers"]
  models --> calc["server/uptime-calculator.js"]
  routers --> calc
  models --> db["server/database.js and db/"]
  shared["src/util.ts"] -.->|"used by both sides"| models
  shared -.-> pages
```

`UptimeKumaServer` in `server/uptime-kuma-server.ts` is the one shared object. It holds the running monitors, the windows,
Express and Socket.IO ([`server/uptime-kuma-server.ts:38-50`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L38-L50)).

## 2. One beat from start to end

The most usual "request" comes from a timer, not from a user.

```mermaid
sequenceDiagram
  participant T as safeBeat
  participant M as beat in monitor.js
  participant K as Monitor type
  participant N as Notification
  participant U as UptimeCalculator
  participant D as Database
  T->>M: the timer is over
  M->>D: is a window running for it or its parents?
  M->>K: check(monitor, heartbeat, server)
  K-->>M: sets UP, or throws
  M->>M: retries, then "is it important?"
  M->>N: send, when it matters
  M->>U: update(status, ping)
  U->>D: upsert minute, hour, day
  M->>M: emitHeartbeat
  M->>D: store the beat
  M->>T: scheduleHeartbeat
```

Places: [`server/model/monitor.js:1179-1192`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1179-L1192) (safeBeat), [`server/model/monitor.js:508`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L508) (beat),
[`server/model/monitor.js:552`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L552), [`server/model/monitor.js:940`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L940), [`server/model/monitor.js:1023-1037`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1023-L1037),
[`server/model/monitor.js:1046`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1046), [`server/model/monitor.js:1130`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1130), [`server/model/monitor.js:1147`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1147),
[`server/model/monitor.js:1152`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1152), [`server/model/monitor.js:1169`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1169).

## 3. The modules

| Module | Job | What others use |
| --- | --- | --- |
| `server/model/monitor.js` | The loop, the rules for importance, the messages, the tree of groups | `start`, `stop`, `isImportantBeat`, `sendNotification`, `isUnderMaintenance` |
| `server/monitor-types/` | One class for each kind of check | `check(monitor, heartbeat, server)` ([`server/monitor-types/monitor-type.js:33`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/monitor-type.js#L33)) |
| `server/notification.js` | The list of providers, saving a channel | `send`, `save`, `delete` ([`server/notification.js:278-336`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L278-L336)) |
| `server/uptime-calculator.js` | Counts per minute, hour and day for one monitor | `getUptimeCalculator`, `update` ([`server/uptime-calculator.js:92`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L92)) |
| `server/monitor-stats.ts` | The sums for the dashboard, for many monitors at once | `recordBeat`, `refresh`, `getCached` ([`server/monitor-stats.ts:243`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-stats.ts#L243)) |
| `server/model/maintenance.js` | The timer of a window, and its status | `run`, `stop`, `getStatus` |
| `server/model/status_page.js` | The HTML and the data of a page | `getStatusPageData` ([`server/model/status_page.js:319`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L319)) |
| `server/utils/response-cache.js` | Finished answers in memory | `middleware`, `clear` ([`server/utils/response-cache.js:157-160`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/utils/response-cache.js#L157-L160)) |
| `server/heartbeat-emit.ts` | Sends a beat, only when somebody is connected | `emitHeartbeat` ([`server/heartbeat-emit.ts:20`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/heartbeat-emit.ts#L20)) |

Seven kinds of check are not classes. They are branches in the loop: `http`, `keyword`, `json-query`, `push`, `docker`,
`radius` and `kafka-producer` ([`server/model/monitor.js:555-968`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L555-L968)).

## 4. The data

```mermaid
erDiagram
  monitor ||--o{ heartbeat : "has beats"
  monitor |o--o{ monitor : "is parent of"
  monitor ||--o{ monitor_notification : ""
  notification ||--o{ monitor_notification : ""
  status_page ||--o{ group : "code only"
  group ||--o{ monitor_group : ""
  monitor ||--o{ monitor_group : "is shown in"
  status_page ||--o{ incident : "code only"
  maintenance ||--o{ monitor_maintenance : ""
  monitor ||--o{ monitor_maintenance : "is covered by"
  monitor ||--o{ stat_minutely : "also hourly, daily"
```

Left out of the picture: `maintenance_status_page`, which links windows to pages, and `status_page_cname` for domains.

| Table | Members that matter | The database makes sure | Only the code makes sure |
| --- | --- | --- | --- |
| `monitor` | `active`, `interval`, `maxretries`, `retry_interval`, `parent` | The parent becomes empty when it is deleted ([`db/knex_init_db.js:496`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L496)) | Interval of at least 1 second ([`server/model/monitor.js:1753`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1753)), no circle of parents ([`server/server.js:515-520`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L515-L520)) |
| `heartbeat` | `status`, `time`, `important`, `down_count`, `retries` | Beats go away with their monitor ([`db/knex_init_db.js:128-135`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L128-L135)) | What is important |
| `stat_minutely`, `stat_hourly`, `stat_daily` | `timestamp`, `up`, `down`, `ping` | One row per monitor and time ([`db/knex_migrations/2023-08-16-0000-create-uptime.js:19`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_migrations/2023-08-16-0000-create-uptime.js#L19)) | How long they stay |
| `notification` | `config`, one JSON text | Nothing about its content | The members for each provider ([`server/notification.js:312`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L312)) |
| `status_page` | `slug`, `title`, `theme` | The slug is unique ([`db/knex_init_db.js:187`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L187)) | The form of the slug ([`server/socket-handlers/status-page-socket-handler.js:535-549`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L535-L549)) |
| `group`, `incident` | `status_page_id` | No foreign key to the page | Both are deleted by hand with the page ([`server/socket-handlers/status-page-socket-handler.js:499-509`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L499-L509)) |
| `maintenance` | `strategy`, `cron`, `duration`, `active` | Its links go away with it ([`db/knex_init_db.js:282-289`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L282-L289)) | The dates and the cron text ([`server/model/maintenance.js:146-205`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L146-L205)) |

Pending counts as down in the `down` column. Maintenance is in neither column: it stands in the JSON text `extras`
([`server/uptime-calculator.js:238-241`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L238-L241), [`server/uptime-calculator.js:413-427`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L413-L427)).

## 5. The states

The status of a beat is a number: 0 down, 1 up, 2 pending, 3 maintenance ([`server/model/heartbeat.js:8-11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/heartbeat.js#L8-L11)).

```mermaid
stateDiagram-v2
  UP --> PENDING: error, retries left
  PENDING --> UP: good
  PENDING --> DOWN: no retries left, message
  UP --> DOWN: error, no retries, message
  DOWN --> UP: good, message
  UP --> MAINTENANCE: window, quiet
  DOWN --> MAINTENANCE: window, quiet
  MAINTENANCE --> UP: good, quiet
  MAINTENANCE --> DOWN: error, message
```

- Written in two places: the loop ([`server/model/monitor.js:538-1034`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L538-L1034)) and the push route
  ([`server/routers/api-router.js:935-985`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L935-L985)). Both use `isImportantBeat` and `isImportantForNotification`.
- "Quiet" means that the beat is important, so it is in the list of events, but no message goes out
  ([`server/model/monitor.js:1522-1545`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1522-L1545)).
- Down to pending is not in the picture, because the rules say it does not happen. See question 2.
- `monitor.active`: only `startMonitor` and `pauseMonitor` change it for an existing monitor in the normal flows
  ([`server/server.js:1594-1634`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1594-L1634)). See question 1 for groups.
- A window has no stored state. `getStatus` works it out from `active`, the dates and a value in memory
  ([`server/model/maintenance.js:421-449`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L421-L449)).

## 6. What must happen together

- **A transaction:** only the list of domains of a page has one ([`server/model/status_page.js:398-424`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L398-L424); searched for
  `R.begin` in `server/`).
- **Saving a page** is many single writes: the page, each group, each placement
  ([`server/socket-handlers/status-page-socket-handler.js:324-411`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L324-L411)).
- **Planning a window** is three calls from the browser: the window, its monitors, its pages
  ([`src/pages/EditMaintenance.vue:831-834`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/EditMaintenance.vue#L831-L834)). The server already runs the window after the first one
  ([`server/socket-handlers/maintenance-socket-handler.js:24-27`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L24-L27)).
- **A beat:** the counts are written before the beat ([`server/model/monitor.js:1130`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1130), [`server/model/monitor.js:1152`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1152)). A
  stop between the two leaves a count without a beat.

## 7. Two at the same time

- **Two admins save the same monitor or page:** no version is compared. The last save stays ([`server/server.js:512`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L512),
  [`server/server.js:661`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L661)).
- **Edit during a check:** the edit stops the old object and starts a new one. A check that is already running still ends
  and writes its beat, but it sets no new timer ([`server/server.js:1601-1606`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1601-L1606), [`server/model/monitor.js:1162`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1162)).
- **A push and the timer:** the loop of a push monitor reads the last beat from the table each time, so it sees what the
  push route wrote ([`server/model/monitor.js:526-527`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L526-L527)).
- **One monitor never overlaps itself:** the next timer is set at the end of a beat ([`server/model/monitor.js:1162-1169`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1162-L1169)).

## 8. The algorithms

- **When is the next check?** The interval minus the time that this beat took, and at least 1 ms. While pending, the
  retry interval is used ([`server/model/monitor.js:1112-1113`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1112-L1113), [`server/model/monitor.js:1165`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1165)).
- **Send again while down.** `downCount` grows with each beat that is down. At `resendInterval` a message goes out and the
  count starts at 0 again ([`server/model/monitor.js:1065-1077`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1065-L1077)).
- **The status of a group.** The worst last beat of its direct children wins: down, then pending, then up. Paused children
  do not count. No children gives pending ([`server/monitor-types/group.js:12-74`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/group.js#L12-L74)).
- **Is a window running?** Look at the monitor, then at its parent, up to the top ([`server/model/monitor.js:1724-1744`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1724-L1744)).
- **Uptime.** `up / (up + down)` over the counts, and 0 when there are none ([`server/uptime-calculator.js:869`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L869)). Minutes
  stay for 24 hours, hours for 30 days, days for a year by default ([`server/uptime-calculator.js:34-47`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L34-L47),
  [`server/jobs/clear-old-data.js:7`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs/clear-old-data.js#L7)).
- **A window for every N days** fires each day, and skips the days that are too early ([`server/model/maintenance.js:286-307`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L286-L307)).
  See question 3.

## 9. How errors travel

| Where | What happens |
| --- | --- |
| In a check | The type throws. The loop keeps the text as the message of the beat, and applies the retries ([`server/model/monitor.js:982-1031`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L982-L1031)) |
| In the loop itself | `safeBeat` writes `error.log` and sets a new timer ([`server/model/monitor.js:1182-1190`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1182-L1190)) |
| In a socket handler | The callback gets `ok: false` and `msg`, and the browser shows it ([`server/server.js:496-503`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L496-L503)) |
| In a provider | `throwGeneralAxiosError` makes a readable text. The sender logs it ([`server/notification-providers/notification-provider.js:121`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification-providers/notification-provider.js#L121), [`server/model/monitor.js:1615-1618`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1615-L1618)) |
| In the push route | Status 404 with `ok: false` and the text ([`server/routers/api-router.js:507-511`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L507-L511)) |
| Anywhere else | A handler for the whole process writes `error.log` ([`server/server.js:1705-1711`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1705-L1711)) |

## 10. The conventions

- A socket handler starts with `checkLogin`, and always answers through the callback. Example:
  [`server/socket-handlers/maintenance-socket-handler.js:250-281`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L250-L281).
- Texts for the user are keys, with `msgi18n: true` ([`server/server.js:808-812`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L808-L812)). New keys go into `src/lang/en.json`.
- A check throws for a failure and does not set `DOWN` itself ([`CONTRIBUTING.md:176-178`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L176-L178)). Example:
  [`server/monitor-types/ntp.js:17-56`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/ntp.js#L17-L56).
- Names are camelCase in JavaScript and snake_case in the tables ([`CONTRIBUTING.md:313-314`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L313-L314)). The same bean can be read
  both ways: [`server/model/maintenance.js:263`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L263) and [`server/model/maintenance.js:287`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L287). Not read: how the library does it.
- A change of the tables is a new file in `db/knex_migrations/`, without plain SQL, because there are two databases
  ([`db/knex_migrations/README.md:7-9`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_migrations/README.md#L7-L9)).
- 4 spaces, and JSDoc on functions ([`CONTRIBUTING.md:306-309`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L306-L309)).

## 11. Where to change what

The copy of the repo that was read has one commit, so these lists come from the guide and from code that is there.

**A new kind of monitor** ([`CONTRIBUTING.md:170-190`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L170-L190)): a class in `server/monitor-types/`, one line in
[`server/uptime-kuma-server.ts:121-147`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L121-L147), the form in `src/pages/EditMonitor.vue`, the words in `src/lang/en.json`.
A complete example with a test: [`server/monitor-types/ntp.js:11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/ntp.js#L11), [`test/backend-test/test-ntp.js:1`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-ntp.js#L1).

**A new provider** ([`CONTRIBUTING.md:94-135`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L94-L135)): a class in `server/notification-providers/`, one line in
[`server/notification.js:137-256`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L137-L256), the list in `src/components/NotificationDialog.vue`, a form in
`src/components/notifications/` with a line in its `index.js`, the words in `src/lang/en.json`.

**A new switch for a status page.** Follow `show_domain_expiry`:

1. [`db/knex_migrations/2026-11-18-0000-add-status-page-domain-expiry.js:3`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_migrations/2026-11-18-0000-add-status-page-domain-expiry.js#L3), the column
2. [`server/socket-handlers/status-page-socket-handler.js:339`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L339), saving it
3. [`server/model/status_page.js:467`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L467) and [`server/model/status_page.js:496`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L496), giving it to the admin and to visitors
4. [`src/pages/StatusPage.vue:107`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L107), the switch, and [`src/lang/en.json:1167`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/lang/en.json#L1167), its words
5. [`src/components/PublicGroupList.vue:109`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/components/PublicGroupList.vue#L109), using it

**A new rule for messages:** `isImportantForNotification`, and then look at both callers: [`server/model/monitor.js:1044`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1044)
and [`server/routers/api-router.js:465`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L465).

## 12. The tests

- **Backend:** `npm run test-backend`, with the test runner of Node.js ([`package.json:32`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/package.json#L32), [`extra/run-backend-tests.mjs:11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/extra/run-backend-tests.mjs#L11)).
  Files that use test containers run after the others, two at a time ([`extra/run-backend-tests.mjs:41-43`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/extra/run-backend-tests.mjs#L41-L43)).
- **In the browser:** `npm run test-e2e`, with Playwright ([`package.json:33`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/package.json#L33)). It covers forms, pages, groups and windows.
- **The rules of this document:** importance ([`test/backend-test/test-monitor.ts:155-206`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-monitor.ts#L155-L206)), the loop over HTTP
  ([`test/backend-test/test-monitor-beat.ts:184`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-monitor-beat.ts#L184)), the push address ([`test/backend-test/test-push-api.ts:19`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-push-api.ts#L19)), the status of a
  window ([`test/backend-test/test-maintenance.ts:112`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-maintenance.ts#L112)).
- **Not found** in the tests of windows: a test that starts `run()` and waits for a window
  ([`test/backend-test/test-maintenance.ts:66-204`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/test/backend-test/test-maintenance.ts#L66-L204)).
