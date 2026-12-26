// Runs inside the server, loaded with NODE_OPTIONS. It changes no code of the product. The time of the next check is only in
// the memory of the server, so the adapter reads it here. It also lets a timer run out now, so that nobody waits an hour.
if ((process.argv[1] || "").endsWith("server.js")) {
    const load = (file) => require("/app/server/" + file);
    const seen = new WeakMap(); // when this start of a monitor was first seen
    const live = (m) => !m.heartbeatInterval?.cleared && typeof m.heartbeatInterval?.id?._onTimeout === "function"; // of the package unlimited-timeout
    const work = {
        memory: () => {
            const all = {};
            for (const [id, m] of Object.entries(load("uptime-kuma-server").UptimeKumaServer.getInstance().monitorList)) {
                if (!seen.has(m)) seen.set(m, Date.now());
                const next = m.nextHeartbeatTime ? Date.parse(m.nextHeartbeatTime.replace(" ", "T") + "Z") : null;
                all[id] = { next, since: seen.get(m), live: live(m) };
            }
            return all;
        },
        due: ({ id }) => {
            const m = load("uptime-kuma-server").UptimeKumaServer.getInstance().monitorList[id];
            if (!m || !live(m)) return false;
            const run = m.heartbeatInterval.id._onTimeout;
            clearTimeout(m.heartbeatInterval.id);
            run();
            return true;
        },
        night: async ({ step }) => (step === 1 ? load("database").clearHeartbeatData() : load("jobs/clear-old-data").clearOldData()),
        sql: async ({ sql, all }) => {
            const { R } = require("/app/node_modules/redbean-node");
            for (const values of all) await R.exec(sql, values);
        },
    };
    require("node:http")
        .createServer((request, response) => {
            let body = "";
            request.on("data", (part) => (body += part));
            request.on("end", async () => {
                try {
                    response.end(JSON.stringify((await work[request.url.slice(1)](JSON.parse(body || "{}"))) ?? null));
                } catch (e) {
                    response.statusCode = 500;
                    response.end(JSON.stringify(String(e.stack)));
                }
            });
        })
        .on("error", () => {})
        .listen(9100);
}
