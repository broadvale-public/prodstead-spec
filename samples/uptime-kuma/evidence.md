# Evidence

Each line has a fact, its place in the code, and words that stand on that line.

## Ways in

Found: 123. In the package: 23. The groups that are not in it are under "Left out".

| Kind | Found | In the package |
| --- | --- | --- |
| Socket events, from the dashboard | 77 | 14 |
| HTTP routes of the running server | 31 | 7 |
| Routes of the two small servers that run only during setup and migration | 7 | 0 |
| Timers | 6 | 2 |
| Commands that a person runs by hand | 2 | 0 |

- Add a monitor | [`server/server.js:422`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L422) | `socket.on("add", async (monitor, callback) => {`
- Resume and pause a monitor | [`server/server.js:802-821`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L802-L821) | `socket.on("pauseMonitor", async (monitorID, callback) => {`
- Delete a monitor | [`server/server.js:840`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L840) | `socket.on("deleteMonitor", async (monitorID, deleteChildren, callback) => {`
- Add or edit a channel | [`server/server.js:1253`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1253) | `socket.on("addNotification", async (notification, notificationID, callback) => {`
- Post an incident | [`server/socket-handlers/status-page-socket-handler.js:34`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L34) | `socket.on("postIncident", async (slug, incident, callback) => {`
- Resolve an incident | [`server/socket-handlers/status-page-socket-handler.js:227`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L227) | `socket.on("resolveIncident", async (slug, incidentID, callback) => {`
- Save a page | [`server/socket-handlers/status-page-socket-handler.js:292`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L292) | `socket.on("saveStatusPage", async (slug, config, imgDataUrl, publicGroupList, callback) => {`
- Make a page | [`server/socket-handlers/status-page-socket-handler.js:438`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L438) | `socket.on("addStatusPage", async (title, slug, callback) => {`
- Plan a window, first call | [`server/socket-handlers/maintenance-socket-handler.js:16`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L16) | `socket.on("addMaintenance", async (maintenance, callback) => {`
- Plan a window, second call | [`server/socket-handlers/maintenance-socket-handler.js:73`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L73) | `socket.on("addMonitorMaintenance", async (maintenanceID, monitors, callback) => {`
- Plan a window, third call | [`server/socket-handlers/maintenance-socket-handler.js:105`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L105) | `socket.on("addMaintenanceStatusPage", async (maintenanceID, statusPages, callback) => {`
- Switch a window off and on | [`server/socket-handlers/maintenance-socket-handler.js:250-283`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/maintenance-socket-handler.js#L250-L283) | `socket.on("resumeMaintenance", async (maintenanceID, callback) => {`
- Push a result | [`server/routers/api-router.js:373`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L373) | `router.all("/api/push/:pushToken", async (request, response) => {`
- See a page, also the default page at `/status` and `/status-page` | [`server/routers/status-page-router.js:16-33`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L16-L33) | `router.get("/status/:slug", cache("5 minutes"), async (request, response) => {`
- The data of a page | [`server/routers/status-page-router.js:39`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L39) | `router.get("/api/status-page/:slug", cache("5 minutes"), async (request, response) => {`
- The beats of a page | [`server/routers/status-page-router.js:64`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L64) | `router.get("/api/status-page/heartbeat/:slug", cache("1 minutes"), async (request, response) => {`
- The past incidents of a page | [`server/routers/status-page-router.js:146`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L146) | `router.get("/api/status-page/:slug/incident-history", cache("5 minutes")`
- The timer of each monitor | [`server/model/monitor.js:497`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L497) | `this.heartbeatInterval = setTimeout(callback, delayMs);`
- The nightly job | [`server/jobs.js:9`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs.js#L9) | `interval: "14 03 * * *",`

## Things

- The four results of a check are numbers | [`server/model/heartbeat.js:8-11`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/heartbeat.js#L8-L11) | `3 = MAINTENANCE`
- A monitor has an interval | [`db/knex_init_db.js:71`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L71) | `table.integer("interval").notNullable().defaultTo(20);`
- A monitor has a number of retries | [`db/knex_init_db.js:79`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L79) | `table.integer("maxretries").notNullable().defaultTo(0);`
- A monitor can be upside down | [`db/knex_init_db.js:81`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L81) | `table.boolean("upside_down").notNullable().defaultTo(false);`
- Paused or active is one column | [`db/knex_init_db.js:69`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L69) | `table.boolean("active").notNullable().defaultTo(true);`
- The parent of a monitor becomes empty when the parent is deleted | [`db/knex_init_db.js:496`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L496) | `inTable("monitor").onDelete("SET NULL")`
- The interval is at least one second | [`server/model/monitor.js:1753`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1753) | `if (this.interval < MIN_INTERVAL_SECOND) {`
- The settings of a channel are one JSON text | [`server/notification.js:312`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L312) | `bean.config = JSON.stringify(notification);`
- The slug of a page is unique | [`db/knex_init_db.js:187`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L187) | `table.string("slug", 255).notNullable().unique()`
- An incident starts active and pinned | [`server/socket-handlers/status-page-socket-handler.js:60-61`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L60-L61) | `incidentBean.active = true;`
- The timing of a window is a strategy | [`db/knex_init_db.js:170`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L170) | `table.string("strategy", 50).notNullable().defaultTo("single");`
- Every status change is marked as important | [`server/model/monitor.js:1037`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1037) | `let isImportant = Monitor.isImportantBeat(isFirstBeat, previousBeat?.status, bean.status);`

## Actors and access

- A person signs in, and the socket keeps the session | [`server/server.js:409-411`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L409-L411) | `socket.session = session;`
- Each event of the dashboard starts with a check of the session | [`server/better-auth.ts:437-438`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/better-auth.ts#L437-L438) | `throw new Error("You are not logged in.");`
- All signed-in sockets share one room | [`server/heartbeat-emit.ts:4`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/heartbeat-emit.ts#L4) | `Room every logged-in socket joins; v3 has a single dashboard.`
- A reporter is known by the key in the address, and the monitor must be active | [`server/routers/api-router.js:392`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L392) | `" push_token = ? AND active = 1 "`
- A visitor uses no socket | [`src/mixins/socket.js:126`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/src/mixins/socket.js#L126) | `// No need to connect to the socket.io for status page`
- The public form of a beat has no message | [`server/model/heartbeat.js:23`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/heartbeat.js#L23) | `msg: "", // Hide for public`

## Flows

- A new monitor starts at once | [`server/server.js:484-485`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L484-L485) | `await startMonitor(socket.userID, bean.id);`
- A push monitor waits one interval first, when it is added and when it is resumed | [`server/model/monitor.js:1194-1198`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1194-L1198) | `// Delay Push Type`
- A push monitor that was in time stores no beat | [`server/model/monitor.js:821`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L821) | `// No need to insert successful heartbeat for push type, so end here`
- A running window comes before the check | [`server/model/monitor.js:552-554`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L552-L554) | `bean.msg = "Monitor under maintenance";`
- A failed check with retries left is pending | [`server/model/monitor.js:1024-1026`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1024-L1026) | `if (this.maxretries > 0 && retries < this.maxretries) {`
- While it is pending, the retry interval counts | [`server/model/monitor.js:1112-1113`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1112-L1113) | `beatInterval = this.retryInterval;`
- The first beat sends a message only when it is down | [`server/model/monitor.js:1555`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1555) | `if (!isFirstBeat || bean.status === DOWN) {`
- The way into and out of a window is quiet, but not when the monitor is down after it | [`server/model/monitor.js:1534-1537`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1534-L1537) | `// * MAINTENANCE -> DOWN = important`
- The channels get the message one after the other | [`server/model/monitor.js:1607-1609`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1607-L1609) | `await Notification.send(`
- While it stays down, the message can come again | [`server/model/monitor.js:1067`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1067) | `if (bean.downCount >= this.resendInterval) {`
- The browser gets the beat before the database | [`server/model/monitor.js:1147-1152`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1147-L1152) | `emitHeartbeat(io, beatJSON);`
- The time of the check is taken off the wait | [`server/model/monitor.js:1165`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1165) | `Math.max(1, beatInterval * 1000 - dayjs().diff(dayjs.utc(bean.time)))`
- A push that says down does not use the retries | [`server/routers/api-router.js:382`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L382) | `When explicitly pushing down, bypass retry logic and go directly to DOWN`
- A push in the same interval is not stored | [`server/routers/api-router.js:441`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/api-router.js#L441) | `msg: "ping was not saved",`
- Pause writes the column and stops the timer | [`server/server.js:1628-1631`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1628-L1631) | `UPDATE monitor SET active = 0 WHERE id = ?`
- A group reads the last beats of its children | [`server/monitor-types/group.js:33`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/monitor-types/group.js#L33) | `const lastBeat = await Monitor.getPreviousHeartbeat(child.id);`
- With the choice to delete them, the monitors in a group go with it | [`server/server.js:874`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L874) | `await Monitor.deleteMonitorRecursively(child.id);`
- Without the choice to delete them, the children lose their parent | [`server/server.js:880`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L880) | `await Monitor.unlinkAllChildren(monitorID);`
- A save of a page writes the placements again | [`server/socket-handlers/status-page-socket-handler.js:377`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L377) | `DELETE FROM monitor_group WHERE group_id = ?`
- A page shows the pinned incidents that are open on top | [`server/model/status_page.js:325`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L325) | `pin = 1 AND active = 1 AND status_page_id = ?`
- A page shows only the windows that run now | [`server/model/status_page.js:591`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/status_page.js#L591) | `if (maintenance && (await maintenance.isUnderMaintenance())) {`
- Resolving also takes the pin away | [`server/model/incident.js:11-12`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/incident.js#L11-L12) | `this.pin = false;`
- A window on a group also covers its children | [`server/model/monitor.js:1694`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L1694) | `A group's window also covers its children.`
- Each night the ordinary beats go, and the last 100 stay | [`server/database.js:1061`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L1061) | `keep last 24-hour or {KEEP_LAST_ROWS} rows for each monitor`
- Beats older than one year go too | [`server/jobs/clear-old-data.js:7`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs/clear-old-data.js#L7) | `const DEFAULT_KEEP_PERIOD = 365;`

## Outside

- An HTTP check calls the address of the monitor | [`server/model/monitor.js:555`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L555) | `this.type === "http" || this.type === "keyword" || this.type === "json-query"`
- The other kinds of check are classes in one list | [`server/uptime-kuma-server.ts:121`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L121) | `UptimeKumaServer.monitorTypeList["real-browser"] = new RealBrowserMonitorType();`
- A channel calls the service of its provider | [`server/notification.js:280`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/notification.js#L280) | `return this.providerList[notification.type].send(`
- The server asks for its newest version every 48 hours | [`server/check-version.js:10`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/check-version.js#L10) | `const UPDATE_CHECKER_INTERVAL_MS = 1000 * 60 * 60 * 48;`

## Secrets and settings

- The key of a push monitor | [`db/knex_init_db.js:88`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/db/knex_init_db.js#L88) | `table.string("push_token", 20)`
- The database is chosen by a file or by the environment | [`server/setup-database.js:69`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/setup-database.js#L69) | `// Priority: env > db-config.json`
- The port is 3001 unless somebody sets it | [`server/config.js:12`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/config.js#L12) | `const port = [args.port, process.env.UPTIME_KUMA_PORT, process.env.PORT, 3001]`
- The time zone comes from the environment, then the settings | [`server/uptime-kuma-server.ts:458-466`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/uptime-kuma-server.ts#L458-L466) | `let timezone = await Settings.get("serverTimezone");`

## Nearly exact

- `delete-a-group-with-its-monitors` names one level, and the code goes down to any depth | [`server/model/monitor.js:2209`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/model/monitor.js#L2209) | `await Monitor.deleteMonitorRecursively(child.id);`
- The server also resumes a monitor that is active, and then checks it at once. The screen has no button for it | [`server/server.js:1597`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L1597) | `UPDATE monitor SET active = 1 WHERE id = ?`
- `see-a-page` can give a copy that is up to 5 minutes old | [`server/routers/status-page-router.js:39`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L39) | `cache("5 minutes")`
- A monitor can be added while it is paused | [`server/server.js:484`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/server.js#L484) | `if (monitor.active !== false) {`
- `night` is 03:14 in the time zone of the server, not in UTC | [`server/jobs.js:26`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs.js#L26) | `const timezone = await UptimeKumaServer.getInstance().getTimezone();`
- The nightly job also keeps the last 100 beats | [`server/database.js:1089`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/database.js#L1089) | `[monitor.id, -24, monitor.id, 100]`
- The year is a setting | [`server/jobs/clear-old-data.js:15`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/jobs/clear-old-data.js#L15) | `await Settings.get("keepDataPeriodDays");`
- A page keeps the row of a group that was there before | [`server/socket-handlers/status-page-socket-handler.js:361-362`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/socket-handlers/status-page-socket-handler.js#L361-L362) | `if (group.id) {`
- `see-a-page` gives the last 100 beats of each monitor, not all | [`server/routers/status-page-router.js:91`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L91) | `LIMIT 100`
- `see-a-page` has no line for the windows that run now | [`server/routers/status-page-router.js:53`](https://github.com/louislam/uptime-kuma/blob/90ad84f78c9f4ae9a00b0dc38cc90496694e6b73/server/routers/status-page-router.js#L53) | `await StatusPage.getStatusPageData(statusPage);`

## Compared with the running product

A program made 4,500 random requests to a running Uptime Kuma with SQLite, in a closed network. It asked as the admin, as a
reporter, as a visitor, as the timer of a monitor and as the nightly clock. The websites that were checked, and the channel, were small
servers of the test. After each request it compared the change of the data, or the answer, with the package.

**The package was corrected in three places.** A push monitor gets its first check one interval later, so adding it and resuming it are
flows of their own now. A push monitor that was in time stores no beat, and this is a flow too. The admin can delete a group
together with its monitors, and this had no flow.

**What is left out in this run:** the lines under "Nearly exact" that say what the language cannot say, and questions 4, 7, 8 and 9. Without them, the
program found no change and no answer that the package does not allow, and no fault in the two statements. When they are put
back, the program finds the kept rows of a group, the last 100 beats, a resume of an active monitor, and questions 7 and 8.

**Not compared:** the web app, all kinds of monitors but HTTP, push and group, all channels but the webhook, MariaDB, the start
and end of planned windows, and the minute in which the nightly job starts. The names and texts that the admin types were not
compared, because the package says nothing about them. Uptime Kuma has one user, so nobody could touch what belongs to another.

## Left out

- Socket events: editing and reading monitors, tags, settings, proxies, Docker hosts, remote browsers, API keys, the
  Cloudflare tunnel, charts, database tools, clearing data by hand, and editing and deleting pages, incidents and windows.
- HTTP: the badges, the RSS feed, the manifest, the metrics, the API with its documentation, the MCP address, sign-in.
- Timers: the start and end of windows, the vacuum of SQLite, the refresh of the numbers, the version check.
  Not counted: small timers that only clean a cache or sample the metrics.
- The first setup, the migration from older versions, and the two commands for a lost password and a lost second factor.
- Read only in part: the checks of the single monitor types, the 118 providers, the pages in `src/`.
