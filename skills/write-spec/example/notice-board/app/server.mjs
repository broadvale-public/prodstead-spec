// A small notice board for the example scripts. No dependency.
import http from "node:http";
import fs from "node:fs";

const notices = [{ title: "Old picnic", body: "Bring a chair", end: "2000-01-01" }];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function board() {
  const live = notices.filter((notice) => notice.end >= today());
  const titles = live.map((notice) => notice.title);
  const lines = ["Notices", ...titles];
  const endedOnBoard = notices.some((notice) => notice.end < today() && titles.includes(notice.title));
  if (endedOnBoard) lines.push("The board shows the notice");
  if (!titles.includes("Office closed Friday")) {
    lines.push('The member\'s board does not show "Office closed Friday"');
  }
  return lines.join("\n");
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (process.env.REQUEST_LOG) fs.appendFileSync(process.env.REQUEST_LOG, `${req.method} ${url}\n`);
  const role = String(req.headers["x-role"] || "member");
  if (req.method === "GET" && url === "/") {
    send(res, 200, board());
    return;
  }
  if (req.method === "POST" && url === "/notices") {
    if (role !== "admin") {
      send(res, 403, "refused");
      return;
    }
    let parsed = {};
    try {
      parsed = JSON.parse(await readBody(req));
    } catch {
      send(res, 400, "An end date is required");
      return;
    }
    const title = typeof parsed.title === "string" ? parsed.title : "";
    const body = typeof parsed.body === "string" ? parsed.body : "";
    const end = typeof parsed.end === "string" ? parsed.end : "";
    if (title === "" || body === "" || end === "") {
      send(res, 400, "An end date is required");
      return;
    }
    notices.push({ title, body, end });
    send(res, 201, "posted");
    return;
  }
  send(res, 404, "no route");
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  const port = address !== null && typeof address !== "string" ? address.port : 0;
  process.stdout.write(`${port}\n`);
});
