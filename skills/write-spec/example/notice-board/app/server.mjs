// A small notice board. No dependency. Scripts create the notices they need.
import http from "node:http";
import fs from "node:fs";

const notices = [];
let nextId = 1;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function visible(notice, day) {
  return notice.end >= day;
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function board(role) {
  const shown = notices.filter((notice) => visible(notice, today()));
  const lines = ["Notices", ...shown.map((notice) => notice.title)];
  if (role === "admin") {
    lines.push("Post notice");
    if (shown.length > 0) lines.push("Remove");
  }
  return lines.join("\n");
}

function send(res, status, body, type) {
  res.statusCode = status;
  res.setHeader("content-type", type);
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (process.env.REQUEST_LOG) fs.appendFileSync(process.env.REQUEST_LOG, `${req.method} ${url}\n`);
  const role = String(req.headers["x-role"] || "member");
  if (req.method === "GET" && url === "/") {
    send(res, 200, board(role), "text/plain; charset=utf-8");
    return;
  }
  if (req.method === "POST" && url === "/notices") {
    let parsed = {};
    try {
      parsed = JSON.parse(await readBody(req));
    } catch {
      send(res, 400, JSON.stringify({ ok: false }), "application/json");
      return;
    }
    const title = typeof parsed.title === "string" ? parsed.title : "";
    const body = typeof parsed.body === "string" ? parsed.body : "";
    const end = typeof parsed.end === "string" ? parsed.end : "";
    if (role !== "admin") {
      send(res, 403, JSON.stringify({ ok: false }), "application/json");
      return;
    }
    if (title === "" || body === "" || end === "") {
      send(res, 400, JSON.stringify({ ok: false, error: "end date is required" }), "application/json");
      return;
    }
    const id = String(nextId);
    nextId += 1;
    notices.push({ id, title, body, end });
    send(res, 201, JSON.stringify({ id, title }), "application/json");
    return;
  }
  send(res, 404, "no route", "text/plain; charset=utf-8");
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  const port = address !== null && typeof address !== "string" ? address.port : 0;
  process.stdout.write(`${port}\n`);
});
