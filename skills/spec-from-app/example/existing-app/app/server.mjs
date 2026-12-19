// A one-route lamp. No dependency. The spec was written from this file and its test.
import http from "node:http";
import { label } from "./label.mjs";

let on = true;

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "text/plain; charset=utf-8");
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const url = (req.url || "/").split("?")[0];
  if (req.method === "POST" && url === "/lamp") {
    const body = (await readBody(req)).trim();
    if (body === "off") on = false;
    if (body === "on") on = true;
    send(res, 200, label(on));
    return;
  }
  if (req.method === "GET" && url === "/") {
    send(res, 200, `${label(on)}\n`);
    return;
  }
  send(res, 404, "not found\n");
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  const port = address !== null && typeof address !== "string" ? address.port : 0;
  process.stdout.write(`${port}\n`);
});
