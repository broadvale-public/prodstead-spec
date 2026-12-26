# Questions

Nine places where two parts of the product, or the code and its guide, do not say the same, or where the result may
surprise people. Questions 1 to 6 come from reading, and a run then showed the first five. Questions 7 to 9 come from a
run. Some can be on purpose, and then the answer is one line.

## 1. A paused group: its children look paused, and their checks go on

- **What happens:** when a group is paused, the dashboard shows its children as paused, and their button "Resume" cannot
  be pressed. But the server stops only the timer of the group itself. The checks of the children seem to go on, and so
  do their messages.
- **Where:** [`server/server.js:1625-1634`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1625-L1634) stops one monitor. [`server/model/monitor.js:2076`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L2076) marks the children.
  [`src/pages/Details.vue:130`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/Details.vue#L130) disables the button. [`server/model/monitor.js:1413`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1413) knows about parents, and only the
  editing of a monitor asks it ([`server/server.js:669`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L669)).
- **Seen by:** a run. The group was paused, and the server told the dashboard that its child is paused too. Then the website of the
  child stopped answering. The child was checked, the result "down" was stored, and the channel got the "Down" message.
- **Question:** should pausing a group also stop the checks of its children?
- **Answer:**

## 2. No "Up" message when a monitor comes back through "pending"

- **What happens:** the rules for messages say that a change from down to pending does not exist, and that pending to up
  is not important. A Docker monitor can go this way: the container stops (down), starts again and its health check is
  still "starting" (pending), and then it is healthy (up). The people who got the "Down" message then get no "Up" message.
- **Where:** [`server/model/monitor.js:1494-1495`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1494-L1495), [`server/model/monitor.js:1529-1530`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1529-L1530), [`server/model/monitor.js:902-904`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L902-L904).
  A group can do the same: [`server/monitor-types/group.js:60-63`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/group.js#L60-L63).
- **Seen by:** a run, with a group of two monitors. The group went down, then pending, then up. The channel got one message:
  "Down". Nobody ran it with a Docker monitor.
- **Question:** should the way from down over pending to up also send a message?
- **Answer:**

## 3. A window for "every 3 days" may start only once

- **What happens:** the code takes the present time one time, when the window is loaded. Later it uses this old time to
  store the last start, and to count the days since then. So after one start the count stays at 0 days, and the
  later starts are skipped. The time is taken again only when the server starts, or when somebody saves or resumes the
  window. An interval of 1 day is not touched by this.
- **Where:** [`server/model/maintenance.js:240`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L240), [`server/model/maintenance.js:263`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L263), [`server/model/maintenance.js:295`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/maintenance.js#L295)
- **Seen by:** a run, in which the clock of the server was moved on by one day, ten times. The window for "every 3 days" started on day 1, and
  not again until day 10. The window for every day started each time. The stored last start was the same on each day. The tests of
  windows do not start this part.
- **Question:** should lines 263 and 295 use the time of that moment?
- **Answer:**

## 4. An incident can reach the visitors some minutes later than other changes

- **What happens:** the server keeps a finished page for up to 5 minutes. Saving the page, or changing a window, clears
  that copy at once. Posting, editing or resolving an incident does not. A visitor can see the old page until the 5
  minutes are over, or until something else clears the copy.
- **Where:** [`server/routers/status-page-router.js:16`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L16), [`server/socket-handlers/status-page-socket-handler.js:421`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L421),
  [`server/socket-handlers/status-page-socket-handler.js:70`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L70), [`server/model/incident.js:14`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/incident.js#L14)
- **Seen by:** a run. A visitor opened a page, and then the admin posted an incident. The answer had no incident, also one minute later
  and after an edit. A change of a window showed it at once. After "Resolve" the visitor still saw it.
- **Question:** should a change to an incident also clear the copy?
- **Answer:**

## 5. The status page and its badge read "pending" in different ways

- **What happens:** when one monitor is pending and the others are up, the page and the RSS feed say "Partially
  Degraded Service". The badge of the same page leaves out the pending monitor and says "Up".
- **Where:** [`src/pages/StatusPage.vue:846-852`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/pages/StatusPage.vue#L846-L852), [`server/model/status_page.js:230-236`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L230-L236),
  [`server/routers/status-page-router.js:219-220`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L219-L220)
- **Seen by:** a run, with one monitor that is up and one that is pending. The RSS feed said "Partially Degraded Service", and the badge
  said "Up". The web page itself was only read.
- **Question:** which of the two is the one you want?
- **Answer:**

## 6. Three small lines in the contributing guide are older than the code

- **What happens:** the guide says that a provider can know a certificate message, because then only `heartbeatJSON` is
  `null`. In the code, both values are `null` for it, the same as for a test message. The guide also says that jobs run
  in another process, and that Node.js 20.4 is enough. The code runs the jobs in the server itself, and `package.json`
  asks for 26.2.
- **Where:** [`CONTRIBUTING.md:103-104`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L103-L104) and [`server/model/monitor.js:1664-1667`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1664-L1667), [`CONTRIBUTING.md:374`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L374) and
  [`server/jobs.js:29`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs.js#L29), [`CONTRIBUTING.md:319`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/CONTRIBUTING.md#L319) and [`package.json:10`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/package.json#L10)
- **Seen by:** reading. Nobody ran it.
- **Question:** should the guide change, or the code?
- **Answer:**

## 7. A check that is running when somebody presses "Pause" still counts

- **What happens:** the admin pauses a monitor while its website is slow to answer. The pause stops the next check, and not the one that is
  running. When that one ends, its result is stored for the paused monitor. When it failed, the channels get a "Down"
  message. When the monitor is resumed before that, two checks run beside each other, and both results are stored.
- **Where:** [`server/model/monitor.js:1299-1305`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1299-L1305) stops the timer. [`server/model/monitor.js:1162`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1162) looks at the pause only after
  the message and the storing.
- **Seen by:** a run. After the pause, the website gave an error. "Down" was stored, and the channel got the message.
- **Question:** should a check drop its result when the monitor was paused in the meantime?
- **Answer:**

## 8. A save that fails can leave half of the change

- **What happens:** an editor of a status page is open, and somebody else deletes one of its monitors. Then "Save" gives an error. But
  the new title is stored already, a new group is there without its monitors, and the old groups are there too. The monitors of a
  maintenance window have the same problem: the old list is deleted first, and then the new one fails. The window
  then covers fewer monitors, or none.
- **Where:** [`server/socket-handlers/status-page-socket-handler.js:350-409`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L350-L409), [`server/socket-handlers/maintenance-socket-handler.js:77-87`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L77-L87)
- **Seen by:** a run. Both answered "FOREIGN KEY constraint failed", and both had changed the data. The window covered nothing after it.
- **Question:** should each of these saves be one transaction?
- **Answer:**

## 9. The past incidents can leave one out

- **What happens:** the past incidents come in parts of 10. The next part starts with those that are older than the last one shown, and the
  time is stored to the second. When two incidents have the same second, and one part ends between them, the second one is
  never shown. People seldom post so fast, but a script can.
- **Where:** [`server/model/status_page.js:534-562`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L534-L562)
- **Seen by:** a run, with 15 incidents posted at once on one page. The product counted 15, gave 10, and said that there are no more.
- **Question:** should the next part also look at the number of the incident?
- **Answer:**
