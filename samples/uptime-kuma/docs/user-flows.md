# User flows

Uptime Kuma checks your websites and services again and again. It tells you when one goes down and when it is back.
You add a monitor, choose who gets a message, and show the result on a status page if you want.

**This document covers** monitors and their checks, retries, channels, status pages, incidents and maintenance windows.
Sign-in, settings, tags, proxies, API keys and badges are not in it. The places in the code stand at the end of each section.

## 1. The product in short

One person or a small team runs it on their own server. They work in a dashboard in the browser. Their users see only a
status page. This document says "channel" for what the screen calls a notification, "beat" for a heartbeat (the result
of one check), and "window" for a maintenance.

Code: [`src/pages/Dashboard.vue:1`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/Dashboard.vue#L1), [`src/pages/StatusPage.vue:1`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L1)

## 2. The actors

| Actor | What they come to do |
| --- | --- |
| Admin | Signs in. Adds monitors, channels, pages and windows. Everybody who signs in works in the same dashboard. |
| Visitor | Opens a status page. Does not sign in. |
| Reporter | A script or a cron job. It calls the push address of a monitor to say "I am fine". |
| The timer of a monitor | Starts the next check when the interval is over. |
| The nightly clock | Clears old beats at 03:14 in the time zone of the server. |

Code: [`server/heartbeat-emit.ts:4`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/heartbeat-emit.ts#L4), [`server/routers/status-page-router.js:16`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L16), [`server/routers/api-router.js:373`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L373),
[`server/model/monitor.js:497`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L497), [`server/jobs.js:9`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs.js#L9)

## 3. All flows

| Flow | Who | Where it starts | What is different after it |
| --- | --- | --- | --- |
| `add-a-channel` | Admin | Settings or the monitor form | There is a new place to send messages to |
| `add-a-monitor` | Admin | "Add New Monitor" | The monitor is stored, and its checks start |
| `add-a-push-monitor` | Admin | "Add New Monitor" | The monitor is stored, and waits one interval for its first push |
| `check-a-monitor` | Timer | When the interval is over | There is a new beat, and maybe a message |
| `wait-for-the-next-push` | Timer | When the interval of a push monitor is over | Nothing, because the last push was in time |
| `push-a-result` | Reporter | The push address | There is a new beat, and maybe a message |
| `pause-a-monitor` | Admin | The page of the monitor | Its checks stop |
| `resume-a-monitor` | Admin | The page of the monitor | Its checks go on |
| `resume-a-push-monitor` | Admin | The page of the monitor | It waits one interval for the next push |
| `delete-a-monitor` | Admin | The page of the monitor | The monitor and its beats are gone |
| `delete-a-group-with-its-monitors` | Admin | The page of the group | The group and all monitors in it are gone |
| `make-a-page` | Admin | "New Status Page" | An empty status page has an address |
| `arrange-a-page` | Admin | The page itself, in edit mode | Its groups, monitors and texts are new |
| `see-a-page` | Visitor | The address of the page | Nothing |
| `post-an-incident` | Admin | The page itself, in edit mode | A notice stands on top of the page |
| `resolve-an-incident` | Admin | The incident | The notice moves to the past incidents |
| `plan-a-window` | Admin | "Schedule Maintenance" | Some monitors will be quiet at some time |
| `switch-a-window` | Admin | The list of windows | The window is paused or runs again |
| `clear-old-beats` | Clock | Each night | Ordinary beats older than a day are gone |

Code: the place of each way in is in [evidence.md](../evidence.md).

## 4. The main flows, one by one

### 4.1 Add a monitor

1. The admin chooses a kind (a website, a ping, a DNS record, a group and many more), a name and an address.
2. They set how often to check. The form starts with 60 seconds and no retries.
3. They tick the channels that shall get the messages, and press Save.
4. The server stores the monitor and starts the first check at once. A push monitor waits one interval first.

What can stop it: an interval below one second gives "Interval cannot be less than 1 seconds". When all is well, the
admin sees "Added Successfully."

Code: [`server/server.js:422-486`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L422-L486), [`server/model/monitor.js:1753-1754`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1753-L1754), [`server/model/monitor.js:1195`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1195),
[`src/pages/EditMonitor.vue:3329-3333`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/EditMonitor.vue#L3329-L3333), [`src/lang/en.json:1195`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/lang/en.json#L1195)

### 4.2 A check, and when people get a message

```mermaid
flowchart TD
  due["It is time for a check"] --> window{"Is a maintenance window running?"}
  window -->|"yes"| quiet["Maintenance: nothing is checked"]
  window -->|"no"| answer{"Does the service answer well?"}
  answer -->|"yes"| up["Up"]
  answer -->|"no"| left{"Are retries left?"}
  left -->|"yes"| pending["Pending: try again soon"]
  left -->|"no"| down["Down"]
  up --> change{"Is this new?"}
  down --> change
  change -->|"yes"| message["The channels get a message"]
  change -->|"no"| rest["No message"]
```

- **Pending is quiet.** With 3 retries, the first three failed checks are pending. The fourth one is down.
- **While it is pending**, the retry interval counts, not the normal one.
- **The first check** of a new monitor sends a message only when it is down.
- **After a window**, there is a message when the monitor is down, and none when it is up.
- **While it stays down**, nobody gets a second message, unless the admin set "Resend".
- **Upside down** turns the result around: when the service can be reached, it is down.

Each result goes to every open dashboard at once. When a channel cannot be reached, the server writes it to its log and
goes on with the next channel. The admin does not get a notice about it on the screen.

See question 2 for a way back to "up" that sends no message.

Code: [`server/model/monitor.js:552-554`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L552-L554), [`server/model/monitor.js:1024-1030`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1024-L1030), [`server/model/monitor.js:1112`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1112),
[`server/model/monitor.js:1522-1545`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1522-L1545), [`server/model/monitor.js:1555`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1555), [`server/model/monitor.js:1065-1077`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1065-L1077),
[`server/model/monitor.js:1607-1618`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1607-L1618), [`src/lang/en.json:106`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/lang/en.json#L106)

### 4.3 Push a result

A push monitor turns the direction around. The server does not call anybody. It waits.

```mermaid
flowchart TD
  job["Your job calls the push address"] --> known{"Is the monitor known and active?"}
  known -->|"no"| error["Answer: Monitor not found or not active."]
  known -->|"yes"| says{"What does the call say?"}
  says -->|"up, or nothing"| up["Up"]
  says -->|"down"| down["Down at once, without retries"]
  silence["No call for one interval"] --> late["A failed check: No heartbeat in the time window"]
```

- The call can carry a message and a number for the ping.
- A second call with the same result in the same interval gets the answer "ping was not saved". This is not an error.
- For a missing call, the retries count as for all other monitors.
- The picture shows a normal monitor. An upside-down monitor turns the result around here too.

Code: [`server/routers/api-router.js:373-513`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L373-L513), [`server/routers/api-router.js:935-985`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L935-L985), [`server/model/monitor.js:798-845`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L798-L845)

### 4.4 Make and arrange a status page

1. The admin gives a title and a short address (the slug). Letters, digits and single hyphens are allowed.
2. The page opens in edit mode. The admin adds groups, puts monitors into them and moves them.
3. They press Save. Visitors see the new page the next time they load it.

What can stop it: "Please input all fields", "Invalid Slug", or a logo that is not a PNG ("Only allowed PNG logo.").

Code: [`server/socket-handlers/status-page-socket-handler.js:292-435`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L292-L435),
[`server/socket-handlers/status-page-socket-handler.js:438-481`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L438-L481),
[`server/socket-handlers/status-page-socket-handler.js:535-549`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L535-L549)

### 4.5 See a page, and post an incident

```mermaid
flowchart TD
  open["Visitor opens the page"] --> notice["Open incidents on top"]
  notice --> total["One line for all monitors together"]
  total --> running["Maintenance windows that run now"]
  running --> bars["Each monitor with its last results"]
  bars -->|"5 minutes later, by itself"| fresh["The results are loaded again"]
  admin["Admin writes an incident"] --> pinned["It is pinned on top"]
  pinned --> resolve["Admin presses Resolve"]
  resolve --> past["It stands under the past incidents"]
```

- The one line for all says "All Systems Operational", "Partially Degraded Service", "Degraded Service" or that there is
  maintenance. One monitor in maintenance is enough for the last one.
- The visitor sees when a check failed, but not the message of the check.
- The admin writes incidents by hand. A monitor that goes down does not make one.
- The page loads the results again every 300 seconds. The admin can change this number. A page that is already open does
  not load new incidents by itself.

See question 4 for how fast an incident reaches the visitors, and question 5 for a pending monitor.

Code: [`src/pages/StatusPage.vue:405-452`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L405-L452), [`src/pages/StatusPage.vue:835-860`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L835-L860), [`src/pages/StatusPage.vue:1059-1064`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L1059-L1064), [`server/model/heartbeat.js:23`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/heartbeat.js#L23),
[`server/model/status_page.js:319-350`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L319-L350), [`server/routers/status-page-router.js:86-94`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L86-L94),
[`server/socket-handlers/status-page-socket-handler.js:34-82`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L34-L82), [`server/model/incident.js:10-15`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/incident.js#L10-L15)

### 4.6 Plan a maintenance window

1. The admin writes a title and chooses the monitors, and the status pages that shall show the window.
2. They choose the time: by hand, once, by a cron pattern, every few days, on days of the week, or on days of the month.
3. While the window runs, its monitors are not checked. Their beats say "Monitor under maintenance".
4. A window on a group is also for all monitors in that group.

What can stop it: the form asks for at least one monitor or page ("Cannot create maintenance without affected monitors
or status pages"). See question 3 for the windows that come every few days.

Code: [`server/model/monitor.js:1703-1745`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1703-L1745), [`server/model/maintenance.js:231-340`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L231-L340), [`src/pages/EditMaintenance.vue:825`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/EditMaintenance.vue#L825),
[`src/lang/en.json:736`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/lang/en.json#L736)

## 5. The life of things

### The status of a monitor

```mermaid
stateDiagram-v2
  [*] --> Up
  Up --> Pending: a check fails, retries are left
  Pending --> Up: a check is good
  Pending --> Down: no retries are left
  Up --> Down: a check fails, no retries are set
  Down --> Up: a check is good
  Up --> Maintenance: a window starts
  Maintenance --> Up: it ends, and the check is good
  Maintenance --> Down: it ends, and the check fails
```

The picture leaves out some ways: a new monitor can also start as pending, down or in maintenance, and a window can start
at any time. In the numbers for uptime, pending counts as down. Maintenance counts neither as up nor as down.

### The others

- **Monitor:** active or paused. The admin changes it.
- **Incident:** open, then resolved. A second flag says if it is pinned on top.
- **Window:** switched on or off by the admin. When it is on, the clock moves it between "Scheduled" and "Under
  Maintenance". With an end date, it is "Ended" after that.

Code: [`server/model/monitor.js:1487-1513`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1487-L1513), [`server/uptime-calculator.js:238-241`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L238-L241), [`server/uptime-calculator.js:534-541`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-calculator.js#L534-L541),
[`server/model/incident.js:10-15`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/incident.js#L10-L15), [`server/model/maintenance.js:421-449`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L421-L449)

## 6. What the product does not let you do

- You cannot put a group into one of its own children: "Invalid Monitor Group".
- You cannot resume a monitor while its group is paused. The button is there, but it is disabled. See question 1.
- You cannot give two status pages the same address.
- You cannot map one domain to two status pages. The page that is saved last gets it.

Code: [`server/server.js:515-520`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L515-L520), [`src/pages/Details.vue:130`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/Details.vue#L130), [`db/knex_init_db.js:187`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L187),
[`server/model/status_page.js:412-413`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L412-L413)
