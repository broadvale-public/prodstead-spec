#!/usr/local/bin/python3
"""Plays llama-server, which is another product: it is "loading", "ready", or it answers. It knows no mathematics.
The adapter decides when: a file /data/hold-start or /data/hold-load, and a request to /_release."""
import http.server, json, os, sys, threading, time
args = sys.argv[1:]
if "--list-devices" in args or "--model" not in args: print("Available devices:"); sys.exit(0)
model, port, context = (args[args.index(k) + 1] for k in ("--model", "--port", "-c"))
while os.path.exists("/data/hold-start"): time.sleep(.01)
context, seen, waiting, lock, ready = int(context) // int(args[args.index("-np") + 1]), [], {}, threading.Lock(), False

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"
    def log_message(self, *x): pass
    def reply(self, body, status=200):
        self.send_response(status); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(json.dumps(body).encode())
    def do_GET(self):
        global ready
        ready = ready or not os.path.exists("/data/hold-load"); loading = not ready
        if self.path == "/_state": return self.reply({"pid": os.getpid(), "model": model, "context": context, "loading": loading, "busy": list(waiting), "seen": seen[-20:]})
        self.reply({"error": {"message": "Loading model"}} if loading else {"status": "ok"}, 503 if loading else 200)
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        if self.path == "/_release": waiting[body["key"]].set(); return self.reply({})
        if self.path == "/tokenize": return self.reply({"tokens": list(range(len(str(body.get("content", "")).split())))})
        if self.path == "/apply-template": return self.reply({"prompt": json.dumps(body.get("messages"))})
        key = f"{len(seen)}"; gate = threading.Event()
        with lock: seen.append(body); waiting[key] = gate
        say = lambda **x: (self.wfile.write(b"data: " + json.dumps({"choices": [x]}).encode() + b"\n\n"), self.wfile.flush())
        try:
            self.send_response(200); self.send_header("Content-Type", "text/event-stream"); self.end_headers()
            say(delta={"content": "first "}); gate.wait(); say(delta={"content": "last"}); say(delta={}, finish_reason="stop")
        except OSError: pass
        finally: waiting.pop(key, None)

server = http.server.ThreadingHTTPServer(("127.0.0.1", int(port)), Handler)
os.makedirs("/data/runners", exist_ok=True)
with open(f"/data/runners/{os.getpid()}", "w") as f: f.write(port)
server.serve_forever()
